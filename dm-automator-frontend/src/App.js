import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CopyPlus,
  Image,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import { contactAPI, flowAPI, instagramAPI } from "./services/api";
import InstagramPanel from "./components/InstagramPanel";
import ContactsPanel from "./components/ContactsPanel";

const TRIGGER_OPTIONS = [
  { value: "keyword", label: "Keyword DM" },
  { value: "manual", label: "Manual" },
  { value: "welcome", label: "Welcome Message" },
  { value: "comment_keyword", label: "Comment Keyword" },
  { value: "comment_any", label: "Any Comment" },
];

const FLOW_TEMPLATES = [
  {
    id: "dm-lead",
    name: "Lead Capture DM",
    trigger: "keyword",
    keyword: "price",
    matchType: "contains",
    commentReply: "",
    nodes: [
      {
        id: "n1",
        type: "message",
        content: "Thanks for reaching out. What product are you interested in?",
        delay: 0,
        buttons: [],
      },
      {
        id: "n2",
        type: "message",
        content: "Share your budget or goal and I will guide you quickly.",
        delay: 0,
        buttons: [],
      },
    ],
  },
  {
    id: "comment-to-dm",
    name: "Comment To DM",
    trigger: "comment_keyword",
    keyword: "details",
    matchType: "contains",
    commentReply: "Sent you a DM with the details.",
    nodes: [
      {
        id: "n1",
        type: "message",
        content: "Thanks for commenting. Here are the details you asked for.",
        delay: 0,
        buttons: [],
      },
      {
        id: "n2",
        type: "message",
        content: "If you want, reply here with your question and I will help further.",
        delay: 0,
        buttons: [],
      },
    ],
  },
  {
    id: "welcome-basic",
    name: "Welcome New Contact",
    trigger: "welcome",
    keyword: "",
    matchType: "contains",
    commentReply: "",
    nodes: [
      {
        id: "n1",
        type: "message",
        content: "Welcome. Thanks for messaging us.",
        delay: 0,
        buttons: [],
      },
      {
        id: "n2",
        type: "message",
        content: "Tell me what you need and I will point you in the right direction.",
        delay: 0,
        buttons: [],
      },
    ],
  },
];

