const axios = require("axios");
const fs = require("fs");
const path = require("path");
const Contact = require("../models/Contact");
const Conversation = require("../models/Conversation");
const RelationshipImport = require("../models/RelationshipImport");
const flowController = require("./flowController");
const contactController = require("./contactController");
const { DEFAULT_USER_ID } = require("../utils/normalizers");
const { sendSuccess, sendError } = require("../utils/responses");
const { summarizeComments } = require("../utils/commentSummary");

const INSTAGRAM_API_URL = "https://graph.facebook.com/v21.0";
const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models";
const DOWNLOADS_DIR = path.join(__dirname, "..", "downloads");
const LOGS_DIR = path.join(__dirname, "..", "logs");

async function writeLogLine(filename, payload) {
  try {
    await fs.promises.mkdir(LOGS_DIR, { recursive: true });
    const entry = `${new Date().toISOString()} ${JSON.stringify(payload)}\n`;
    await fs.promises.appendFile(path.join(LOGS_DIR, filename), entry, "utf8");
  } catch (error) {
    console.error("Failed to write log:", error.message);
  }
}

function getConfiguredRecipientIds() {
  return [
    process.env.INSTAGRAM_ACCOUNT_ID,
    process.env.FACEBOOK_PAGE_ID,
  ].filter(Boolean);
}

function logDebug(message, data) {
  const suffix = data ? ` ${JSON.stringify(data)}` : "";
  console.log(`[instagram] ${message}${suffix}`);
}

function getAccessToken() {
  return (
    process.env.FACEBOOK_PAGE_ACCESS_TOKEN ||
    process.env.PAGE_ACCESS_TOKEN ||
    process.env.INSTAGRAM_ACCESS_TOKEN
  );
}

function getMessagingAccessToken() {
  return (
    process.env.FACEBOOK_PAGE_ACCESS_TOKEN ||
    process.env.PAGE_ACCESS_TOKEN ||
    process.env.INSTAGRAM_ACCESS_TOKEN
  );
}

function getMessagingSenderId() {
  return process.env.FACEBOOK_PAGE_ID || "me";
}

async function graphGet(resourcePath, params = {}) {
  const response = await axios.get(`${INSTAGRAM_API_URL}/${resourcePath}`, {
    params: {
      access_token: getAccessToken(),
      ...params,
    },
  });

  return response.data;
}

function buildCommentSummaryTask(prompt, commentCount) {
  const trimmedPrompt = String(prompt || "").trim();
  const isSmallCommentSet = commentCount > 0 && commentCount < 10;

  if (trimmedPrompt) {
    if (isSmallCommentSet) {
      return `${trimmedPrompt}\n\nThere are only ${commentCount} comments, so keep the response very crisp and short. Prefer 1 short paragraph or up to 3 bullets unless the request explicitly asks for more detail.`;
    }

    return trimmedPrompt;
  }

  if (isSmallCommentSet) {
    return `Give a very crisp short summary of these comments in plain, simple language. Keep it to 1 short paragraph or up to 3 bullets. Mention the overall vibe and the most obvious request or theme only if it is clear.`;
  }

  return "Summarize the comments, identify key themes, sentiment, top requests, and suggest 2 next actions.";
}

async function generateGeminiSummary({
  comments,
  prompt,
  mediaId,
  caption = "",
}) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing in backend .env");
  }

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash-lite";
  const commentBlock =
    comments.length > 0
      ? comments
          .map(
            (comment, index) =>
              `${index + 1}. @${comment.username || "unknown"}: ${comment.text || ""}`
          )
          .join("\n")
      : "No comments were returned for this post.";
  const isSmallCommentSet = comments.length > 0 && comments.length < 10;

  const instructions =
    [
      "You summarize Instagram comments for creators and marketers.",
      "Be concise, practical, and honest.",
      isSmallCommentSet
        ? "If there are fewer than 10 comments, prefer a compact answer instead of a long report."
        : "Return clean markdown with these sections when possible:",
      isSmallCommentSet ? "Use 1 short paragraph or up to 3 bullets." : "## Overview",
      isSmallCommentSet ? "Avoid repeating the comments back." : "## Sentiment",
      isSmallCommentSet ? "Highlight only the strongest signal." : "## Key Themes",
      isSmallCommentSet ? "Skip empty sections." : "## Audience Intent",
      isSmallCommentSet ? "Do not over-analyze sparse data." : "## Recommended Actions",
      isSmallCommentSet ? "Keep the wording crisp and natural." : "Use short bullets under sections.",
      "If the user asks for a custom format, follow it closely but still keep the output polished and scannable.",
    ].join(" ");
  const userPrompt = buildCommentSummaryTask(prompt, comments.length);

  const response = await axios.post(
    `${GEMINI_API_URL}/${model}:generateContent`,
    {
      systemInstruction: {
        parts: [{ text: instructions }],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: [
                `Instagram media ID: ${mediaId}`,
                `Caption: ${caption || "No caption"}`,
                "",
                "Comments:",
                commentBlock,
                "",
                `Task: ${userPrompt}`,
              ].join("\n"),
            },
          ],
        },
      ],
    },
    {
      headers: {
        "x-goog-api-key": process.env.GEMINI_API_KEY,
        "Content-Type": "application/json",
      },
    }
  );

  const summary =
    response.data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("\n")
      .trim() || "The model returned no text summary for this request.";

  return {
    model,
    summary,
  };
}

