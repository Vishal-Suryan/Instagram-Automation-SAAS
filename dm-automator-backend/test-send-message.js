const axios = require("axios");
require("dotenv").config();

function getMessagingSenderId() {
  return process.env.FACEBOOK_PAGE_ID || "me";
}

function getMessagingToken() {
  return (
    process.env.FACEBOOK_PAGE_ACCESS_TOKEN ||
    process.env.PAGE_ACCESS_TOKEN ||
    process.env.INSTAGRAM_ACCESS_TOKEN
  );
}

async function testSendMessage() {
  try {
    const senderId = getMessagingSenderId();
    const token = getMessagingToken();

    console.log("Testing Instagram Direct Messaging API...\n");
    console.log("Using:");
    console.log("  Instagram Account ID:", process.env.INSTAGRAM_ACCOUNT_ID);
    console.log("  Facebook Page ID:", process.env.FACEBOOK_PAGE_ID || "not-set");
    console.log("  Messaging sender ID:", senderId);
    console.log("  Token length:", token?.length || 0);
    console.log("");

    if (!token) {
      throw new Error(
        "Missing messaging token. Set FACEBOOK_PAGE_ACCESS_TOKEN or PAGE_ACCESS_TOKEN in .env",
      );
    }

    const response = await axios.post(
      `https://graph.facebook.com/v18.0/${senderId}/messages`,
      {
        recipient: {
          id: process.env.INSTAGRAM_ACCOUNT_ID,
        },
        messaging_type: "RESPONSE",
        message: {
          text: "Test message from bot! This is working!",
        },
      },
      {
        params: {
          access_token: token,
        },
      },
    );

    console.log("Message sent successfully via Instagram API!");
    console.log("Response:", response.data);
    console.log("\nCheck your Instagram DMs for the message.");
  } catch (error) {
    console.error("Cannot send messages!");

    if (error.response?.data?.error) {
      const err = error.response.data.error;
      console.error("\nError Details:");
      console.error("  Message:", err.message);
      console.error("  Type:", err.type);
      console.error("  Code:", err.code);

      if (err.code === 190) {
        console.error("\nToken issue detected.");
        console.error(
          "The current messaging token is expired or invalid. Generate a fresh long-lived user token, derive a new Page access token, and update FACEBOOK_PAGE_ACCESS_TOKEN in .env."
        );
        console.error(
          "Suggested order: `node get-long-token.js` -> `node get-page-token.js` -> `node debug-token.js` -> `node test-send-message.js`."
        );
      }

      if (err.code === 10 || err.code === 200) {
        console.error("\nPermissions issue detected.");
        console.error(
          "The app may still need proper Messenger API for Instagram access or tester linkage.",
        );
      }

      if (err.code === 3) {
        console.error("\nMessaging capability issue detected.");
        console.error(
          "Use a Page access token for the connected Facebook Page and confirm Messenger API for Instagram is enabled for the app.",
        );
      }
    } else {
      console.error("Error:", error.message);
    }
  }
}

testSendMessage();
