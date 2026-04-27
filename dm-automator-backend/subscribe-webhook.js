const axios = require("axios");
require("dotenv").config();

function normalizeCallbackUrl(rawUrl) {
  const cleaned = String(rawUrl || "")
    .split("->")[0]
    .trim()
    .replace(/\/+$/, "");

  if (!cleaned) {
    return "";
  }

  if (cleaned.endsWith("/api/instagram/webhook")) {
    return cleaned;
  }

  return `${cleaned}/api/instagram/webhook`;
}

async function subscribeWebhook() {
  try {
    console.log("Subscribing to Instagram Webhooks\n");

    const appToken = `${process.env.INSTAGRAM_APP_ID}|${process.env.INSTAGRAM_APP_SECRET}`;
    const callbackUrl = normalizeCallbackUrl(process.env.WEBHOOK_CALLBACK_URL);
    const verifyToken = process.env.INSTAGRAM_VERIFY_TOKEN;

    console.log("Configuration:");
    console.log("  App ID:", process.env.INSTAGRAM_APP_ID);
    console.log("  Callback URL:", callbackUrl);
    console.log("  Verify Token:", verifyToken);

    if (!callbackUrl) {
      throw new Error(
        "WEBHOOK_CALLBACK_URL is missing in .env. Set it to your public backend URL or the full /api/instagram/webhook URL."
      );
    }

    try {
      new URL(callbackUrl);
    } catch (_error) {
      throw new Error(`WEBHOOK_CALLBACK_URL is not a valid URL: ${callbackUrl}`);
    }

    console.log("\nAttempting to subscribe...\n");

    const response = await axios.post(
      `https://graph.facebook.com/v18.0/${process.env.INSTAGRAM_APP_ID}/subscriptions`,
      null,
      {
        params: {
          object: "instagram",
          callback_url: callbackUrl,
          fields: "messages,messaging_postbacks,messaging_optins",
          verify_token: verifyToken,
          access_token: appToken,
        },
      }
    );

    console.log("Subscription successful");
    console.log("Response:", response.data);
  } catch (error) {
    console.error("Subscription failed");

    if (error.response?.data?.error) {
      console.error("\nError Details:");
      console.error("  Message:", error.response.data.error.message);
      console.error("  Type:", error.response.data.error.type);
      console.error("  Code:", error.response.data.error.code);
    } else {
      console.error("Error:", error.message);
    }
  }
}

subscribeWebhook();
