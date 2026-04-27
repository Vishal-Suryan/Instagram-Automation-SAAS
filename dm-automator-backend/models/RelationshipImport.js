const mongoose = require("mongoose");

const entrySchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true },
    href: { type: String, default: "" },
  },
  { _id: false }
);

const relationshipImportSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["followers", "following"],
      required: true,
    },
    entries: {
      type: [entrySchema],
      default: [],
    },
    count: {
      type: Number,
      default: 0,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

relationshipImportSchema.index({ userId: 1, type: 1 }, { unique: true });

module.exports = mongoose.model("RelationshipImport", relationshipImportSchema);
