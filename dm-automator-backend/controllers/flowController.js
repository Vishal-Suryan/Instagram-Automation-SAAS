const Flow = require("../models/Flow");
const {
  DEFAULT_USER_ID,
  normalizeFlowPayload,
} = require("../utils/normalizers");
const { sendSuccess, sendMessage, sendError } = require("../utils/responses");

function validateFlowForActivation(flow = {}) {
  const errors = [];
  const trigger = String(flow.trigger || "keyword");
  const nodes = Array.isArray(flow.nodes) ? flow.nodes : [];
  const keywordRequired = ["keyword", "comment_keyword"].includes(trigger);

  if (!String(flow.name || "").trim()) {
    errors.push("Flow name is required.");
  }

  if (keywordRequired && !String(flow.keyword || "").trim()) {
    errors.push("A trigger phrase is required for keyword-based flows.");
  }

  if (nodes.length === 0) {
    errors.push("Add at least one message step before activating the flow.");
  }

  nodes.forEach((node, index) => {
    if (!String(node.content || "").trim()) {
      errors.push(`Message ${index + 1} cannot be empty.`);
    }

    (Array.isArray(node.buttons) ? node.buttons : []).forEach((button, buttonIndex) => {
      if (!String(button.text || "").trim()) {
        errors.push(`Button ${buttonIndex + 1} in message ${index + 1} needs text.`);
      }

      if (!String(button.target || "").trim()) {
        errors.push(`Button ${buttonIndex + 1} in message ${index + 1} needs a target.`);
      }
    });
  });

  return errors;
}

// Get all flows for a user
exports.getAllFlows = async (req, res) => {
  try {
    const userId = req.query.userId || DEFAULT_USER_ID;
    const flows = await Flow.find({ userId }).sort({ createdAt: -1 });
    return sendSuccess(res, flows);
  } catch (error) {
    return sendError(res, 500, error.message);
  }
};

// Get single flow
exports.getFlow = async (req, res) => {
  try {
    const flow = await Flow.findById(req.params.id);
    if (!flow) {
      return sendError(res, 404, "Flow not found");
    }
    return sendSuccess(res, flow);
  } catch (error) {
    return sendError(res, 500, error.message);
  }
};

// Create new flow
exports.createFlow = async (req, res) => {
  try {
    const payload = normalizeFlowPayload(req.body, { isCreate: true });
    const activationErrors = payload.active
      ? validateFlowForActivation(payload)
      : [];

    if (activationErrors.length > 0) {
      return sendError(res, 400, activationErrors.join(" "));
    }

    const flow = new Flow(payload);
    await flow.save();
    return sendSuccess(res, flow, 201);
  } catch (error) {
    return sendError(res, 400, error.message);
  }
};

// Update flow
exports.updateFlow = async (req, res) => {
  try {
    const updates = normalizeFlowPayload(req.body);
    const existingFlow = await Flow.findById(req.params.id);
    if (!existingFlow) {
      return sendError(res, 404, "Flow not found");
    }

    const nextFlow = {
      ...existingFlow.toObject(),
      ...updates,
    };
    const activationErrors = nextFlow.active
      ? validateFlowForActivation(nextFlow)
      : [];

    if (activationErrors.length > 0) {
      return sendError(res, 400, activationErrors.join(" "));
    }

    const flow = await Flow.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    return sendSuccess(res, flow);
  } catch (error) {
    return sendError(res, 400, error.message);
  }
};

// Delete flow
exports.deleteFlow = async (req, res) => {
  try {
    const flow = await Flow.findByIdAndDelete(req.params.id);
    if (!flow) {
      return sendError(res, 404, "Flow not found");
    }
    return sendMessage(res, "Flow deleted successfully");
  } catch (error) {
    return sendError(res, 500, error.message);
  }
};

// Toggle flow active status
exports.toggleFlowStatus = async (req, res) => {
  try {
    const flow = await Flow.findById(req.params.id);
    if (!flow) {
      return sendError(res, 404, "Flow not found");
    }

    if (!flow.active) {
      const activationErrors = validateFlowForActivation(flow);
      if (activationErrors.length > 0) {
        return sendError(res, 400, activationErrors.join(" "));
      }
    }

    flow.active = !flow.active;
    await flow.save();
    return sendSuccess(res, flow);
  } catch (error) {
    return sendError(res, 500, error.message);
  }
};

function extractCandidateKeywords(message = "") {
  const normalizedMessage = String(message || "").toLowerCase().trim();

  if (!normalizedMessage) {
    return [];
  }

  const tokens = normalizedMessage
    .split(/\s+/)
    .map((token) => token.replace(/[^\w-]/g, "").trim())
    .filter(Boolean);

  return [...new Set([normalizedMessage, ...tokens])];
}

function matchesKeywordFlow(flow, message = "") {
  const normalizedMessage = String(message || "").toLowerCase().trim();
  const normalizedKeyword = String(flow?.keyword || "").toLowerCase().trim();

  if (!normalizedMessage || !normalizedKeyword) {
    return false;
  }

  if (flow.matchType === "exact") {
    return extractCandidateKeywords(normalizedMessage).includes(normalizedKeyword);
  }

  return normalizedMessage.includes(normalizedKeyword);
}

async function findMatchingFlow({
  message,
  userId,
  triggerTypes = ["keyword"],
}) {
  try {
    const normalizedMessage = String(message || "").toLowerCase().trim();
    if (!normalizedMessage && !triggerTypes.includes("comment_any")) {
      return null;
    }

    const primaryFlows = await Flow.find({
      active: true,
      trigger: { $in: triggerTypes },
      userId: userId || DEFAULT_USER_ID,
    }).sort({ updatedAt: -1, createdAt: -1 });

    let flow =
      primaryFlows.find((candidate) => {
        if (candidate.trigger === "comment_any") {
          return true;
        }

        return matchesKeywordFlow(candidate, normalizedMessage);
      }) || null;

    if (!flow && userId) {
      const fallbackFlows = await Flow.find({
        active: true,
        trigger: { $in: triggerTypes },
      }).sort({ updatedAt: -1, createdAt: -1 });

      flow =
        fallbackFlows.find((candidate) => {
          if (candidate.trigger === "comment_any") {
            return true;
          }

          return matchesKeywordFlow(candidate, normalizedMessage);
        }) || null;
    }

    return flow;
  } catch (error) {
    console.error("Error finding flow:", error);
    return null;
  }
}

// Find flow by keyword
exports.findFlowByKeyword = async (keyword, userId) => {
  return findMatchingFlow({
    message: keyword,
    userId,
    triggerTypes: ["keyword"],
  });
};

exports.findWelcomeFlow = async (userId) => {
  try {
    let flow = await Flow.findOne({
      trigger: "welcome",
      active: true,
      userId: userId || DEFAULT_USER_ID,
    }).sort({ updatedAt: -1, createdAt: -1 });
    if (!flow && userId) {
      flow = await Flow.findOne({
        trigger: "welcome",
        active: true,
      }).sort({ updatedAt: -1, createdAt: -1 });
    }
    return flow;
  } catch (error) {
    console.error("Error finding welcome flow:", error);
    return null;
  }
};

exports.findCommentFlow = async (commentText, userId) => {
  return findMatchingFlow({
    message: commentText,
    userId,
    triggerTypes: ["comment_keyword", "comment_any"],
  });
};
