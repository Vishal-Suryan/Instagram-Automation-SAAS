const express = require("express");
const router = express.Router();
const instagramController = require("../controllers/instagramController");

// Webhook verification
router.get("/webhook", instagramController.verifyWebhook);

router.get("/account", instagramController.getAccountDetails);
router.get("/posts", instagramController.getPosts);
router.get("/posts/:mediaId/comments-summary", instagramController.getCommentSummary);
router.post("/posts/:mediaId/comments-summary", instagramController.getCommentSummary);
router.post("/posts/:mediaId/download", instagramController.downloadPost);

router.get("/relationships", instagramController.getRelationshipImports);
router.post("/relationships", instagramController.saveRelationshipImport);

// Webhook events
router.post("/webhook", instagramController.handleWebhook);

// Test endpoint
router.post("/send-test", instagramController.sendTestMessage);
router.post("/test-trigger", instagramController.testKeywordTrigger);

module.exports = router;
