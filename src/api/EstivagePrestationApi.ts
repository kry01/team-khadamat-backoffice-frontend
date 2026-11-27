import apiClient from "./api";

export const EstivagePrestationApi = {
    getAllEstivagePrestations: () => apiClient.get("/estivage-prestations"), // admin ou test
    getEstivagePrestationById: (id:  number) => apiClient.get(`/estivage-prestations/${id}`),
    getEstivagePrestationByTemplate: (id: string | number) => apiClient.get(`/estivage-prestations/template/${id}`),
    createEstivagePrestation: (data: any) => apiClient.post("/estivage-prestations", data),
    updateEstivagePrestation: (id: string | number, data: any) =>
        apiClient.put(`/estivage-prestations/${id}`, data),
    deleteEstivagePrestation: (id: string | number) => apiClient.delete(`/estivage-prestations/${id}`),
};

export default EstivagePrestationApi;
