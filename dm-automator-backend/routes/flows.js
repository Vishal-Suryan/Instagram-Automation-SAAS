const express = require("express");
const router = express.Router();
const flowController = require("../controllers/flowController");

router.get("/", flowController.getAllFlows);
router.get("/:id", flowController.getFlow);
router.post("/", flowController.createFlow);
router.put("/:id", flowController.updateFlow);
router.delete("/:id", flowController.deleteFlow);
router.patch("/:id/toggle", flowController.toggleFlowStatus);

module.exports = router;
