const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
  sender: {
    type: String,
    enum: ["bot", "user"],
    required: true,
  },
  content: String,
  timestamp: {
    type: Date,
    default: Date.now,
  },
  nodeId: String,
});

const conversationSchema = new mongoose.Schema(
  {
    contactId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contact",
      required: true,
    },
    flowId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Flow",
    },
    instagramThreadId: String,
    messages: { type: [messageSchema], default: [] },
    currentNodeId: String,
    status: {
      type: String,
      enum: ["active", "completed", "paused"],
      default: "active",
    },
    userId: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

conversationSchema.index({ userId: 1, instagramThreadId: 1, status: 1 });

module.exports = mongoose.model("Conversation", conversationSchema);