function toDownloadUrl(filePath) {
  const relativePath = path
    .relative(path.join(__dirname, ".."), filePath)
    .replace(/\\/g, "/");

  return `http://localhost:${process.env.PORT || 5000}/${relativePath}`;
}

function parseMarkdownSummary(summaryText) {
  const cleanText = (value = "") =>
    String(value)
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/\*(.*?)\*/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .trim();

  const lines = String(summaryText || "")
    .split(/\r?\n/)
    .map((line) => line.trimEnd());

  const sections = [];
  let currentSection = null;

  for (const line of lines) {
    const headingMatch = line.match(/^##\s+(.+)$/);

    if (headingMatch) {
      currentSection = {
        title: cleanText(headingMatch[1]),
        items: [],
      };
      sections.push(currentSection);
      continue;
    }

    if (!line.trim()) {
      continue;
    }

    if (!currentSection) {
      currentSection = {
        title: "Summary",
        items: [],
      };
      sections.push(currentSection);
    }

    currentSection.items.push(cleanText(line.replace(/^[-*]\s*/, "")));
  }

  return sections;
}

function getGeminiDmConfig() {
  const model =
    process.env.GEMINI_DM_MODEL ||
    process.env.GEMINI_MODEL ||
    "gemini-2.5-flash-lite";
  const systemPrompt =
    process.env.GEMINI_DM_SYSTEM_PROMPT ||
    "You are BatCodes automated Instagram assistant. Reply in a friendly, concise tone. Keep responses under 2 sentences unless the user asks for details. Ask a short follow-up question when it helps move the conversation forward.";

  return { model, systemPrompt };
}

function buildGeminiConversation(messages = [], latestUserMessage = "") {
  const trimmed = messages
    .filter((msg) => msg && msg.content)
    .slice(-12)
    .map((msg) => ({
      role: msg.sender === "bot" ? "model" : "user",
      parts: [{ text: String(msg.content) }],
    }));

  if (
    latestUserMessage &&
    (trimmed.length === 0 ||
      trimmed[trimmed.length - 1].parts?.[0]?.text !== latestUserMessage)
  ) {
    trimmed.push({
      role: "user",
      parts: [{ text: String(latestUserMessage) }],
    });
  }

  return trimmed;
}

async function generateGeminiReply({ conversation, latestUserMessage }) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing in backend .env");
  }

  const { model, systemPrompt } = getGeminiDmConfig();
  const contents = buildGeminiConversation(
    conversation?.messages || [],
    latestUserMessage
  );

  const response = await axios.post(
    `${GEMINI_API_URL}/${model}:generateContent`,
    {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents,
    },
    {
      headers: {
        "x-goog-api-key": process.env.GEMINI_API_KEY,
        "Content-Type": "application/json",
      },
    }
  );

  const reply =
    response.data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("\n")
      .trim() || "";

  return reply;
}

async function sendGeminiMessage({
  senderId,
  conversation,
  latestUserMessage,
  options = {},
}) {
  const fallback =
    process.env.GEMINI_DM_FALLBACK ||
    "Thanks for reaching out! How can I help you today?";

  try {
    const reply = await generateGeminiReply({
      conversation,
      latestUserMessage,
    });

    const finalReply = reply || fallback;

    if (!shouldMockInstagram(options)) {
      await sendTextMessage(senderId, finalReply);
    }

    conversation.messages.push({
      sender: "bot",
      content: finalReply,
      nodeId: "gemini",
    });
    await conversation.save();

    return finalReply;
  } catch (error) {
    console.error("Gemini reply failed:", error.response?.data || error.message);

    if (!shouldMockInstagram(options)) {
      await sendTextMessage(senderId, fallback);
    }

    conversation.messages.push({
      sender: "bot",
      content: fallback,
      nodeId: "gemini-fallback",
    });
    await conversation.save();

    return fallback;
  }
}

