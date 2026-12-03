import api from "./api";

export const customerService = {
  async getDashboard() {
    const { data } = await api.get("/customer/dashboard");
    return data;
  },
  async getServices() {
    const { data } = await api.get("/customer/services");
    return data.services || [];
  },
  async joinQueue(payload) {
    const { data } = await api.post("/customer/queues/join", payload);
    return data;
  },
  async getTokens(params = {}) {
    const { data } = await api.get("/customer/tokens", { params });
    return data.tokens || [];
  },
  async getTokenDetail(tokenId) {
    const { data } = await api.get(`/customer/tokens/${tokenId}`);
    return data.token;
  },
  async cancelToken(tokenId) {
    const { data } = await api.post(`/customer/tokens/${tokenId}/cancel`);
    return data;
  },
  async getLiveQueue(queueId) {
    const { data } = await api.get(`/customer/queues/${queueId}/live`);
    return data;
  },
};
