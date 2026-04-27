require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const flowRoutes = require("./routes/flows");
const contactRoutes = require("./routes/contacts");
const instagramRoutes = require("./routes/instagram");
const instagramController = require("./controllers/instagramController");
const { sendError } = require("./utils/responses");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/downloads", express.static(path.join(__dirname, "downloads")));

app.get("/", (_req, res) => {
  res.json({
    success: true,
    data: {
      name: "DM Automator Backend",
      api: "/api",
      status: "running",
    },
  });
});

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    data: {
      status: "OK",
      message: "Server is running",
      database:
        mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    },
  });
});

app.use("/api/flows", flowRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/instagram", instagramRoutes);
app.get("/webhook", instagramController.verifyWebhook);
app.post("/webhook", instagramController.handleWebhook);

app.use("/api/*", (_req, res) => sendError(res, 404, "API route not found"));

app.use((err, _req, res, _next) => {
  console.error("Unhandled server error:", err);
  return sendError(res, 500, err.message);
});

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log("MongoDB connected"))
  .catch((error) => console.error("MongoDB connection error:", error));

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`API: http://localhost:${PORT}/api`);
  console.log(`Webhook: http://localhost:${PORT}/api/instagram/webhook`);
});