function normalizeUsername(value = "") {
  const normalized = String(value || "").trim().replace(/^@+/, "");

  if (!normalized) {
    return "";
  }

  const match = normalized.match(/[A-Za-z0-9._]+/g);
  const candidate = match ? match.join("") : "";

  if (!candidate || !/[A-Za-z0-9]/.test(candidate)) {
    return "";
  }

  return candidate;
}

function normalizeRelationshipEntry(entry = {}) {
  const username = normalizeUsername(entry.username || "");
  if (!username) {
    return null;
  }

  const href =
    typeof entry.href === "string" && entry.href.trim().startsWith("http")
      ? entry.href.trim()
      : `https://www.instagram.com/${username}/`;

  return { username, href };
}

function dedupeRelationshipEntries(entries = []) {
  return [
    ...new Map(entries.map((entry) => [entry.username, entry])).values(),
  ].sort((a, b) => a.username.localeCompare(b.username));
}

function getExtensionFromMedia(media = {}) {
  const fallbackUrl = media.media_url || media.thumbnail_url || "";
  const pathname = fallbackUrl.split("?")[0];
  const ext = path.extname(pathname);

  if (ext) {
    return ext;
  }

  if (media.media_type === "VIDEO") {
    return ".mp4";
  }

  return ".jpg";
}

async function downloadMediaAsset(media, targetDir) {
  const mediaUrl = media.media_url || media.thumbnail_url;

  if (!mediaUrl) {
    throw new Error("No downloadable media URL was found for this post");
  }

  await fs.promises.mkdir(targetDir, { recursive: true });
  const extension = getExtensionFromMedia(media);
  const filePath = path.join(targetDir, `${media.id}${extension}`);
  const response = await axios.get(mediaUrl, { responseType: "arraybuffer" });

  await fs.promises.writeFile(filePath, response.data);

  return {
    id: media.id,
    filePath,
    fileName: path.basename(filePath),
    downloadUrl: toDownloadUrl(filePath),
    mediaType: media.media_type,
  };
}

async function sendTextMessage(recipientId, text, quickReplies = []) {
  logDebug("Sending message", {
    recipientId,
    senderId: getMessagingSenderId(),
    quickReplies: quickReplies.length,
  });

  const message = { text };

  if (quickReplies.length > 0) {
    message.quick_replies = quickReplies.map((button) => ({
      content_type: "text",
      title: button.text,
      payload: button.target || button.text,
    }));
  }

  try {
    const response = await axios.post(
      `${INSTAGRAM_API_URL}/${getMessagingSenderId()}/messages`,
      {
        recipient: { id: recipientId },
        messaging_type: "RESPONSE",
        message,
      },
      {
        params: {
          access_token: getMessagingAccessToken(),
        },
      }
    );

    await writeLogLine("instagram-events.log", {
      type: "message_sent",
      recipientId,
      senderId: getMessagingSenderId(),
      message: text,
    });

    return response.data;
  } catch (error) {
    const metaError = error.response?.data?.error;

    logDebug("Send API failed", {
      recipientId,
      senderId: getMessagingSenderId(),
      code: metaError?.code,
      type: metaError?.type,
      message: metaError?.message || error.message,
      usingPageToken: Boolean(
        process.env.FACEBOOK_PAGE_ACCESS_TOKEN || process.env.PAGE_ACCESS_TOKEN
      ),
    });
    await writeLogLine("instagram-events.log", {
      type: "message_send_failed",
      recipientId,
      senderId: getMessagingSenderId(),
      code: metaError?.code,
      error: metaError?.message || error.message,
    });

    if (metaError?.code === 3) {
      throw new Error(
        "Meta blocked the DM send call. Use a Page access token with messaging capability for the connected Facebook Page, and make sure the app has Messenger API for Instagram access."
      );
    }

    if (metaError?.code === 190) {
      throw new Error(
        "Meta rejected the messaging token because it is expired or invalid. Refresh the long-lived user token, generate a new Facebook Page access token for the connected page, and update FACEBOOK_PAGE_ACCESS_TOKEN in the backend .env file."
      );
    }

    throw error;
  }
}

function shouldMockInstagram(reqOrOptions = {}) {
  if (reqOrOptions?.testMode) {
    return true;
  }

  const headerValue =
    reqOrOptions?.headers?.["x-mock-instagram"] ||
    reqOrOptions?.headers?.["X-Mock-Instagram"];

  return headerValue === "true" || process.env.MOCK_INSTAGRAM === "true";
}

