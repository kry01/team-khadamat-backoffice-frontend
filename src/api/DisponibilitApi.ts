import apiClient from "./api";

export const DisponibiliteApi = {
  getAllDisponibilites: () => apiClient.get("/disponibilite-appartements"),
  getDisponibiliteById: (id: string | number) => apiClient.get(`/disponibilite-appartements/${id}`),
  createDisponibilite: (data: any) => apiClient.post("/disponibilite-appartements", data),
  updateDisponibilite: (id: string | number, data: any) => apiClient.put(`/disponibilite-appartements/${id}`, data),
  deleteDisponibilite: (id: string | number) => apiClient.delete(`/disponibilite-appartements/${id}`),
  getDisponibiliteByCentre: (centreId: string | number) => apiClient.get(`/disponibilite-appartements/centre/${centreId}`),

};

export default DisponibiliteApi;
