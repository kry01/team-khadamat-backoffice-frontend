import apiClient from "./api";

export const TemplateApi = {
    getAllTemplates: () => apiClient.get('/templates'),
    getTemplateById: (id: number) => apiClient.get(`/templates/${id}`),
    createTemplate: (data: any) => apiClient.post('/templates', data),
    updateTemplate: (id: number, data: any) => apiClient.put(`/templates/${id}`, data),
    deleteTemplate: (id: number) => apiClient.delete(`/templates/${id}`),
    getTemplateImageUrl: (id: number) => apiClient.get(`templates/${id}/image/url`),
};
export default TemplateApi;