async function replyToComment(commentId, message) {
  const trimmedMessage = String(message || "").trim();
  if (!commentId || !trimmedMessage) {
    return null;
  }

  const response = await axios.post(
    `${INSTAGRAM_API_URL}/${commentId}/replies`,
    null,
    {
      params: {
        message: trimmedMessage,
        access_token: getAccessToken(),
      },
    }
  );

  await writeLogLine("instagram-events.log", {
    type: "comment_reply_sent",
    commentId,
    message: trimmedMessage,
  });

  return response.data;
}

async function getUserProfile(userId) {
  try {
    const response = await axios.get(`${INSTAGRAM_API_URL}/${userId}`, {
      params: {
        fields: "name,username,profile_pic",
        access_token: getAccessToken(),
      },
    });

    return response.data;
  } catch (error) {
    console.error(
      "Error getting Instagram profile:",
      error.response?.data || error.message
    );
    return null;
  }
}

function buildMockProfile(senderId) {
  const normalizedId = String(senderId || "test-user").trim();
  const suffix = normalizedId.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "");

  return {
    username: suffix ? `test-user-${suffix}`.toLowerCase() : "test-user",
    name: "TEST User",
    profile_pic: "",
  };
}

async function executeFlow(conversation, flow, recipientId, options = {}) {
  const nodeIndex = flow.nodes.findIndex(
    (node) => node.id === conversation.currentNodeId
  );

  if (nodeIndex === -1) {
    conversation.status = "completed";
    await conversation.save();
    return;
  }

  const node = flow.nodes[nodeIndex];

  if (node.delay > 0) {
    await new Promise((resolve) => setTimeout(resolve, node.delay * 1000));
  }

  if (shouldMockInstagram(options)) {
    conversation.messages.push({
      sender: "bot",
      content: node.content,
      nodeId: node.id,
    });
  } else {
    await sendTextMessage(recipientId, node.content, node.buttons || []);

    conversation.messages.push({
      sender: "bot",
      content: node.content,
      nodeId: node.id,
    });
  }

  if (node.buttons && node.buttons.length > 0) {
    await conversation.save();
    return;
  }

  const nextNode = flow.nodes[nodeIndex + 1];
  if (!nextNode) {
    conversation.status = "completed";
    flow.stats.completed += 1;
    await Promise.all([conversation.save(), flow.save()]);
    return;
  }

  conversation.currentNodeId = nextNode.id;
  await conversation.save();
  await executeFlow(conversation, flow, recipientId, options);
}

async function startFlow({
  senderId,
  message,
  userId,
  contactId,
  flow,
  options = {},
  fallbackToGemini = true,
}) {
  if (!flow) {
    logDebug("No flow matched incoming message", { senderId, message });
    if (!fallbackToGemini) {
      return { matched: false, conversation: null };
    }

    const conversation = await Conversation.create({
      contactId,
      instagramThreadId: senderId,
      currentNodeId: null,
      userId,
      messages: [{ sender: "user", content: message }],
    });

    await sendGeminiMessage({
      senderId,
      conversation,
      latestUserMessage: message,
      options,
    });

    return { matched: false, conversation };
  }

  logDebug("Starting flow", {
    senderId,
    flowId: flow._id,
    flowName: flow.name,
    trigger: flow.trigger,
    keyword: flow.keyword,
  });

  const conversation = await Conversation.create({
    contactId,
    flowId: flow._id,
    instagramThreadId: senderId,
    currentNodeId: flow.nodes[0]?.id,
    userId,
    messages: [{ sender: "user", content: message }],
  });

  flow.stats.triggered += 1;
  await flow.save();
  await executeFlow(conversation, flow, senderId, options);

  if (flow.trigger === "welcome") {
    try {
      await Contact.findByIdAndUpdate(contactId, { welcomeSent: true });
    } catch (error) {
      console.error("Failed to mark welcomeSent:", error.message);
    }
  }

  return { matched: true, flow, conversation };
}

async function continueConversation({
  conversation,
  flow,
  senderId,
  message,
  options = {},
}) {
  conversation.messages.push({
    sender: "user",
    content: message,
  });

  const currentNode = flow?.nodes?.find(
    (node) => node.id === conversation.currentNodeId
  );
  const matchedButton = currentNode?.buttons?.find(
    (button) => button.text.toLowerCase() === message.toLowerCase()
  );

  if (!matchedButton?.target) {
    logDebug("No button matched on active conversation", {
      senderId,
      message,
      conversationId: conversation._id,
    });
    await conversation.save();
    await sendGeminiMessage({
      senderId,
      conversation,
      latestUserMessage: message,
      options,
    });
    return;
  }

  conversation.currentNodeId = matchedButton.target;
  await conversation.save();
  await executeFlow(conversation, flow, senderId, options);
}

