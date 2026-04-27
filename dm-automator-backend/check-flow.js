const axios = require("axios");

async function checkFlow() {
  try {
    const response = await axios.get(
      "http://localhost:5000/api/flows?userId=default-user",
    );

    console.log("📋 Current Flows:\n");

    if (response.data.data.length === 0) {
      console.log("❌ No flows found!");
      console.log("Go to http://localhost:3000 and create a flow.");
      return;
    }

    response.data.data.forEach((flow) => {
      console.log(`Flow: ${flow.name}`);
      console.log(`  ID: ${flow._id}`);
      console.log(`  Trigger: ${flow.trigger}`);
      console.log(`  Keyword: "${flow.keyword}"`);
      console.log(`  Active: ${flow.active ? "✅ YES" : "❌ NO"}`);
      console.log(`  Nodes: ${flow.nodes.length}`);
      flow.nodes.forEach((node, i) => {
        console.log(`    ${i + 1}. ${node.content.substring(0, 50)}...`);
      });
      console.log("");
    });
  } catch (error) {
    console.error("❌ Error:", error.message);
    console.log("Make sure backend is running on http://localhost:5000");
  }
}

checkFlow();
