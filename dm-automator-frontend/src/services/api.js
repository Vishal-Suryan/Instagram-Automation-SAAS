import axios from "axios";

const API_BASE_URL = "http://localhost:5000/api";

// Default user ID (in production, this would come from authentication)
const USER_ID = "default-user";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Flow APIs
export const flowAPI = {
  getAll: () => api.get(`/flows?userId=${USER_ID}`),
  getOne: (id) => api.get(`/flows/${id}`),
  create: (data) => api.post("/flows", { ...data, userId: USER_ID }),
  update: (id, data) => api.put(`/flows/${id}`, data),
  delete: (id) => api.delete(`/flows/${id}`),
  toggle: (id) => api.patch(`/flows/${id}/toggle`),
};

// Contact APIs
export const contactAPI = {
  getAll: () => api.get(`/contacts?userId=${USER_ID}`),
  getOne: (id) => api.get(`/contacts/${id}`),
  getConversations: (id) => api.get(`/contacts/${id}/conversations`),
  update: (id, data) => api.put(`/contacts/${id}`, data),
  delete: (id) => api.delete(`/contacts/${id}`),
  addTags: (id, tags) => api.post(`/contacts/${id}/tags`, { tags }),
};

// Instagram APIs
export const instagramAPI = {
  getAccount: () => api.get("/instagram/account"),
  getPosts: (limit = 12) => api.get(`/instagram/posts?limit=${limit}`),
  downloadPost: (mediaId) => api.post(`/instagram/posts/${mediaId}/download`),
  summarizeComments: (mediaId, options = {}) =>
    api.post(`/instagram/posts/${mediaId}/comments-summary`, {
      limit: options.limit || 50,
      useAI: Boolean(options.useAI),
      prompt: options.prompt || "",
    }),
  sendTest: (recipientId, message) =>
    api.post("/instagram/send-test", {
      recipientId,
      message,
    }),
  testTrigger: (message, senderId, source = "dm") =>
    api.post("/instagram/test-trigger", {
      message,
      senderId,
      source,
      userId: USER_ID,
    }),
  getRelationships: () => api.get(`/instagram/relationships?userId=${USER_ID}`),
  saveRelationship: (type, entries) =>
    api.post("/instagram/relationships", {
      type,
      entries,
      userId: USER_ID,
    }),
};

export default api;