async function resolveIncomingText(event = {}) {
  if (event.message?.text) {
    return event.message.text;
  }

  if (event.postback?.payload) {
    return event.postback.payload;
  }

  if (event.message?.quick_reply?.payload) {
    return event.message.quick_reply.payload;
  }

  return "";
}

function isConfiguredAccountEvent(event = {}, entry = {}) {
  const configuredIds = getConfiguredRecipientIds();

  if (configuredIds.length === 0) {
    return true;
  }

  const eventIds = [
    event.recipient?.id,
    event.sender?.id,
    entry.id,
  ].filter(Boolean);

  return eventIds.some((id) => configuredIds.includes(String(id)));
}

async function resolveMatchingFlow(message, userId, contact) {
  const keywordFlow = await flowController.findFlowByKeyword(message, userId);

  if (keywordFlow) {
    return keywordFlow;
  }

  if (contact && contact.welcomeSent) {
    return null;
  }

  return flowController.findWelcomeFlow(userId);
}

async function completeConversation(conversation) {
  if (!conversation || conversation.status === "completed") {
    return;
  }

  conversation.status = "completed";
  await conversation.save();
}

async function processIncomingMessage(
  senderId,
  message,
  userId = DEFAULT_USER_ID,
  options = {}
) {
  try {
    const normalizedMessage = String(message || "").trim();
    logDebug("Processing incoming message", { senderId, message: normalizedMessage });

    if (!normalizedMessage) {
      return { success: true, ignored: true };
    }

    const profile = shouldMockInstagram(options)
      ? buildMockProfile(senderId)
      : await getUserProfile(senderId);
    const contact = await contactController.upsertContact({
      instagramId: senderId,
      username: profile?.username || "",
      name: profile?.name || "Unknown User",
      profilePic: profile?.profile_pic || "",
      userId,
    });

    if (!contact) {
      throw new Error("Unable to create or update contact");
    }

    const conversation = await Conversation.findOne({
      contactId: contact._id,
      status: "active",
    }).populate("flowId");

    const matchingFlow = await resolveMatchingFlow(
      normalizedMessage,
      userId,
      contact
    );
    await writeLogLine("instagram-events.log", {
      type: "flow_match",
      senderId,
      message: normalizedMessage,
      flowId: matchingFlow?._id || null,
      flowName: matchingFlow?.name || null,
      flowTrigger: matchingFlow?.trigger || null,
      flowKeyword: matchingFlow?.keyword || null,
    });

    if (!conversation) {
      await startFlow({
        senderId,
        message: normalizedMessage,
        userId,
        contactId: contact._id,
        flow: matchingFlow,
        options,
      });
      return { success: true };
    }

    const isDifferentFlow =
      matchingFlow &&
      String(conversation.flowId?._id || "") !== String(matchingFlow._id);

    const shouldRestartForKeyword =
      matchingFlow &&
      matchingFlow.trigger === "keyword" &&
      (isDifferentFlow || conversation.status === "active");

    if (shouldRestartForKeyword) {
      logDebug("Restarting conversation for keyword flow", {
        senderId,
        previousConversationId: conversation._id,
        nextFlowId: matchingFlow._id,
      });
      await completeConversation(conversation);
      await startFlow({
        senderId,
        message: normalizedMessage,
        userId,
        contactId: contact._id,
        flow: matchingFlow,
        options,
      });
      return { success: true, restarted: true };
    }

    await continueConversation({
      conversation,
      flow: conversation.flowId,
      senderId,
      message: normalizedMessage,
      options,
    });

    return { success: true };
  } catch (error) {
    console.error("Error processing incoming Instagram message:", error);
    return { success: false, error: error.message };
  }
}

function extractMessagingEvents(body) {
  if (
    !["instagram", "page"].includes(body.object) ||
    !Array.isArray(body.entry)
  ) {
    return [];
  }

  return body.entry.flatMap((entry) =>
    (Array.isArray(entry.messaging) ? entry.messaging : []).map((event) => ({
      entry,
      event,
    }))
  );
}

function extractCommentEvents(body) {
  if (!["instagram", "page"].includes(body.object) || !Array.isArray(body.entry)) {
    return [];
  }

  return body.entry.flatMap((entry) =>
    (Array.isArray(entry.changes) ? entry.changes : [])
      .filter((change) => change?.field === "comments" && change?.value)
      .map((change) => ({
        entry,
        change,
      }))
  );
}

