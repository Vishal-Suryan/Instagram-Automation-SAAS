const axios = require("axios");
require("dotenv").config();

async function checkSubscriptions() {
  try {
    console.log("🔍 Checking Instagram Webhook Subscriptions\n");

    const appToken = `${process.env.INSTAGRAM_APP_ID}|${process.env.INSTAGRAM_APP_SECRET}`;

    // Check all subscriptions
    const response = await axios.get(
      `https://graph.facebook.com/v18.0/${process.env.INSTAGRAM_APP_ID}/subscriptions`,
      {
        params: {
          access_token: appToken,
        },
      }
    );

    console.log("Current Subscriptions:");
    console.log(JSON.stringify(response.data, null, 2));

    if (!response.data.data || response.data.data.length === 0) {
      console.log("\n❌ NO WEBHOOK SUBSCRIPTIONS FOUND!");
      console.log("\nYou need to:");
      console.log("1. Go to Meta Developer Console");
      console.log("2. Navigate to Webhooks");
      console.log("3. Subscribe to Instagram webhooks");
      return;
    }

    // Check each subscription
    response.data.data.forEach((sub) => {
      console.log("\n📡 Subscription Found:");
      console.log("  Object:", sub.object);
      console.log("  Callback URL:", sub.callback_url);
      console.log("  Active:", sub.active);
      console.log("  Fields:", sub.fields.join(", "));

      // Check if messages field is subscribed
      if (sub.fields.includes("messages")) {
        console.log('  ✅ "messages" field is subscribed');
      } else {
        console.log('  ❌ "messages" field is NOT subscribed!');
      }
    });
  } catch (error) {
    console.error("❌ Error:", error.response?.data || error.message);
  }
}

checkSubscriptions();
