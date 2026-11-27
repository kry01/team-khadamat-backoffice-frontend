import apiClient from "./api";

export const PretApi = {
  getAllPrets: () => apiClient.get("/prets"),
  getPretById: (id: string | number) => apiClient.get(`/prets/${id}`),
  createPret: (data: any) => apiClient.post("/prets", data),
  updatePret: (id: string | number, data: any) => apiClient.put(`/prets/${id}`, data),
  deletePret: (id: string | number) => apiClient.delete(`/prets/${id}`),
  getPretsByTemplateId: (id: string | number) => apiClient.get(`/prets/template/${id}`),
};

export default PretApi;
