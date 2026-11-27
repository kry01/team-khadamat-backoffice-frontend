import apiClient from "./api";

export const FactureApi = {
  getAllFactures: () => apiClient.get("/factures"),
  getFactureById: (id: string | number) => apiClient.get(`/factures/${id}`),
  createFacture: (data: any) => apiClient.post("/factures", data),
  updateFacture: (id: string | number, data: any) => apiClient.put(`/factures/${id}`, data),
  deleteFacture: (id: string | number) => apiClient.delete(`/factures/${id}`),
  getDisponibles: () => apiClient.get(`/factures/disponibles`),
};

export default FactureApi;
