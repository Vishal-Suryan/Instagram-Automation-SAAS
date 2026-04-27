const express = require("express");
const router = express.Router();
const contactController = require("../controllers/contactController");

router.get("/", contactController.getAllContacts);
router.get("/:id", contactController.getContact);
router.get("/:id/conversations", contactController.getContactConversations);
router.put("/:id", contactController.updateContact);
router.delete("/:id", contactController.deleteContact);
router.post("/:id/tags", contactController.addTags);

module.exports = router;
