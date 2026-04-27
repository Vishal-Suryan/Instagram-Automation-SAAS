const axios = require("axios");
require("dotenv").config();

const GRAPH_BASE_URL = "https://graph.facebook.com/v21.0";

function getShortLivedUserToken() {
  return (
    process.env.META_SHORT_LIVED_USER_TOKEN ||
    process.env.SHORT_LIVED_USER_TOKEN ||
    process.env.INSTAGRAM_ACCESS_TOKEN
  );
}

async function getLongLivedToken() {
  try {
    const shortToken = getShortLivedUserToken();

    if (!shortToken) {
      throw new Error(
        "Missing short-lived user token. Set META_SHORT_LIVED_USER_TOKEN in .env before running this script."
      );
    }

    if (!process.env.INSTAGRAM_APP_ID || !process.env.INSTAGRAM_APP_SECRET) {
      throw new Error(
        "INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET are required in .env."
      );
    }

    console.log("Converting short-lived user token to long-lived token...\n");

    const response = await axios.get(`${GRAPH_BASE_URL}/oauth/access_token`, {
      params: {
        grant_type: "fb_exchange_token",
        client_id: process.env.INSTAGRAM_APP_ID,
        client_secret: process.env.INSTAGRAM_APP_SECRET,
        fb_exchange_token: shortToken,
      },
    });

    const expiresInSeconds = Number(response.data.expires_in || 0);
    const expiresAt = expiresInSeconds
      ? new Date(Date.now() + expiresInSeconds * 1000).toISOString()
      : "unknown";

    console.log("Long-lived user token generated.\n");
    console.log("Add this to .env:");
    console.log(`META_USER_ACCESS_TOKEN=${response.data.access_token}`);
    console.log("");
    console.log("Expires in days:", Math.floor(expiresInSeconds / 86400));
    console.log("Approximate expiry:", expiresAt);
    console.log("");
    console.log(
      "Next step: run `node get-page-token.js` to derive a Page access token for Instagram messaging."
    );
  } catch (error) {
    console.error(
      "Error generating long-lived token:",
      error.response?.data || error.message
    );
    process.exitCode = 1;
  }
}

getLongLivedToken();
