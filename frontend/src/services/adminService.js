import api from "./api";

export const adminService = {
  async getDashboard() {
    const { data } = await api.get("/admin/dashboard");
    return data;
  },
  async getAnalytics(days = 7) {
    const { data } = await api.get("/admin/analytics", { params: { days } });
    return data;
  },
  async getServices() {
    const { data } = await api.get("/admin/services");
    return data.services || [];
  },
  async createService(payload) {
    const { data } = await api.post("/admin/services", payload);
    return data;
  },
  async updateService(serviceId, payload) {
    const { data } = await api.put(`/admin/services/${serviceId}`, payload);
    return data;
  },
  async deactivateService(serviceId, hard = false) {
    const { data } = await api.delete(`/admin/services/${serviceId}`, {
      params: hard ? { hard: "true" } : undefined,
    });
    return data;
  },
  async getQueues() {
    const { data } = await api.get("/admin/queues");
    return data;
  },
  async updateQueueStatus(queueId, status) {
    const { data } = await api.patch(`/admin/queues/${queueId}/status`, {
      status,
    });
    return data;
  },
  async callNextCustomer(queueId) {
    const { data } = await api.post(`/admin/queues/${queueId}/call-next`);
    return data;
  },
  async markServing(tokenId) {
    const { data } = await api.post(`/admin/tokens/${tokenId}/serve`);
    return data;
  },
  async markCompleted(tokenId) {
    const { data } = await api.post(`/admin/tokens/${tokenId}/complete`);
    return data;
  },
  async skipToken(tokenId) {
    const { data } = await api.post(`/admin/tokens/${tokenId}/skip`);
    return data;
  },
  async cancelToken(tokenId) {
    const { data } = await api.post(`/admin/tokens/${tokenId}/cancel`);
    return data;
  },
  async getCustomers(query = "") {
    const { data } = await api.get("/admin/customers", {
      params: query ? { q: query } : undefined,
    });
    return data.customers || [];
  },
  async getCustomerDetail(userId) {
    const { data } = await api.get(`/admin/customers/${userId}`);
    return data;
  },
  async updateCustomerStatus(userId, isActive) {
    const { data } = await api.patch(`/admin/customers/${userId}/status`, {
      is_active: isActive,
    });
    return data;
  },
  async getLogs() {
    const { data } = await api.get("/admin/logs");
    return data.logs || [];
  },
};
