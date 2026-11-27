import apiClient from "./api";

export const AppartementApi = {
    getAllAppartements: () => apiClient.get("/appartements"), // admin ou test
    getAppartementById: (id: number) => apiClient.get(`/appartements/${id}`),
    createAppartement: (data: any) => apiClient.post("/appartements", data),
    updateAppartement: (id:  number, data: any) =>
        apiClient.put(`/appartements/${id}`, data),
    deleteAppartement: (id: number) => apiClient.delete(`/appartements/${id}`),
    getByCentreEstivage:(id:  number) => apiClient.get(`/appartements/centre/${id}`),
    
};

export default AppartementApi;
