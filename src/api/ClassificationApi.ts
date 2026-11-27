import apiClient from "./api";

export const ClassificationApi = {
    getAllClassifications: (annee: number) => apiClient.get(`/classification/statistiques/${annee}`), 
    postClassifcation(annee  : number) {
        return apiClient.post(`/classification/lancer/${annee}?appliquer=true`, { annee });
    }
};

export default ClassificationApi;