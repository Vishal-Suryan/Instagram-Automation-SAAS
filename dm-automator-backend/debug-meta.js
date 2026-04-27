const axios = require("axios");
require("dotenv").config();

const GRAPH_VERSION = "v21.0";
const GRAPH_BASE_URL = `https://graph.facebook.com/${GRAPH_VERSION}`;
const APP_TOKEN = `${process.env.INSTAGRAM_APP_ID}|${process.env.INSTAGRAM_APP_SECRET}`;

function normalizeCallbackUrl(rawUrl) {
  const cleaned = String(rawUrl || "")
    .split("->")[0]
    .trim()
    .replace(/\/+$/, "");

  if (!cleaned) {
    return "not-set";
  }

  if (cleaned.endsWith("/api/instagram/webhook")) {
    return cleaned;
  }

  return `${cleaned}/api/instagram/webhook`;
}

async function query(label, path, params) {
  try {
    const response = await axios.get(`${GRAPH_BASE_URL}/${path}`, { params });
    return { label, ok: true, data: response.data };
  } catch (error) {
    return {
      label,
      ok: false,
      data: error.response?.data || { message: error.message },
    };
  }
}

async function run() {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  const igId = process.env.INSTAGRAM_ACCOUNT_ID;
  const pageId = process.env.FACEBOOK_PAGE_ID;
  const callbackUrl = normalizeCallbackUrl(process.env.WEBHOOK_CALLBACK_URL);

  console.log("Meta debug summary\n");
  console.log("Configured Instagram Account ID:", igId);
  console.log("Configured Facebook Page ID:", pageId);
  console.log("Configured Webhook URL:", callbackUrl);
  console.log("");

  const checks = await Promise.all([
    query("Token owner", "me", {
      access_token: token,
      fields: "id,name",
    }),
    query("Page linkage", pageId, {
      access_token: token,
      fields: "id,name,instagram_business_account",
    }),
    query("Instagram account", igId, {
      access_token: token,
      fields: "id,username,name",
    }),
    query("Permissions", "me/permissions", {
      access_token: token,
    }),
    query("Pages via me/accounts", "me/accounts", {
      access_token: token,
    }),
    query("Webhook subscriptions", `${process.env.INSTAGRAM_APP_ID}/subscriptions`, {
      access_token: APP_TOKEN,
    }),
  ]);

  for (const result of checks) {
    console.log(`== ${result.label} ==`);
    console.log(JSON.stringify(result.data, null, 2));
    console.log("");
  }
}

run();