async function processIncomingComment(change = {}, userId = DEFAULT_USER_ID, options = {}) {
  try {
    const comment = change.value || {};
    const senderId = comment.from?.id ? String(comment.from.id) : "";
    const message = String(comment.text || "").trim();

    if (!senderId || !message) {
      return { success: true, ignored: true };
    }

    if (
      senderId === String(process.env.INSTAGRAM_ACCOUNT_ID) ||
      senderId === String(process.env.FACEBOOK_PAGE_ID)
    ) {
      return { success: true, ignored: true };
    }

    const contact = await contactController.upsertContact({
      instagramId: senderId,
      username: comment.from?.username || "",
      name: comment.from?.username || "Instagram Commenter",
      profilePic: "",
      userId,
    });

    if (!contact) {
      throw new Error("Unable to create or update contact from comment");
    }

    const matchingFlow = await flowController.findCommentFlow(message, userId);
    await writeLogLine("instagram-events.log", {
      type: "comment_flow_match",
      senderId,
      commentId: comment.id || null,
      mediaId: comment.media?.id || null,
      message,
      flowId: matchingFlow?._id || null,
      flowName: matchingFlow?.name || null,
      flowTrigger: matchingFlow?.trigger || null,
      flowKeyword: matchingFlow?.keyword || null,
    });

    if (!matchingFlow) {
      return { success: true, matched: false };
    }

    if (matchingFlow.commentReply && !shouldMockInstagram(options)) {
      try {
        await replyToComment(comment.id, matchingFlow.commentReply);
      } catch (error) {
        console.error(
          "Comment reply failed:",
          error.response?.data || error.message
        );
        await writeLogLine("instagram-events.log", {
          type: "comment_reply_failed",
          commentId: comment.id || null,
          error: error.response?.data?.error?.message || error.message,
        });
      }
    }

    const flowMessage = `Comment on media ${comment.media?.id || "unknown"}: ${message}`;
    await startFlow({
      senderId,
      message: flowMessage,
      userId,
      contactId: contact._id,
      flow: matchingFlow,
      options,
      fallbackToGemini: false,
    });

    return { success: true, matched: true, flow: matchingFlow };
  } catch (error) {
    console.error("Error processing Instagram comment:", error);
    return { success: false, error: error.message };
  }
}

exports.verifyWebhook = (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === process.env.INSTAGRAM_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
};

exports.handleWebhook = async (req, res) => {
  try {
    const events = extractMessagingEvents(req.body);
    const commentEvents = extractCommentEvents(req.body);
    logDebug("Webhook received", { eventCount: events.length, object: req.body.object });
    await writeLogLine("instagram-webhook.log", {
      type: "webhook_received",
      object: req.body.object,
      entryCount: Array.isArray(req.body.entry) ? req.body.entry.length : 0,
      raw: req.body,
    });

    await Promise.all(
      events.map(async ({ entry, event }) => {
        if (!isConfiguredAccountEvent(event, entry)) {
          logDebug("Ignoring event for non-configured account", {
            entryId: entry.id,
            senderId: event.sender?.id,
            recipientId: event.recipient?.id,
          });
          await writeLogLine("instagram-events.log", {
            type: "event_ignored",
            reason: "non_configured_account",
            entryId: entry.id,
            senderId: event.sender?.id,
            recipientId: event.recipient?.id,
          });
          return;
        }

        if (event.message?.is_echo) {
          await writeLogLine("instagram-events.log", {
            type: "event_ignored",
            reason: "echo_message",
            entryId: entry.id,
            senderId: event.sender?.id,
            recipientId: event.recipient?.id,
            text: event.message?.text || "",
          });
          return;
        }

        if (
          event.sender?.id &&
          (event.sender.id === event.recipient?.id ||
            String(event.sender.id) === String(process.env.INSTAGRAM_ACCOUNT_ID))
        ) {
          await writeLogLine("instagram-events.log", {
            type: "event_ignored",
            reason: "self_message",
            entryId: entry.id,
            senderId: event.sender?.id,
            recipientId: event.recipient?.id,
            text: event.message?.text || "",
          });
          return;
        }

        const incomingText = await resolveIncomingText(event);
        logDebug("Resolved incoming event", {
          entryId: entry.id,
          senderId: event.sender?.id,
          recipientId: event.recipient?.id,
          text: incomingText,
        });
        await writeLogLine("instagram-events.log", {
          type: "incoming_message",
          entryId: entry.id,
          senderId: event.sender?.id,
          recipientId: event.recipient?.id,
          text: incomingText,
        });

        if (incomingText && event.sender?.id) {
          await processIncomingMessage(
            event.sender.id,
            incomingText,
            DEFAULT_USER_ID,
            { headers: req.headers }
          );
        }
      })
    );

    await Promise.all(
      commentEvents.map(async ({ entry, change }) => {
        const comment = change.value || {};
        const senderId = comment.from?.id;

        if (!senderId) {
          return;
        }

        if (String(senderId) === String(process.env.INSTAGRAM_ACCOUNT_ID)) {
          await writeLogLine("instagram-events.log", {
            type: "event_ignored",
            reason: "self_comment",
            entryId: entry.id,
            senderId,
            commentId: comment.id || null,
            text: comment.text || "",
          });
          return;
        }

        await writeLogLine("instagram-events.log", {
          type: "incoming_comment",
          entryId: entry.id,
          senderId,
          commentId: comment.id || null,
          mediaId: comment.media?.id || null,
          text: comment.text || "",
        });

        await processIncomingComment(change, DEFAULT_USER_ID, {
          headers: req.headers,
        });
      })
    );

    return res.status(200).send("EVENT_RECEIVED");
  } catch (error) {
    console.error("Webhook handler error:", error.response?.data || error.message);
    return res.sendStatus(500);
  }
};

