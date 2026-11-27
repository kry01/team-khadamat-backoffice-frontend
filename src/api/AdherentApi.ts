import apiClient from "./api";

export const AdherentApi = {
    getAllAdherents: () => apiClient.get("/adherents"), // admin ou test
    getAdherentById: (id: string | number) => apiClient.get(`/adherents/${id}`),
    createAdherent: (data: any) => apiClient.post("/adherents", data),
    updateAdherent: (id: string | number, data: any) =>
        apiClient.put(`/adherents/${id}`, data),
    deleteAdherent: (id: string | number) => apiClient.delete(`/adherents/${id}`),
    getAdherentsByNumPpr: (ppr: any) =>
        apiClient.get(`/adherents/ppr/${ppr}`),
};

export default AdherentApi;
