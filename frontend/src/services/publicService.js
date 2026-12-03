import api from "./api";

export const publicService = {
  async getServices() {
    const { data } = await api.get("/services");
    return data.services || [];
  },
  async getLiveQueues() {
    const { data } = await api.get("/queues/live");
    return data;
  },
  async getQueueLive(queueId) {
    const { data } = await api.get(`/queues/${queueId}/live`);
    return data;
  },
};
