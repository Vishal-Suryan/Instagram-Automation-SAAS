const axios = require("axios");
require("dotenv").config();

const GRAPH_BASE_URL = "https://graph.facebook.com/v21.0";

function getUserAccessToken() {
  return process.env.META_USER_ACCESS_TOKEN || process.env.INSTAGRAM_ACCESS_TOKEN;
}

async function getPageToken() {
  try {
    const userToken = getUserAccessToken();

    if (!userToken) {
      throw new Error(
        "Missing user access token. Set META_USER_ACCESS_TOKEN in .env before running this script."
      );
    }

    console.log("Getting Page access token for Instagram messaging...\n");

    const pagesResponse = await axios.get(`${GRAPH_BASE_URL}/me/accounts`, {
      params: {
        access_token: userToken,
      },
    });

    console.log(`Found ${pagesResponse.data.data.length} pages.\n`);

    for (const page of pagesResponse.data.data) {
      console.log(`Page: ${page.name}`);
      console.log(`Page ID: ${page.id}`);

      try {
        const igResponse = await axios.get(`${GRAPH_BASE_URL}/${page.id}`, {
          params: {
            fields: "instagram_business_account",
            access_token: page.access_token,
          },
        });

        const igId = igResponse.data.instagram_business_account?.id;

        if (!igId) {
          console.log("Connected Instagram account: none\n");
          continue;
        }

        console.log(`Connected Instagram account ID: ${igId}`);

        if (String(igId) === String(process.env.INSTAGRAM_ACCOUNT_ID)) {
          console.log("This page is connected to your configured Instagram account.\n");
          console.log("Update .env with:");
          console.log(`FACEBOOK_PAGE_ACCESS_TOKEN=${page.access_token}`);
          console.log("");
          console.log(
            "After updating .env, run `node debug-token.js` and then `node test-send-message.js`."
          );
          return;
        }

        console.log("This page does not match INSTAGRAM_ACCOUNT_ID.\n");
      } catch (error) {
        console.log(
          "Error checking Instagram linkage:",
          error.response?.data || error.message
        );
        console.log("");
      }
    }

    console.log(
      "No matching page was found. Double-check FACEBOOK_PAGE_ID and INSTAGRAM_ACCOUNT_ID in .env."
    );
    process.exitCode = 1;
  } catch (error) {
    console.error(
      "Error getting Page access token:",
      error.response?.data || error.message
    );
    process.exitCode = 1;
  }
}

getPageToken();
