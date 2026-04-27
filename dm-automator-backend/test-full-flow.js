const axios = require("axios");

async function testFullFlow() {
  try {
    const senderId = `test-user-${Date.now()}`;
    const message = process.argv[2] || "test";

    console.log("Testing keyword trigger flow...\n");
    console.log("Sender ID:", senderId);
    console.log("Message:", message);
    console.log("");

    const response = await axios.post(
      "http://localhost:5000/api/instagram/test-trigger",
      {
        senderId,
        message,
        userId: "default-user",
      }
    );

    const result = response.data.data;

    if (!result.matchedFlow) {
      console.log("No active flow matched this message.");
      return;
    }

    console.log("Matched Flow:");
    console.log(`  Name: ${result.matchedFlow.name}`);
    console.log(`  Trigger: ${result.matchedFlow.trigger}`);
    console.log(`  Keyword: ${result.matchedFlow.keyword}`);
    console.log("");

    console.log("Conversation Messages:");
    result.conversation.messages.forEach((entry, index) => {
      console.log(`  ${index + 1}. [${entry.sender}] ${entry.content}`);
    });
  } catch (error) {
    console.error("Error:", error.response?.data || error.message);
  }
}

testFullFlow();
