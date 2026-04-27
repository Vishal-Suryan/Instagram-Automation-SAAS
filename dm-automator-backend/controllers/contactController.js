const Contact = require("../models/Contact");
const Conversation = require("../models/Conversation");
const {
  DEFAULT_USER_ID,
  normalizeContactPayload,
} = require("../utils/normalizers");
const { sendSuccess, sendMessage, sendError } = require("../utils/responses");

async function enrichContact(contact) {
  const latestConversation = await Conversation.findOne({
    contactId: contact._id,
  })
    .sort({ updatedAt: -1 })
    .populate("flowId");

  return {
    ...contact.toObject(),
    lastConversation: latestConversation
      ? {
          id: latestConversation._id,
          status: latestConversation.status,
          updatedAt: latestConversation.updatedAt,
          lastMessage:
            latestConversation.messages?.[latestConversation.messages.length - 1]
              ?.content || "",
          messageCount: latestConversation.messages?.length || 0,
        }
      : null,
    lastFlow: latestConversation?.flowId
      ? {
          id: latestConversation.flowId._id,
          name: latestConversation.flowId.name,
          trigger: latestConversation.flowId.trigger,
          keyword: latestConversation.flowId.keyword,
        }
      : null,
  };
}

// Get all contacts
exports.getAllContacts = async (req, res) => {
  try {
    const userId = req.query.userId || DEFAULT_USER_ID;
    const contacts = await Contact.find({ userId }).sort({
      lastInteraction: -1,
    });
    const enrichedContacts = await Promise.all(
      contacts.map((contact) => enrichContact(contact))
    );
    return sendSuccess(res, enrichedContacts);
  } catch (error) {
    return sendError(res, 500, error.message);
  }
};

// Get single contact
exports.getContact = async (req, res) => {
  try {
    const contact = await Contact.findById(req.params.id);
    if (!contact) {
      return sendError(res, 404, "Contact not found");
    }
    return sendSuccess(res, await enrichContact(contact));
  } catch (error) {
    return sendError(res, 500, error.message);
  }
};

exports.getContactConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      contactId: req.params.id,
    })
      .sort({ updatedAt: -1 })
      .populate("flowId");

    return sendSuccess(
      res,
      conversations.map((conversation) => ({
        id: conversation._id,
        status: conversation.status,
        flow: conversation.flowId
          ? {
              id: conversation.flowId._id,
              name: conversation.flowId.name,
              trigger: conversation.flowId.trigger,
              keyword: conversation.flowId.keyword,
            }
          : null,
        updatedAt: conversation.updatedAt,
        createdAt: conversation.createdAt,
        messages: conversation.messages,
      }))
    );
  } catch (error) {
    return sendError(res, 500, error.message);
  }
};

// Create or update contact
exports.upsertContact = async (contactData) => {
  try {
    const normalized = normalizeContactPayload({
      ...contactData,
      userId: contactData.userId || DEFAULT_USER_ID,
      lastInteraction: new Date(),
    });
    const contact = await Contact.findOneAndUpdate(
      { instagramId: normalized.instagramId, userId: normalized.userId },
      {
        ...normalized,
        $inc: { conversationCount: 1 },
      },
      { upsert: true, new: true, runValidators: true }
    );
    return contact;
  } catch (error) {
    console.error("Error upserting contact:", error);
    return null;
  }
};

// Update contact
exports.updateContact = async (req, res) => {
  try {
    const updates = normalizeContactPayload(req.body);
    const contact = await Contact.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!contact) {
      return sendError(res, 404, "Contact not found");
    }
    return sendSuccess(res, await enrichContact(contact));
  } catch (error) {
    return sendError(res, 400, error.message);
  }
};

// Delete contact
exports.deleteContact = async (req, res) => {
  try {
    const contact = await Contact.findByIdAndDelete(req.params.id);
    if (!contact) {
      return sendError(res, 404, "Contact not found");
    }
    return sendMessage(res, "Contact deleted successfully");
  } catch (error) {
    return sendError(res, 500, error.message);
  }
};

// Add tags to contact
exports.addTags = async (req, res) => {
  try {
    const tags = Array.isArray(req.body.tags) ? req.body.tags : [];
    const contact = await Contact.findById(req.params.id);
    if (!contact) {
      return sendError(res, 404, "Contact not found");
    }
    contact.tags = [
      ...new Set([
        ...contact.tags,
        ...tags.map((tag) => String(tag).trim()).filter(Boolean),
      ]),
    ];
    await contact.save();
    return sendSuccess(res, await enrichContact(contact));
  } catch (error) {
    return sendError(res, 400, error.message);
  }
};