exports.sendTestMessage = async (req, res) => {
  try {
    const { recipientId, message } = req.body;

    if (!recipientId || !message) {
      return sendError(res, 400, "recipientId and message are required");
    }

    const result = await sendTextMessage(recipientId, message);
    return sendSuccess(res, result);
  } catch (error) {
    return sendError(
      res,
      500,
      error.response?.data?.error?.message || error.message
    );
  }
};

exports.getAccountDetails = async (_req, res) => {
  try {
    const data = await graphGet(process.env.INSTAGRAM_ACCOUNT_ID, {
      fields:
        "id,username,name,biography,followers_count,follows_count,media_count,profile_picture_url,website",
    });

    return sendSuccess(res, data);
  } catch (error) {
    return sendError(
      res,
      500,
      error.response?.data?.error?.message || error.message
    );
  }
};

exports.getPosts = async (req, res) => {
  try {
    const limit = Number(req.query.limit || 12);
    const data = await graphGet(`${process.env.INSTAGRAM_ACCOUNT_ID}/media`, {
      limit,
      fields:
        "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,comments_count,like_count,children{media_type,media_url,thumbnail_url}",
    });

    return sendSuccess(res, data.data || []);
  } catch (error) {
    return sendError(
      res,
      500,
      error.response?.data?.error?.message || error.message
    );
  }
};

exports.downloadPost = async (req, res) => {
  try {
    const media = await graphGet(req.params.mediaId, {
      fields:
        "id,media_type,media_url,thumbnail_url,caption,permalink,timestamp,children{media_type,media_url,thumbnail_url,id}",
    });

    const targetDir = path.join(DOWNLOADS_DIR, media.id);
    let files = [];

    if (media.media_type === "CAROUSEL_ALBUM" && media.children?.data?.length) {
      files = await Promise.all(
        media.children.data.map((item) => downloadMediaAsset(item, targetDir))
      );
    } else {
      files = [await downloadMediaAsset(media, targetDir)];
    }

    return sendSuccess(res, {
      mediaId: media.id,
      mediaType: media.media_type,
      caption: media.caption || "",
      files,
    });
  } catch (error) {
    return sendError(
      res,
      500,
      error.response?.data?.error?.message || error.message
    );
  }
};

exports.getCommentSummary = async (req, res) => {
  try {
    const limit = Number(req.query.limit || 50);
    const prompt =
      req.method === "POST" ? String(req.body.prompt || "") : String(req.query.prompt || "");
    const useAI =
      req.method === "POST"
        ? Boolean(req.body.useAI)
        : String(req.query.useAI || "").toLowerCase() === "true";
    const commentsResponse = await graphGet(`${req.params.mediaId}/comments`, {
      limit,
      fields: "id,text,timestamp,username,like_count",
    });
    const media = await graphGet(req.params.mediaId, {
      fields: "id,caption",
    });

    const comments = commentsResponse.data || [];
    const summary = summarizeComments(comments);

    let aiSummary = null;
    let aiError = null;
    if (useAI) {
      try {
        aiSummary = await generateGeminiSummary({
          comments,
          prompt,
          mediaId: req.params.mediaId,
          caption: media.caption || "",
        });
        aiSummary.sections = parseMarkdownSummary(aiSummary.summary);
      } catch (error) {
        aiError =
          error.response?.data?.error?.message ||
          error.message ||
          "Gemini summary failed";
      }
    }

    return sendSuccess(res, {
      mediaId: req.params.mediaId,
      prompt,
      comments,
      ...summary,
      aiSummary,
      aiError,
    });
  } catch (error) {
    return sendError(
      res,
      500,
      error.response?.data?.error?.message || error.message
    );
  }
};

