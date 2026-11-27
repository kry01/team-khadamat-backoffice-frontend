import apiClient from "./api";

export const SnapshotAdherentApi = {
    getAllAdherents: () => apiClient.get("/adherents"), // admin ou test
    getAdherentById: (id: string | number) => apiClient.get(`/adherents/${id}`),
    createAdherent: (data: any) => apiClient.post("/adherents", data),
    updateAdherent: (id: string | number, data: any) =>
        apiClient.put(`/adherents/${id}`, data),
    deleteAdherent: (id: string | number) => apiClient.delete(`/adherents/${id}`),
    getSnapshotAdherentByNumPpr: (ppr: any) =>
        apiClient.get(`/snapshot-adherent-estivages/matricule/${ppr}`),
};

export default SnapshotAdherentApi;