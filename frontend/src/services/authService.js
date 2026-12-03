import api from "./api";

export const authService = {
  async register(payload) {
    const { data } = await api.post("/auth/register", payload);
    return data;
  },
  async loginCustomer(payload) {
    const { data } = await api.post("/auth/login", payload);
    return data;
  },
  async loginAdmin(payload) {
    const { data } = await api.post("/auth/admin/login", payload);
    return data;
  },
  async getProfile() {
    const { data } = await api.get("/auth/me");
    return data;
  },
  async updateProfile(payload) {
    const { data } = await api.put("/auth/profile", payload);
    return data;
  },
  async logout() {
    const { data } = await api.post("/auth/logout");
    return data;
  },
};
