import apiClient from "./api";

export const DossierApi = {
  getAllDossiers: () => apiClient.get("/dossiers"), // admin ou test
  getDossierById: (id: string | number) => apiClient.get(`/dossiers/${id}`),
  createDossier: (data: any) => apiClient.post("/dossiers", data),
  updateDossier: (id: string | number, data: any) =>
    apiClient.put(`/dossiers/${id}`, data),
  deleteDossier: (id: string | number) => apiClient.delete(`/dossiers/${id}`),
  // getDossiersByStatus: (status: string) => apiClient.get(`/statut/${status}`),

  // Pour l'adhérent connecté ()
  getDossiersByAdherentId: (id: string | number) =>
    apiClient.get(`/dossiers/adherent/${id}`),
  getDossiersByPretId: (id: string | number) => apiClient.get(`/dossiers/pret/${id}`),
  getEcheancesByDossierId: (id: string | number) =>
    apiClient.get(`/dossiers/${id}/echeances`),
  cancelDossier: (id: string | number) => apiClient.put(`/dossiers/${id}/annuler`),
  getDossiersByCodeTemplate: (code_template: string) =>
    apiClient.get(`/dossiers/code/${code_template}`),
};

export default DossierApi;