const App = () => {
  const [activeTab, setActiveTab] = useState("flows");
  const [flows, setFlows] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [selectedFlow, setSelectedFlow] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [testMessage, setTestMessage] = useState("");
  const [testingTrigger, setTestingTrigger] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const getFlowValidationErrors = (flow) => {
    if (!flow) {
      return [];
    }

    const errors = [];
    const keywordRequired = ["keyword", "comment_keyword"].includes(flow.trigger);

    if (!String(flow.name || "").trim()) {
      errors.push("Flow name is required.");
    }

    if (keywordRequired && !String(flow.keyword || "").trim()) {
      errors.push("Trigger phrase is required.");
    }

    if (!Array.isArray(flow.nodes) || flow.nodes.length === 0) {
      errors.push("Add at least one message step.");
      return errors;
    }

    flow.nodes.forEach((node, index) => {
      if (!String(node.content || "").trim()) {
        errors.push(`Message ${index + 1} cannot be empty.`);
      }

      (Array.isArray(node.buttons) ? node.buttons : []).forEach(
        (button, buttonIndex) => {
          if (!String(button.text || "").trim()) {
            errors.push(
              `Button ${buttonIndex + 1} in message ${index + 1} needs text.`
            );
          }

          if (!String(button.target || "").trim()) {
            errors.push(
              `Button ${buttonIndex + 1} in message ${index + 1} needs a target.`
            );
          }
        }
      );
    });

    return errors;
  };

  useEffect(() => {
    loadFlows();
    loadContacts();
  }, []);

  useEffect(() => {
    if (!selectedFlow) {
      setTestMessage("");
      setTestResult(null);
      return;
    }

    if (
      selectedFlow.trigger === "keyword" ||
      selectedFlow.trigger === "comment_keyword"
    ) {
      setTestMessage(selectedFlow.keyword || "");
    } else if (selectedFlow.trigger === "comment_any") {
      setTestMessage("Love this post");
    } else if (selectedFlow.trigger === "welcome") {
      setTestMessage("hi");
    } else {
      setTestMessage("manual test");
    }

    setTestResult(null);
  }, [selectedFlow]);

  const loadFlows = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await flowAPI.getAll();
      const nextFlows = response.data.data;
      setFlows(nextFlows);

      if (selectedFlow) {
        const updatedSelection = nextFlows.find(
          (flow) => flow._id === selectedFlow._id
        );
        setSelectedFlow(updatedSelection || null);
      }
    } catch (err) {
      console.error("Error loading flows:", err);
      setError("Failed to load flows. Make sure backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const loadContacts = async () => {
    try {
      const response = await contactAPI.getAll();
      setContacts(response.data.data);
    } catch (err) {
      console.error("Error loading contacts:", err);
    }
  };

  const createNewFlow = async () => {
    try {
      setSaving(true);
      const response = await flowAPI.create({
        name: "New Flow",
        trigger: "keyword",
        keyword: "",
        matchType: "contains",
        commentReply: "",
        active: false,
        nodes: [
          {
            id: "n1",
            type: "message",
            content: "Type your message here...",
            delay: 0,
            buttons: [],
          },
        ],
      });

      setFlows((current) => [response.data.data, ...current]);
      setSelectedFlow(response.data.data);
    } catch (err) {
      console.error("Error creating flow:", err);
      alert("Failed to create flow");
    } finally {
      setSaving(false);
    }
  };

  const createFlowFromTemplate = async (template) => {
    try {
      setSaving(true);
      const response = await flowAPI.create({
        ...template,
        active: false,
      });

      setFlows((current) => [response.data.data, ...current]);
      setSelectedFlow(response.data.data);
    } catch (err) {
      console.error("Error creating flow from template:", err);
      alert(err.response?.data?.error || "Failed to create template flow");
    } finally {
      setSaving(false);
    }
  };

  const deleteFlow = async (id) => {
    if (!window.confirm("Are you sure you want to delete this flow?")) return;

    try {
      setSaving(true);
      await flowAPI.delete(id);
      setFlows((current) => current.filter((flow) => flow._id !== id));
      if (selectedFlow?._id === id) {
        setSelectedFlow(null);
      }
    } catch (err) {
      console.error("Error deleting flow:", err);
      alert("Failed to delete flow");
    } finally {
      setSaving(false);
    }
  };

  const updateFlow = async (updates) => {
    if (!selectedFlow) return;

    try {
      const response = await flowAPI.update(selectedFlow._id, {
        ...selectedFlow,
        ...updates,
      });

      setFlows((current) =>
        current.map((flow) =>
          flow._id === selectedFlow._id ? response.data.data : flow
        )
      );
      setSelectedFlow(response.data.data);
    } catch (err) {
      console.error("Error updating flow:", err);
      alert("Failed to update flow");
    }
  };

  const toggleFlowStatus = async (id) => {
    try {
      const flowToToggle =
        selectedFlow?._id === id
          ? selectedFlow
          : flows.find((flow) => flow._id === id);

      if (flowToToggle && !flowToToggle.active) {
        const validationErrors = getFlowValidationErrors(flowToToggle);
        if (validationErrors.length > 0) {
          setError(validationErrors[0]);
          return;
        }
      }

      const response = await flowAPI.toggle(id);
      setFlows((current) =>
        current.map((flow) => (flow._id === id ? response.data.data : flow))
      );

      if (selectedFlow?._id === id) {
        setSelectedFlow(response.data.data);
      }
    } catch (err) {
      console.error("Error toggling flow:", err);
      setError(err.response?.data?.error || "Failed to toggle flow status");
    }
  };

  const addNode = () => {
    const nextNode = {
      id: `n${selectedFlow.nodes.length + 1}`,
      type: "message",
      content: "New message...",
      delay: 0,
      buttons: [],
    };

    updateFlow({ nodes: [...selectedFlow.nodes, nextNode] });
  };

  const updateNode = (nodeId, updates) => {
    const nodes = selectedFlow.nodes.map((node) =>
      node.id === nodeId ? { ...node, ...updates } : node
    );
    updateFlow({ nodes });
  };

  const deleteNode = (nodeId) => {
    const nodes = selectedFlow.nodes.filter((node) => node.id !== nodeId);
    updateFlow({ nodes });
  };

  const moveNode = (nodeId, direction) => {
    const currentIndex = selectedFlow.nodes.findIndex((node) => node.id === nodeId);
    if (currentIndex === -1) {
      return;
    }

    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= selectedFlow.nodes.length) {
      return;
    }

    const nodes = [...selectedFlow.nodes];
    const [node] = nodes.splice(currentIndex, 1);
    nodes.splice(nextIndex, 0, node);
    updateFlow({ nodes });
  };

  const addButton = (nodeId) => {
    const node = selectedFlow.nodes.find((item) => item.id === nodeId);
    const newButton = { text: "Button", action: "goto", target: "" };
    updateNode(nodeId, { buttons: [...node.buttons, newButton] });
  };

  const updateButton = (nodeId, buttonIndex, updates) => {
    const node = selectedFlow.nodes.find((item) => item.id === nodeId);
    const buttons = node.buttons.map((button, index) =>
      index === buttonIndex ? { ...button, ...updates } : button
    );
    updateNode(nodeId, { buttons });
  };

  const deleteButton = (nodeId, buttonIndex) => {
    const node = selectedFlow.nodes.find((item) => item.id === nodeId);
    const buttons = node.buttons.filter((_, index) => index !== buttonIndex);
    updateNode(nodeId, { buttons });
  };

  const simulateConversation = () => {
    if (!selectedFlow) return;

    let simulationText = `Flow Simulation: ${selectedFlow.name}\n\n`;
    simulationText += `Trigger: ${
      selectedFlow.trigger === "keyword"
        ? `Keyword "${selectedFlow.keyword}"`
        : selectedFlow.trigger
    }\n\n`;

    selectedFlow.nodes.forEach((node, index) => {
      simulationText += `Step ${index + 1}:\n`;
      simulationText += `Delay: ${node.delay}s\n`;
      simulationText += `Message: ${node.content}\n`;
      if (node.buttons.length > 0) {
        simulationText += `Buttons: ${node.buttons
          .map((button) => button.text)
          .join(", ")}\n`;
      }
      simulationText += "\n";
    });

    alert(simulationText);
  };

  const runTriggerTest = async () => {
    if (!selectedFlow) return;

    const message = testMessage.trim();
    if (!message) {
      alert("Enter a test message first.");
      return;
    }

    try {
      setTestingTrigger(true);
      setTestResult(null);

      const senderId = `ui-test-${Date.now()}`;
      const source = selectedFlow.trigger.startsWith("comment") ? "comment" : "dm";
      const response = await instagramAPI.testTrigger(message, senderId, source);
      setTestResult(response.data.data);

      await Promise.all([loadFlows(), loadContacts()]);
    } catch (err) {
      console.error("Error testing trigger:", err);
      setTestResult({
        error:
          err.response?.data?.error ||
          "Failed to test trigger. Make sure backend is running.",
      });
    } finally {
      setTestingTrigger(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-50">
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-gradient-to-br from-purple-600 to-pink-600 p-2 rounded-lg">
                <MessageSquare className="text-white" size={24} />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  DM Automator
                </h1>
                <p className="text-sm text-gray-500">
                  Instagram automation for small business
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={loadFlows}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  size={18}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>
              <div className="flex items-center gap-2 px-3 py-2 bg-green-100 text-green-700 rounded-lg text-sm">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                Backend Connected
              </div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="text-red-500 flex-shrink-0" size={20} />
            <div>
              <p className="text-red-800 font-medium">Error</p>
              <p className="text-red-600 text-sm">{error}</p>
            </div>
            <button
              onClick={() => setError(null)}
              className="ml-auto text-red-400 hover:text-red-600"
            >
              x
            </button>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab("flows")}
            className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${
              activeTab === "flows"
                ? "bg-white text-purple-600 shadow-md"
                : "text-gray-600 hover:bg-white/50"
            }`}
          >
            <Zap size={18} />
            Automation Flows ({flows.length})
          </button>
          <button
            onClick={() => setActiveTab("contacts")}
            className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${
              activeTab === "contacts"
                ? "bg-white text-purple-600 shadow-md"
                : "text-gray-600 hover:bg-white/50"
            }`}
          >
            <Users size={18} />
            Contacts ({contacts.length})
          </button>
          <button
            onClick={() => setActiveTab("instagram")}
            className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${
              activeTab === "instagram"
                ? "bg-white text-purple-600 shadow-md"
                : "text-gray-600 hover:bg-white/50"
            }`}
          >
            <Image size={18} />
            Instagram
          </button>
        </div>

        {activeTab === "flows" && (
          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-4 bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  Your Flows
                </h2>
                <button
                  onClick={createNewFlow}
                  disabled={saving}
                  className="flex items-center gap-1 px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm transition-colors disabled:opacity-50"
                >
                  <Plus size={16} />
                  New
                </button>
              </div>

              <div className="mb-4 rounded-lg border border-purple-100 bg-purple-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-purple-700">
                  Quick Templates
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {FLOW_TEMPLATES.map((template) => (
                    <button
                      key={template.id}
                      onClick={() => createFlowFromTemplate(template)}
                      disabled={saving}
                      className="flex items-center gap-1 rounded-full border border-purple-200 bg-white px-3 py-1.5 text-xs font-medium text-purple-700 hover:border-purple-300 disabled:opacity-50"
                    >
                      <CopyPlus size={14} />
                      {template.name}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <div className="text-center py-8 text-gray-400">
                  <RefreshCw className="animate-spin mx-auto mb-2" size={32} />
                  <p>Loading flows...</p>
                </div>
              ) : flows.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <Zap size={32} className="mx-auto mb-2" />
                  <p>No flows yet</p>
                  <p className="text-sm">Create your first automation flow!</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {flows.map((flow) => (
                    <div
                      key={flow._id}
                      onClick={() => setSelectedFlow(flow)}
                      className={`p-4 rounded-lg cursor-pointer transition-all ${
                        selectedFlow?._id === flow._id
                          ? "bg-purple-50 border-2 border-purple-300"
                          : "bg-gray-50 border-2 border-transparent hover:border-gray-200"
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-semibold text-gray-900">
                          {flow.name}
                        </h3>
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            deleteFlow(flow._id);
                          }}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-sm mb-2">
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            toggleFlowStatus(flow._id);
                          }}
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            flow.active
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          {flow.active ? "Active" : "Inactive"}
                        </button>
                        <span className="text-gray-500">
                          {flow.trigger === "keyword"
                            ? `${flow.matchType === "exact" ? "Exact" : "Contains"} DM: ${flow.keyword || "none"}`
                            : flow.trigger === "comment_keyword"
                            ? `${flow.matchType === "exact" ? "Exact" : "Contains"} comment: ${flow.keyword || "none"}`
                            : flow.trigger === "comment_any"
                            ? "Any comment"
                            : flow.trigger === "welcome"
                            ? "Welcome trigger"
                            : "Manual trigger"}
                        </span>
                      </div>
                      {flow.stats && (
                        <div className="text-xs text-gray-500">
                          Triggered: {flow.stats.triggered} | Completed:{" "}
                          {flow.stats.completed}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="col-span-8 bg-white rounded-xl shadow-sm p-6">
              {selectedFlow ? (
                <>
                  <div className="mb-6">
                    <input
                      type="text"
                      value={selectedFlow.name}
                      onChange={(event) => updateFlow({ name: event.target.value })}
                      className="text-2xl font-bold text-gray-900 border-0 border-b-2 border-transparent hover:border-gray-200 focus:border-purple-400 outline-none w-full mb-4"
                    />

                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Trigger Type
                        </label>
                        <select
                          value={selectedFlow.trigger}
                          onChange={(event) =>
                            updateFlow({ trigger: event.target.value })
                          }
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-400 outline-none"
                        >
                          {TRIGGER_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      {(selectedFlow.trigger === "keyword" ||
                        selectedFlow.trigger === "comment_keyword") && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Trigger Phrase
                          </label>
                          <input
                            type="text"
                            value={selectedFlow.keyword}
                            onChange={(event) =>
                              updateFlow({ keyword: event.target.value })
                            }
                            placeholder="e.g., hello, hi, start"
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-400 outline-none"
                          />
                        </div>
                      )}
                    </div>

                    {(selectedFlow.trigger === "keyword" ||
                      selectedFlow.trigger === "comment_keyword") && (
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Match Type
                          </label>
                          <select
                            value={selectedFlow.matchType || "contains"}
                            onChange={(event) =>
                              updateFlow({ matchType: event.target.value })
                            }
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-400 outline-none"
                          >
                            <option value="contains">Contains phrase</option>
                            <option value="exact">Exact word or exact phrase</option>
                          </select>
                        </div>
                        {selectedFlow.trigger === "comment_keyword" && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Public Comment Reply
                            </label>
                            <input
                              type="text"
                              value={selectedFlow.commentReply || ""}
                              onChange={(event) =>
                                updateFlow({ commentReply: event.target.value })
                              }
                              placeholder="Optional public reply on the comment"
                              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-400 outline-none"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {selectedFlow.trigger === "comment_any" && (
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Public Comment Reply
                        </label>
                        <input
                          type="text"
                          value={selectedFlow.commentReply || ""}
                          onChange={(event) =>
                            updateFlow({ commentReply: event.target.value })
                          }
                          placeholder="Optional reply to post publicly before DM flow"
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-400 outline-none"
                        />
                      </div>
                    )}

                    {getFlowValidationErrors(selectedFlow).length > 0 && (
                      <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
                        <p className="text-sm font-medium text-amber-800">
                          Fix these before activation
                        </p>
                        <div className="mt-2 space-y-1">
                          {getFlowValidationErrors(selectedFlow)
                            .slice(0, 3)
                            .map((item) => (
                              <p key={item} className="text-xs text-amber-700">
                                {item}
                              </p>
                            ))}
                        </div>
                      </div>
                    )}

                  <div className="flex items-center gap-4">
                      <button
                        onClick={() => toggleFlowStatus(selectedFlow._id)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-colors ${
                          selectedFlow.active
                            ? "bg-amber-100 text-amber-700 hover:bg-amber-200"
                            : "bg-green-600 text-white hover:bg-green-700"
                        }`}
                      >
                        {selectedFlow.active ? "Deactivate Flow" : "Activate Flow"}
                      </button>
                      <button
                        onClick={simulateConversation}
                        className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm transition-colors"
                      >
                        <Play size={16} />
                        Preview Flow
                      </button>
                      <button
                        onClick={runTriggerTest}
                        disabled={testingTrigger || saving}
                        className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm transition-colors disabled:opacity-50"
                      >
                        <MessageSquare size={16} />
                        {testingTrigger ? "Testing..." : "Test Trigger"}
                      </button>
                      {selectedFlow.stats && (
                        <div className="text-sm text-gray-600">
                          Stats: {selectedFlow.stats.triggered} triggered,{" "}
                          {selectedFlow.stats.completed} completed
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <h3 className="text-base font-semibold text-gray-900">
                        Trigger Test
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        Send a sample message through the backend and confirm
                        which flow matches.
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {selectedFlow.trigger.startsWith("comment")
                          ? "This test simulates an Instagram comment event."
                          : "This test simulates an Instagram DM event."}
                      </p>

                      <div className="flex gap-3 mt-3">
                        <input
                          type="text"
                          value={testMessage}
                          onChange={(event) => setTestMessage(event.target.value)}
                          placeholder={
                            selectedFlow.trigger.startsWith("comment")
                              ? "Type a sample comment like price please"
                              : "Type a keyword like hello"
                          }
                          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-400 outline-none"
                        />
                        <button
                          onClick={runTriggerTest}
                          disabled={testingTrigger || saving}
                          className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50"
                        >
                          {testingTrigger ? "Running..." : "Run Test"}
                        </button>
                      </div>

                      {testResult && (
                        <div className="mt-3 rounded-lg border border-purple-200 bg-white p-4 text-sm">
                          {testResult.error ? (
                            <p className="text-red-600">{testResult.error}</p>
                          ) : testResult.matchedFlow ? (
                            <>
                              <p className="font-medium text-gray-900">
                                Matched flow: {testResult.matchedFlow.name}
                              </p>
                              <p className="text-gray-600 mt-1">
                                Keyword: {testResult.matchedFlow.keyword || "-"}
                              </p>
                              <p className="text-gray-600">
                                Match type: {testResult.matchedFlow.matchType || "-"}
                              </p>
                              <p className="text-gray-600">
                                Messages sent:{" "}
                                {testResult.conversation?.messages?.filter(
                                  (entry) => entry.sender === "bot"
                                ).length || 0}
                              </p>
                            </>
                          ) : (
                            <p className="text-gray-600">
                              No active flow matched this test message.
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-gray-900">
                        Message Sequence
                      </h3>
                      <button
                        onClick={addNode}
                        className="flex items-center gap-1 px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm transition-colors"
                      >
                        <Plus size={16} />
                        Add Message
                      </button>
                    </div>

                    {selectedFlow.nodes.map((node, index) => (
                      <div key={node.id} className="relative">
                        {index > 0 && (
                          <div className="absolute -top-2 left-8 w-0.5 h-4 bg-purple-300"></div>
                        )}
                        <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-lg p-4 border-2 border-purple-200">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <div className="bg-purple-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">
                                {index + 1}
                              </div>
                              <span className="text-sm font-medium text-gray-600">
                                Delay: {node.delay}s
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => moveNode(node.id, -1)}
                                disabled={index === 0}
                                className="text-gray-500 hover:text-gray-700 disabled:opacity-30"
                              >
                                <ArrowUp size={16} />
                              </button>
                              <button
                                onClick={() => moveNode(node.id, 1)}
                                disabled={index === selectedFlow.nodes.length - 1}
                                className="text-gray-500 hover:text-gray-700 disabled:opacity-30"
                              >
                                <ArrowDown size={16} />
                              </button>
                              <button
                                onClick={() => deleteNode(node.id)}
                                className="text-red-500 hover:text-red-700"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>

                          <textarea
                            value={node.content}
                            onChange={(event) =>
                              updateNode(node.id, { content: event.target.value })
                            }
                            placeholder="Type your message..."
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-400 outline-none mb-3 min-h-24 resize-none"
                          />

                          <div className="flex items-center gap-2 mb-3">
                            <label className="text-sm text-gray-600">
                              Delay (seconds):
                            </label>
                            <input
                              type="number"
                              value={node.delay}
                              onChange={(event) =>
                                updateNode(node.id, {
                                  delay: parseInt(event.target.value, 10) || 0,
                                })
                              }
                              className="w-20 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-purple-400 outline-none text-sm"
                              min="0"
                            />
                          </div>

                          {node.buttons.length > 0 && (
                            <div className="space-y-2 mb-3">
                              <label className="text-sm font-medium text-gray-700">
                                Quick Reply Buttons:
                              </label>
                              {node.buttons.map((button, buttonIndex) => (
                                <div
                                  key={`${node.id}-${buttonIndex}`}
                                  className="flex items-center gap-2 bg-white p-2 rounded"
                                >
                                  <input
                                    type="text"
                                    value={button.text}
                                    onChange={(event) =>
                                      updateButton(node.id, buttonIndex, {
                                        text: event.target.value,
                                      })
                                    }
                                    placeholder="Button text"
                                    className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-purple-400 outline-none"
                                  />
                                  <select
                                    value={button.target}
                                    onChange={(event) =>
                                      updateButton(node.id, buttonIndex, {
                                        target: event.target.value,
                                      })
                                    }
                                    className="px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-purple-400 outline-none"
                                  >
                                    <option value="">Select target</option>
                                    {selectedFlow.nodes.map((targetNode, targetIndex) => (
                                      <option key={targetNode.id} value={targetNode.id}>
                                        Go to message {targetIndex + 1}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    onClick={() =>
                                      deleteButton(node.id, buttonIndex)
                                    }
                                    className="text-red-500 hover:text-red-700"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          <button
                            onClick={() => addButton(node.id)}
                            className="text-sm text-purple-600 hover:text-purple-700 font-medium"
                          >
                            + Add Button
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-96 text-gray-400">
                  <Zap size={64} className="mb-4" />
                  <p className="text-lg">
                    Select a flow to edit or create a new one
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "contacts" && (
          <ContactsPanel
            contacts={contacts}
            loadContacts={loadContacts}
            loading={loading}
            setError={setError}
          />
        )}

        {activeTab === "instagram" && <InstagramPanel setError={setError} />}
      </div>
    </div>
  );
};

export default App;
