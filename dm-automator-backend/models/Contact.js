const mongoose = require("mongoose");

const contactSchema = new mongoose.Schema(
  {
    instagramId: {
      type: String,
      required: true,
      trim: true,
    },
    username: { type: String, default: "" },
    name: { type: String, default: "Unknown User" },
    profilePic: { type: String, default: "" },
    tags: { type: [String], default: [] },
    notes: { type: String, default: "" },
    lastInteraction: { type: Date, default: Date.now },
    conversationCount: {
      type: Number,
      default: 0,
    },
    welcomeSent: {
      type: Boolean,
      default: false,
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

contactSchema.index({ userId: 1, instagramId: 1 }, { unique: true });

module.exports = mongoose.model("Contact", contactSchema);
