const axios = require("axios");
require("dotenv").config();

const GRAPH_BASE_URL = "https://graph.facebook.com/v21.0";

function getTokenToInspect() {
  return (
    process.env.FACEBOOK_PAGE_ACCESS_TOKEN ||
    process.env.PAGE_ACCESS_TOKEN ||
    process.env.META_USER_ACCESS_TOKEN ||
    process.env.INSTAGRAM_ACCESS_TOKEN
  );
}

async function debugToken() {
  try {
    const inputToken = getTokenToInspect();
    const appId = process.env.INSTAGRAM_APP_ID;
    const appSecret = process.env.INSTAGRAM_APP_SECRET;

    if (!inputToken) {
      throw new Error(
        "No token found. Set FACEBOOK_PAGE_ACCESS_TOKEN, PAGE_ACCESS_TOKEN, META_USER_ACCESS_TOKEN, or INSTAGRAM_ACCESS_TOKEN."
      );
    }

    if (!appId || !appSecret) {
      throw new Error(
        "INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET are required in .env."
      );
    }

    const response = await axios.get(`${GRAPH_BASE_URL}/debug_token`, {
      params: {
        input_token: inputToken,
        access_token: `${appId}|${appSecret}`,
      },
    });

    const data = response.data.data || {};
    const expiresAt = data.expires_at
      ? new Date(data.expires_at * 1000).toISOString()
      : "unknown";

    console.log("Token debug info\n");
    console.log("Valid:", data.is_valid);
    console.log("Type:", data.type || "unknown");
    console.log("App ID:", data.app_id || "unknown");
    console.log("User ID:", data.user_id || "unknown");
    console.log("Expires at:", expiresAt);
    console.log("Scopes:", (data.scopes || []).join(", ") || "none");
    console.log("");
    console.log(JSON.stringify(data, null, 2));
  } catch (error) {
    console.error(
      "Error debugging token:",
      error.response?.data || error.message
    );
    process.exitCode = 1;
  }
}

debugToken();
