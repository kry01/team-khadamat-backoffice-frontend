import apiClient from "./api";

export const PhaseApi = {
  getAllphases: () => apiClient.get("/phases"),
  getphaseById: (id: string | number) => apiClient.get(`/phases/${id}`),
  createphase: (data: any) => apiClient.post("/phases", data),
  updatephase: (id: string | number, data: any) => apiClient.put(`/phases/${id}`, data),
  deletephase: (id: string | number) => apiClient.delete(`/phases/${id}`),
  initialiserPhasesDossier: (id: number) => apiClient.post(`/phases/dossier/${id}/initialiser`),
  getPhaseActive: (prestationId: number) => apiClient.get(`/phases/active?prestationId=${prestationId}`),
  getPhaseByCode: (code: string, prestationId: number) => apiClient.get(`/phases/code/${code}?prestationId=${prestationId}`),
  activerPhaseSuivante: (prestationId: number) => apiClient.post(`/phases/${prestationId}/suivante`),
};
export default PhaseApi;
