import apiClient from "./api";

export const CentreEstivageApi = {
    getAllCentreEstivages: () => apiClient.get("/centre-estivages"), // admin ou test
    getCentreEstivageById: (id: string | number) => apiClient.get(`/centre-estivages/${id}`),
    createCentreEstivage: (data: any) => apiClient.post("/centre-estivages", data),
    updateCentreEstivage: (id: string | number, data: any) =>
        apiClient.put(`/centre-estivages/${id}`, data),
    deleteCentreEstivage: (id: string | number) => apiClient.delete(`/centre-estivages/${id}`),
    getDisponibles: () => apiClient.get(`/centre-estivages/disponibles`),
    getByRegion: (region:string) => apiClient.get(`/centre-estivages/region/${region}`),
    getByVille: (ville:string) => apiClient.get(`/centre-estivages/ville/${ville}`),
    
};

export default CentreEstivageApi;
