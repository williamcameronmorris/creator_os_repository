import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireServiceOrCron, requireUser } from "../_shared/auth.ts";
import { brandForGrant, type GrantAccount, type GrantBrand } from "../_shared/grantBrand.ts";

/**
 * youtube-sync
 *
 * SCOPE (2026-08-22): SUBSCRIBER COUNTS ONLY.
 *
 * Per-post metrics and the engagement roll-up for all five platforms come from
 * postforme-sync via the Post for Me feed. PFM exposes no follower or
 * subscriber field anywhere, so this function exists purely to supply that.
 *
 * Two bugs this scope change retires:
 *
 *  1. It wrote the bare views/likes/comments columns on platform_metrics, which
 *     are GENERATED ALWAYS from their total_ counterparts. Postgres rejects
 *     that with 428C9, and the old code never checked the upsert error, so it
 *     returned success while writing no channel metrics at all.
 *  2. It stored the YouTube Analytics API's 90-day windowed view count in
 *     content_posts.views, while Post for Me stores lifetime views. One column,
 *     two incompatible meanings, which dragged the YouTube median from 1,457
 *     down to 278 and poisoned every benchmark computed off it.
 *
 * The upsert payload is the enforcement: supabase-js only SETs the columns
 * present in it, so naming just followers_count and total_posts leaves
 * postforme-sync's columns intact. Do not add metric columns back here.
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

async function refreshAccessToken(refreshToken: string): Promise<{ accessToken: string; expiresAt: string }> {
  const clientId = Deno.env.get("YOUTUBE_CLIENT_ID") || "";
  const clientSecret = Deno.env.get("YOUTUBE_CLIENT_SECRET") || "";
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });
  const data = await res.json();
  if (data.error) {
    const desc = data.error_description || data.error;
    // Google revokes refresh tokens after 7 days while the OAuth consent screen
    // is still in Testing mode, so invalid_grant here is usually about
    // publishing the app rather than anything the user did.
    if (data.error === "invalid_grant" || desc?.includes("Bad Request") || desc?.includes("revoked")) {
      throw new Error(
        "YouTube refresh token rejected by Google (invalid_grant). Reconnect from Office > Connections. " +
        "Publish the Google OAuth consent screen to Production first — while it is in Testing, Google " +
        "expires refresh tokens after 7 days and the reconnect will fail again within the week."
      );
    }
    throw new Error(`Token refresh failed: ${desc}`);
  }
  return {
    accessToken: data.access_token,
    expiresAt: new Date(Date.now() + (data.expires_in || 3600) * 1000).toISOString(),
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Resolve caller. Cron first, so it needs no Authorization header. See the
    // instagram-sync header for why the service-role bearer comparison alone
    // was not enough.
    let body: { userId?: string; cronSecret?: string } = {};
    try { body = await req.json(); } catch { /* empty body ok for user mode */ }

    let userId: string;
    if (requireServiceOrCron(req, body).ok) {
      // Cron and internal callers name the user in the body.
      if (!body.userId) {
        return new Response(JSON.stringify({ error: "userId is required in body for cron and service-role calls" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      userId = body.userId;
    } else {
      const auth = await requireUser(req, createClient(supabaseUrl, supabaseKey));
      if (!auth.ok) return auth.response;
      userId = auth.userId;
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Follower counts are per brand, and brands are isolated. The direct grant
    // lives on profiles (one per user); which brand it belongs to is decided
    // after the channel is known, by matching it to the brands' mapped YouTube
    // accounts (see _shared/grantBrand.ts).
    const { data: brands, error: brandErr } = await supabase
      .from("brands").select("id, is_default").eq("owner_id", userId);
    if (brandErr || !brands?.length) throw new Error(`No brand for user ${userId}; the brands backfill has not run`);
    const { data: mappedAccounts } = await supabase
      .from("brand_social_accounts")
      .select("brand_id, platform, username")
      .in("brand_id", brands.map((b) => b.id))
      .eq("platform", "youtube");

    // Always read tokens from the profile, never trust tokens from the body.
    const { data: profile } = await supabase
      .from("profiles")
      .select("youtube_access_token, youtube_refresh_token, youtube_token_expires_at")
      .eq("id", userId)
      .maybeSingle();
    if (!profile?.youtube_access_token && !profile?.youtube_refresh_token) {
      throw new Error("YouTube not connected");
    }

    let accessToken: string | null = profile.youtube_access_token;
    const refreshToken: string | null = profile.youtube_refresh_token;
    const expiresAt = profile.youtube_token_expires_at
      ? new Date(profile.youtube_token_expires_at).getTime()
      : 0;

    if ((!accessToken || Date.now() > expiresAt - 5 * 60 * 1000) && refreshToken) {
      const refreshed = await refreshAccessToken(refreshToken);
      accessToken = refreshed.accessToken;
      await supabase
        .from("profiles")
        .update({ youtube_access_token: accessToken, youtube_token_expires_at: refreshed.expiresAt })
        .eq("id", userId);
    }
    if (!accessToken) throw new Error("YouTube access token unavailable after refresh attempt");

    // Channel statistics only. No search or videos calls: per-post data is
    // PFM's job, and those calls burned most of the daily quota.
    const channelRes = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!channelRes.ok) throw new Error(`Channel API error: ${channelRes.statusText}`);
    const channelData = await channelRes.json();
    const channel = channelData.items?.[0];
    if (!channel) throw new Error("No YouTube channel found");

    const channelId = channel.id;
    const subscriberCount = parseInt(channel.statistics?.subscriberCount || "0");
    const totalVideoCount = parseInt(channel.statistics?.videoCount || "0");
    const today = new Date().toISOString().split("T")[0];

    await supabase
      .from("profiles")
      .update({
        youtube_handle: channel.snippet?.title || "",
        youtube_followers: subscriberCount,
        youtube_channel_id: channelId,
        last_youtube_sync: new Date().toISOString(),
      })
      .eq("id", userId);

    await supabase.from("platform_credentials").upsert(
      {
        user_id: userId,
        platform: "youtube",
        platform_user_id: channelId,
        platform_username: channel.snippet?.title || "",
        last_synced_at: new Date().toISOString(),
        is_active: true,
      },
      { onConflict: "user_id,platform" }
    );

    // The channel decides the brand. A grant for a personal channel must not
    // land on the main brand's numbers (it did: a 108-subscriber channel showed
    // on a different brand's media kit). No match means no write.
    const brandId = brandForGrant(
      brands as GrantBrand[],
      (mappedAccounts ?? []) as GrantAccount[],
      "youtube",
      [channel.snippet?.title, channel.snippet?.customUrl],
    );

    // followers_count and total_posts ONLY. See the header.
    let metricsError: { message: string } | null = null;
    if (brandId) {
      const { error } = await supabase.from("platform_metrics").upsert(
        {
          user_id: userId,
          brand_id: brandId,
          platform: "youtube",
          date: today,
          followers_count: subscriberCount,
          total_posts: totalVideoCount,
        },
        { onConflict: "brand_id,platform,date,social_account_key" }
      );
      metricsError = error;
      if (error) console.error("platform_metrics upsert error:", error);
    } else {
      console.warn(`youtube-sync: channel "${channel.snippet?.title}" matches none of the user's brands; subscriber count not written`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        subscriberCount,
        totalVideos: totalVideoCount,
        brandId,
        metricsError: metricsError?.message ?? null,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("YouTube sync error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
