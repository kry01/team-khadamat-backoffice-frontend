import apiClient from "./api";

export const DossierEstivageEteApi = {
    getAllDossierEstivageEtes: () => apiClient.get("/dossiers-estivage-ete"),
    getDossierEstivageEteById: (id: string | number) => apiClient.get(`/dossiers-estivage-ete/${id}`),
    createDossierEstivageEte: (data: any) => apiClient.post("/dossiers-estivage-ete", data),
    updateDossierEstivageEte: (id: string | number, data: any) =>
        apiClient.put(`/dossiers-estivage-ete/${id}`, data),
    deleteDossierEstivageEte: (id: string | number) => apiClient.delete(`/dossiers-estivage-ete/${id}`),
    getByAdherentId: (matricule: string | number) => apiClient.get(`/dossiers-estivage-ete/adherent/${matricule}`),
    getStatsByAdherent: (adherentId: number) => {
        return apiClient.get(`/dossiers-estivage-ete/adherent/${adherentId}/stats`);
    },
    rejeterDossier: (id: number, motif: string) => {
        return apiClient.put(`/dossiers-estivage-ete/${id}/rejeter`, motif);
    },
    getAllPhasesDossier: () => apiClient.get("/phase-dossiers-estivage-ete"),

    rejeterDossierByAdherent: (id: number, motif: string) => {
        return apiClient.put(`/dossiers-estivage-ete/${id}/rejet-adherent`, motif);
    },
    viserDossier: (id: number) => {
        return apiClient.put(`/dossiers-estivage-ete/${id}/viser`);
    },
    rejeterDossierAvecbenefice: (id: number, formData: FormData) => {
        return apiClient.put(`/dossiers-estivage-ete/${id}/rejet-avec-benefice`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
    rejeterDossierSansBenefice: (id: number, formData: FormData) => {
        return apiClient.put(`/dossiers-estivage-ete/${id}/rejet-sans-benefice`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
    getJustificatifRejet: (id: number) => {
        return apiClient.get(`/dossiers-estivage-ete/${id}/justificatif-rejet`, {
            responseType: 'blob'
        });
    },
    uploadJustifPaiement: (id: number, fichier: File) => {
        const formData = new FormData();
        formData.append('file', fichier);
        return apiClient.post(`/dossiers-estivage-ete/${id}/justif-paiement`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
    getJustifPaiement: (id: number) => {
        return apiClient.get(`/dossiers-estivage-ete/${id}/justif-paiement`, {
            responseType: 'blob'
        });
    },
    extournerVirement: async (id: number, motif: string, justificatif: File) => {
        const formData = new FormData();
        formData.append('motif', motif);
        formData.append('justificatif', justificatif);
        return apiClient.post(`/dossiers-estivage-ete/${id}/extourner-virement`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
     getJustifExtourne: (id: number) => {
        return apiClient.get(`/dossiers-estivage-ete/${id}/justif-extourne`, {
            responseType: 'blob'
        });
    },
    
    soumettreScanDocuments: (dossierId: number | string, formData: FormData) => {
        return apiClient.post(`/dossiers-estivage-ete/${dossierId}/scan-documents`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
    },
    headers: { 'Content-Type': 'multipart/form-data' },

    getFacturesScan: (dossierId: number | string) => {
        return apiClient.get(`/dossiers-estivage-ete/${dossierId}/factures-scan-list`);
    },
    telechargerScanDocument: (dossierId: number) => {
        return apiClient.get(`/dossiers-estivage-ete/${dossierId}/scan-document`, {
            responseType: 'blob'
        });
    },
    rejeterPourRescan: (dossierId: number, motif: string) => {
        return apiClient.post(`/dossiers-estivage-ete/${dossierId}/rejeter-pour-rescan`, motif);
    },

    validerFacturationDossier: (dossierId: number) => {
        return apiClient.post(`/dossiers-estivage-ete/${dossierId}/valider-facturation`);
    },
    modifierFacturesScan: (dossierId: number, factures: any[]) =>
        apiClient.post(`/dossiers-estivage-ete/${dossierId}/modifier-factures-scan`, factures),
    rejeterDossierDefinitif: (id: number, motif: string) => {
        return apiClient.post(`/dossiers-estivage-ete/${id}/rejet-definitif`, motif);
    }
}



export default DossierEstivageEteApi;
