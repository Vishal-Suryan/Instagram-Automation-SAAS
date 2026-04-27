const mongoose = require("mongoose");

const buttonSchema = new mongoose.Schema({
  text: { type: String, trim: true, default: "Button" },
  action: { type: String, default: "goto" },
  target: { type: String, default: "" },
});

const nodeSchema = new mongoose.Schema({
  id: { type: String, required: true },
  type: { type: String, default: "message" },
  content: { type: String, default: "" },
  delay: { type: Number, default: 0, min: 0 },
  buttons: { type: [buttonSchema], default: [] },
});

const flowSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    trigger: {
      type: String,
      enum: ["keyword", "manual", "welcome", "comment_keyword", "comment_any"],
      default: "keyword",
    },
    keyword: {
      type: String,
      lowercase: true,
      trim: true,
    },
    matchType: {
      type: String,
      enum: ["contains", "exact"],
      default: "contains",
    },
    commentReply: {
      type: String,
      default: "",
      trim: true,
    },
    active: {
      type: Boolean,
      default: false,
    },
    nodes: {
      type: [nodeSchema],
      default: [
        {
          id: "n1",
          type: "message",
          content: "Type your message here...",
          delay: 0,
          buttons: [],
        },
      ],
    },
    userId: {
      type: String,
      required: true,
    },
    stats: {
      triggered: { type: Number, default: 0 },
      completed: { type: Number, default: 0 },
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster keyword lookups
flowSchema.index({ userId: 1, keyword: 1, active: 1 });
flowSchema.index({ userId: 1, trigger: 1, active: 1 });

module.exports = mongoose.model("Flow", flowSchema);
