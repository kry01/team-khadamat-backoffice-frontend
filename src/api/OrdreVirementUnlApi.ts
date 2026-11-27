import apiClient from "./api";

export const OrdreVirementUnlApi = {
    getAllOrdreVirementUnls: () => apiClient.get("/ov-unls"),
    getOrdreVirementUnlById: (id: string | number) => apiClient.get(`/ov-unls/${id}`),
    updateDateVirementOrdreVirementUnl: (id: string | number, data: { dateVirement: Date }) =>
        apiClient.post(`/ov-unls/${id}/date-virement`, data),
};

export default OrdreVirementUnlApi;