exports.testKeywordTrigger = async (req, res) => {
  try {
    const senderId = String(req.body.senderId || `test-user-${Date.now()}`);
    const message = String(req.body.message || "").trim();
    const userId = String(req.body.userId || DEFAULT_USER_ID);
    const source = String(req.body.source || "dm").trim().toLowerCase();

    if (!message) {
      return sendError(res, 400, "message is required");
    }

    const result =
      source === "comment"
        ? await processIncomingComment(
            {
              value: {
                id: `test-comment-${Date.now()}`,
                text: message,
                from: {
                  id: senderId,
                  username: senderId,
                },
                media: {
                  id: "test-media",
                },
              },
            },
            userId,
            { testMode: true }
          )
        : await processIncomingMessage(senderId, message, userId, {
            testMode: true,
          });

    if (!result.success) {
      return sendError(res, 500, result.error);
    }

    const conversation = await Conversation.findOne({
      instagramThreadId: senderId,
      userId,
    })
      .sort({ createdAt: -1 })
      .populate("flowId")
      .populate("contactId");

    return sendSuccess(res, {
      senderId,
      message,
      source,
      matchedFlow: conversation?.flowId
        ? {
            id: conversation.flowId._id,
            name: conversation.flowId.name,
            trigger: conversation.flowId.trigger,
            keyword: conversation.flowId.keyword,
            matchType: conversation.flowId.matchType,
          }
        : null,
      conversation,
    });
  } catch (error) {
    return sendError(res, 500, error.message);
  }
};

exports.saveRelationshipImport = async (req, res) => {
  try {
    const type = String(req.body.type || "").trim();
    const userId = String(req.body.userId || DEFAULT_USER_ID);
    const entries = Array.isArray(req.body.entries) ? req.body.entries : [];

    if (!["followers", "following"].includes(type)) {
      return sendError(res, 400, "type must be followers or following");
    }

    const normalizedEntries = dedupeRelationshipEntries(
      entries.map(normalizeRelationshipEntry).filter(Boolean)
    );

    const saved = await RelationshipImport.findOneAndUpdate(
      { userId, type },
      {
        userId,
        type,
        entries: normalizedEntries,
        count: normalizedEntries.length,
        uploadedAt: new Date(),
      },
      { upsert: true, new: true, runValidators: true }
    );

    return sendSuccess(res, {
      type: saved.type,
      entries: saved.entries,
      count: saved.count,
      uploadedAt: saved.uploadedAt,
    });
  } catch (error) {
    return sendError(res, 500, error.message);
  }
};

exports.getRelationshipImports = async (req, res) => {
  try {
    const userId = String(req.query.userId || DEFAULT_USER_ID);
    const type = String(req.query.type || "").trim();

    if (type) {
      if (!["followers", "following"].includes(type)) {
        return sendError(res, 400, "type must be followers or following");
      }

      const doc = await RelationshipImport.findOne({ userId, type });
      return sendSuccess(res, {
        type,
        entries: doc?.entries || [],
        count: doc?.count || 0,
        uploadedAt: doc?.uploadedAt || null,
      });
    }

    const docs = await RelationshipImport.find({
      userId,
      type: { $in: ["followers", "following"] },
    });

    const payload = {
      followers: [],
      following: [],
      updatedAt: {
        followers: null,
        following: null,
      },
      counts: {
        followers: 0,
        following: 0,
      },
    };

    docs.forEach((doc) => {
      payload[doc.type] = doc.entries || [];
      payload.updatedAt[doc.type] = doc.uploadedAt || null;
      payload.counts[doc.type] = doc.count || 0;
    });

    return sendSuccess(res, payload);
  } catch (error) {
    return sendError(res, 500, error.message);
  }
};

module.exports = {
  sendMessage: sendTextMessage,
  sendMessageWithButtons: (recipientId, message, buttons) =>
    sendTextMessage(recipientId, message, buttons),
  getAccountDetails: exports.getAccountDetails,
  getPosts: exports.getPosts,
  downloadPost: exports.downloadPost,
  getCommentSummary: exports.getCommentSummary,
  getUserProfile,
  processIncomingMessage,
  processIncomingComment,
  verifyWebhook: exports.verifyWebhook,
  handleWebhook: exports.handleWebhook,
  sendTestMessage: exports.sendTestMessage,
  testKeywordTrigger: exports.testKeywordTrigger,
  saveRelationshipImport: exports.saveRelationshipImport,
  getRelationshipImports: exports.getRelationshipImports,
};
