import React, { useMemo, useState } from "react";
import {
  MessageSquareText,
  RefreshCw,
  Search,
  Tags,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";
import { contactAPI } from "../services/api";

const ContactsPanel = ({ contacts, loadContacts, loading, setError }) => {
  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState("all");
  const [selectedContact, setSelectedContact] = useState(null);
  const [conversationHistory, setConversationHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [notesDraft, setNotesDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const availableTags = useMemo(
    () =>
      [...new Set(contacts.flatMap((contact) => contact.tags || []))].sort(),
    [contacts]
  );

  const filteredContacts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return contacts.filter((contact) => {
      const matchesQuery =
        !normalizedQuery ||
        contact.name?.toLowerCase().includes(normalizedQuery) ||
        contact.username?.toLowerCase().includes(normalizedQuery) ||
        contact.notes?.toLowerCase().includes(normalizedQuery) ||
        (contact.lastFlow?.name || "").toLowerCase().includes(normalizedQuery);

      const matchesTag =
        tagFilter === "all" || (contact.tags || []).includes(tagFilter);

      return matchesQuery && matchesTag;
    });
  }, [contacts, query, tagFilter]);

  const selectContact = async (contact) => {
    setSelectedContact(contact);
    setNotesDraft(contact.notes || "");
    setTagInput("");

    try {
      setHistoryLoading(true);
      const response = await contactAPI.getConversations(contact._id);
      setConversationHistory(response.data.data);
    } catch (err) {
      console.error("Error loading conversations:", err);
      setError(
        err.response?.data?.error || "Failed to load conversation history."
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const saveContact = async () => {
    if (!selectedContact) return;

    try {
      setSaving(true);
      const response = await contactAPI.update(selectedContact._id, {
        notes: notesDraft,
        tags: selectedContact.tags || [],
      });
      setSelectedContact(response.data.data);
      await loadContacts();
    } catch (err) {
      console.error("Error updating contact:", err);
      setError(err.response?.data?.error || "Failed to save contact.");
    } finally {
      setSaving(false);
    }
  };

  const addTag = async () => {
    if (!selectedContact || !tagInput.trim()) return;

    try {
      setSaving(true);
      const response = await contactAPI.addTags(selectedContact._id, [tagInput]);
      setSelectedContact(response.data.data);
      setTagInput("");
      await loadContacts();
    } catch (err) {
      console.error("Error adding tag:", err);
      setError(err.response?.data?.error || "Failed to add tag.");
    } finally {
      setSaving(false);
    }
  };

  const deleteContact = async () => {
    if (!selectedContact) return;

    const confirmed = window.confirm(
      `Delete ${selectedContact.name || selectedContact.username || "this contact"}?`
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeletingId(selectedContact._id);
      await contactAPI.delete(selectedContact._id);
      setSelectedContact(null);
      setConversationHistory([]);
      await loadContacts();
    } catch (err) {
      console.error("Error deleting contact:", err);
      setError(err.response?.data?.error || "Failed to delete contact.");
    } finally {
      setDeletingId(null);
    }
  };

  const deleteContactFromList = async (contact, event) => {
    event.stopPropagation();

    const confirmed = window.confirm(
      `Delete ${contact.name || contact.username || "this contact"}?`
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeletingId(contact._id);
      await contactAPI.delete(contact._id);

      if (selectedContact?._id === contact._id) {
        setSelectedContact(null);
        setConversationHistory([]);
      }

      await loadContacts();
    } catch (err) {
      console.error("Error deleting contact:", err);
      setError(err.response?.data?.error || "Failed to delete contact.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-4 bg-white rounded-xl shadow-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Contacts CRM</h2>
            <p className="text-sm text-gray-500">
              Search, segment, and review conversation history
            </p>
          </div>
          <button
            onClick={loadContacts}
            disabled={loading}
            className="p-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50"
          >
            <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        <div className="space-y-3 mb-4">
          <div className="flex items-center gap-2 border border-gray-300 rounded-lg px-3 py-2">
            <Search size={16} className="text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name, username, notes, flow"
              className="w-full outline-none text-sm"
            />
          </div>

          <select
            value={tagFilter}
            onChange={(event) => setTagFilter(event.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none"
          >
            <option value="all">All tags</option>
            {availableTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3 max-h-[70vh] overflow-auto">
          {filteredContacts.map((contact) => (
            <div
              key={contact._id}
              className={`rounded-xl border p-4 transition-all ${
                selectedContact?._id === contact._id
                  ? "border-purple-300 bg-purple-50"
                  : "border-gray-200 bg-gray-50 hover:border-gray-300"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  onClick={() => selectContact(contact)}
                  className="flex-1 text-left"
                >
                  <div className="flex items-center gap-3 mb-3">
                    {contact.profilePic ? (
                      <img
                        src={contact.profilePic}
                        alt={contact.name}
                        className="w-12 h-12 rounded-full"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-purple-200 flex items-center justify-center text-purple-700 font-bold">
                        {contact.name?.[0] || "?"}
                      </div>
                    )}
                    <div>
                      <p className="font-semibold text-gray-900">{contact.name}</p>
                      <p className="text-sm text-gray-500">@{contact.username}</p>
                    </div>
                  </div>
                  <div className="text-sm text-gray-600 space-y-1">
                    <p>Conversations: {contact.conversationCount}</p>
                    <p>
                      Last flow: {contact.lastFlow?.name || "No automation yet"}
                    </p>
                    <p>
                      Last interaction:{" "}
                      {new Date(contact.lastInteraction).toLocaleDateString()}
                    </p>
                  </div>
                  {contact.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-3">
                      {contact.tags.map((tag) => (
                        <span
                          key={`${contact._id}-${tag}`}
                          className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full text-xs"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </button>

                <button
                  onClick={(event) => deleteContactFromList(contact, event)}
                  disabled={deletingId === contact._id}
                  className="shrink-0 p-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 disabled:opacity-50"
                  title="Delete contact"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="col-span-8 bg-white rounded-xl shadow-sm p-6">
        {selectedContact ? (
          <div className="space-y-6">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-purple-100 text-purple-700 p-3 rounded-xl">
                  <UserRound size={20} />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">
                    {selectedContact.name}
                  </h3>
                  <p className="text-sm text-gray-500">
                    @{selectedContact.username || "unknown"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={deleteContact}
                  disabled={deletingId === selectedContact._id}
                  className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 disabled:opacity-50 flex items-center gap-2"
                >
                  <Trash2 size={16} />
                  {deletingId === selectedContact._id ? "Deleting..." : "Delete"}
                </button>
                <button
                  onClick={saveContact}
                  disabled={saving}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Contact"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-sm text-gray-500">Conversation Count</p>
                <p className="text-xl font-semibold text-gray-900">
                  {selectedContact.conversationCount}
                </p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-sm text-gray-500">Last Triggered Flow</p>
                <p className="text-sm font-semibold text-gray-900">
                  {selectedContact.lastFlow?.name || "No flow yet"}
                </p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-sm text-gray-500">Last Activity</p>
                <p className="text-sm font-semibold text-gray-900">
                  {new Date(selectedContact.lastInteraction).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="bg-gray-50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Tags size={16} className="text-purple-600" />
                  <h4 className="font-semibold text-gray-900">Tags</h4>
                </div>
                <div className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(event) => setTagInput(event.target.value)}
                    placeholder="Add tag"
                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none"
                  />
                  <button
                    onClick={addTag}
                    disabled={saving}
                    className="px-3 py-2 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 disabled:opacity-50"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(selectedContact.tags || []).map((tag) => (
                    <span
                      key={`${selectedContact._id}-${tag}`}
                      className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-xs"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="bg-gray-50 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <MessageSquareText size={16} className="text-purple-600" />
                  <h4 className="font-semibold text-gray-900">Notes</h4>
                </div>
                <textarea
                  value={notesDraft}
                  onChange={(event) => setNotesDraft(event.target.value)}
                  rows={6}
                  placeholder="Add notes like lead quality, next step, or context..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none resize-none"
                />
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-3">
                Conversation History
              </h4>
              {historyLoading ? (
                <div className="text-gray-500 text-sm">Loading history...</div>
              ) : conversationHistory.length > 0 ? (
                <div className="space-y-4 max-h-[40vh] overflow-auto">
                  {conversationHistory.map((conversation) => (
                    <div
                      key={conversation.id}
                      className="rounded-xl border border-gray-200 bg-gray-50 p-4"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">
                            {conversation.flow?.name || "Manual conversation"}
                          </p>
                          <p className="text-xs text-gray-500">
                            {conversation.status} •{" "}
                            {new Date(conversation.updatedAt).toLocaleString()}
                          </p>
                        </div>
                        {conversation.flow?.keyword && (
                          <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded-full text-xs">
                            {conversation.flow.keyword}
                          </span>
                        )}
                      </div>
                      <div className="space-y-2">
                        {conversation.messages.map((message) => (
                          <div
                            key={message._id || `${conversation.id}-${message.timestamp}`}
                            className={`rounded-lg px-3 py-2 text-sm ${
                              message.sender === "bot"
                                ? "bg-purple-100 text-purple-900"
                                : "bg-white text-gray-800"
                            }`}
                          >
                            <p className="text-xs uppercase tracking-wide opacity-60 mb-1">
                              {message.sender}
                            </p>
                            <p>{message.content || "No content"}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-gray-500 text-sm">
                  No conversation history found for this contact.
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-96 text-gray-400">
            <Users size={64} className="mb-4" />
            <p className="text-lg">Select a contact to manage notes and history</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ContactsPanel;
