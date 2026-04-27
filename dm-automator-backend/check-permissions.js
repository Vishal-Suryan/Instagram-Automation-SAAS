const axios = require("axios");
require("dotenv").config();

async function checkPermissions() {
  try {
    console.log("Checking token permissions...\n");

    // Check token info
    const tokenInfo = await axios.get("https://graph.facebook.com/v18.0/me", {
      params: {
        access_token: process.env.INSTAGRAM_ACCESS_TOKEN,
        fields: "id,name",
      },
    });
    console.log("✅ Token is valid for:", tokenInfo.data);

    // Check permissions
    const permissions = await axios.get(
      "https://graph.facebook.com/v18.0/me/permissions",
      {
        params: {
          access_token: process.env.INSTAGRAM_ACCESS_TOKEN,
        },
      }
    );

    console.log("\n📋 Permissions:");
    permissions.data.data.forEach((perm) => {
      console.log(`  ${perm.permission}: ${perm.status}`);
    });

    // Check Instagram account
    const accounts = await axios.get(
      "https://graph.facebook.com/v18.0/me/accounts",
      {
        params: {
          access_token: process.env.INSTAGRAM_ACCESS_TOKEN,
        },
      }
    );
    console.log("\n📄 Pages:", accounts.data.data.length);
  } catch (error) {
    console.error("❌ Error:", error.response?.data || error.message);
  }
}

checkPermissions();
