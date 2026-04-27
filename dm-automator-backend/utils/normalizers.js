const DEFAULT_USER_ID = "default-user";

function normalizeButton(button = {}) {
  return {
    text: String(button.text || "Button").trim(),
    action: button.action || "goto",
    target: button.target || "",
  };
}

function normalizeNode(node = {}, index = 0) {
  return {
    id: node.id || `n${index + 1}`,
    type: node.type || "message",
    content: String(node.content || "").trim(),
    delay: Number.isFinite(Number(node.delay)) ? Number(node.delay) : 0,
    buttons: Array.isArray(node.buttons)
      ? node.buttons.map(normalizeButton)
      : [],
  };
}

function normalizeStats(stats = {}) {
  return {
    triggered: Number.isFinite(Number(stats.triggered))
      ? Number(stats.triggered)
      : 0,
    completed: Number.isFinite(Number(stats.completed))
      ? Number(stats.completed)
      : 0,
  };
}

function normalizeFlowPayload(payload = {}, { isCreate = false } = {}) {
  const trigger = payload.trigger || "keyword";
  const hasKeywordTrigger =
    trigger === "keyword" || trigger === "comment_keyword";
  const nodes = Array.isArray(payload.nodes) ? payload.nodes : [];

  return {
    ...(payload.name !== undefined || isCreate
      ? { name: String(payload.name || "Untitled Flow").trim() }
      : {}),
    ...(payload.trigger !== undefined || isCreate
      ? { trigger }
      : {}),
    ...(payload.keyword !== undefined || hasKeywordTrigger || isCreate
      ? { keyword: hasKeywordTrigger ? String(payload.keyword || "").trim() : "" }
      : {}),
    ...(payload.matchType !== undefined || isCreate
      ? {
          matchType:
            payload.matchType === "exact" ? "exact" : "contains",
        }
      : {}),
    ...(payload.commentReply !== undefined || isCreate
      ? { commentReply: String(payload.commentReply || "").trim() }
      : {}),
    ...(payload.active !== undefined || isCreate
      ? { active: Boolean(payload.active) }
      : {}),
    ...(payload.userId !== undefined || isCreate
      ? { userId: String(payload.userId || DEFAULT_USER_ID) }
      : {}),
    ...(payload.nodes !== undefined || isCreate
      ? {
          nodes:
            nodes.length > 0
              ? nodes.map((node, index) => normalizeNode(node, index))
              : [normalizeNode({}, 0)],
        }
      : {}),
    ...(payload.stats !== undefined || isCreate
      ? { stats: normalizeStats(payload.stats) }
      : {}),
  };
}

function normalizeContactPayload(payload = {}) {
  return {
    ...(payload.instagramId !== undefined
      ? { instagramId: String(payload.instagramId).trim() }
      : {}),
    ...(payload.username !== undefined
      ? { username: String(payload.username || "").trim() }
      : {}),
    ...(payload.name !== undefined
      ? { name: String(payload.name || "Unknown User").trim() }
      : {}),
    ...(payload.profilePic !== undefined
      ? { profilePic: String(payload.profilePic || "").trim() }
      : {}),
    ...(payload.notes !== undefined
      ? { notes: String(payload.notes || "").trim() }
      : {}),
    ...(payload.tags !== undefined
      ? {
          tags: Array.isArray(payload.tags)
            ? [...new Set(payload.tags.map((tag) => String(tag).trim()).filter(Boolean))]
            : [],
        }
      : {}),
    ...(payload.lastInteraction !== undefined
      ? { lastInteraction: new Date(payload.lastInteraction) }
      : {}),
    ...(payload.conversationCount !== undefined
      ? {
          conversationCount: Number.isFinite(Number(payload.conversationCount))
            ? Number(payload.conversationCount)
            : 0,
        }
      : {}),
    ...(payload.welcomeSent !== undefined
      ? { welcomeSent: Boolean(payload.welcomeSent) }
      : {}),
    ...(payload.userId !== undefined
      ? { userId: String(payload.userId || DEFAULT_USER_ID) }
      : {}),
  };
}

module.exports = {
  DEFAULT_USER_ID,
  normalizeButton,
  normalizeNode,
  normalizeStats,
  normalizeFlowPayload,
  normalizeContactPayload,
};
