import apiClient from "./api";

const BASE = "/subvention-pc";

export interface ActionRequest {
    ids: number[];
    motif?: string;
    utilisateur?: string;
    refOv?: string;
}

/** Résultat d'une vérification Massar, un par code. */
export interface InfoMassar {
    codeMassar: string;
    annee: string;
    trouve: boolean;
    /** '2BAC', '1BAC', 'TRONC_COMMUN', 'AUTRE', 'INCONNU'. */
    niveau?: string;
    /** false = niveau déduit d'un libellé non répertorié, à contrôler. */
    niveauCertain?: boolean;
    codeNiveauBrut?: string;
    nom?: string;
    prenom?: string;
    moyenne?: string;
    etablissement?: string;
    erreur?: string;
}

/** Renvoi des pièces par l'adhérent après un « Rejeté pour nouveau scan ». */
export async function rescanner(
    id: number,
    fichiers: { facture?: File; attestationScolarite?: File }
) {
    const form = new FormData();
    if (fichiers.facture) form.append("facture", fichiers.facture);
    if (fichiers.attestationScolarite) form.append("attestationScolarite", fichiers.attestationScolarite);
    // À vérifier : ce chemin doit correspondre à ton contrôleur Spring Boot (multipart/form-data)
    return apiClient.post(`${BASE}/demandes/${id}/rescanner`, form);
}

export const SubventionPcApi = {
    /* --- Consultation --- */
    rechercher: (params: {
        annee?: number;
        statut?: string;
        matricule?: number;
        recherche?: string;
    }) => apiClient.get(`${BASE}/demandes`, { params }),

    getDemandeById: (id: number) => apiClient.get(`${BASE}/demandes/${id}`),

    /** Côté adhérent : détail de sa demande (renvoie directement les données) */
    getDetailDemande: (id: string | number) =>
        apiClient.get(`${BASE}/demandes/${id}`).then((r) => r.data),

    getHistorique: (id: number) => apiClient.get(`${BASE}/demandes/${id}/historique`),

    getStatistiques: (annee?: number) =>
        apiClient.get(`${BASE}/statistiques`, { params: { annee } }),

    /** type : "facture" ou "attestation". Renvoie la réponse axios (inchangé). */
    telechargerDocument: (id: number, type: 'facture' | 'attestation') =>
        apiClient.get(`${BASE}/demandes/${id}/document/${type}`, { responseType: 'blob' }),

    /** Même appel, mais renvoie directement le Blob (utilisé par la page de détail adhérent). */
    telechargerDocumentBlob: (id: number, type: 'facture' | 'attestation') =>
        apiClient
            .get(`${BASE}/demandes/${id}/document/${type}`, { responseType: 'blob' })
            .then((r) => r.data as Blob),

    /* --- Actions individuelles --- */
    accepter: (id: number) =>
        apiClient.put(`${BASE}/demandes/${id}/accepter`, null),

    valider: (id: number) =>
        apiClient.put(`${BASE}/demandes/${id}/valider`, null),

    rejeter: (id: number, motif: string) =>
        apiClient.put(`${BASE}/demandes/${id}/rejeter`, motif, {
            headers: { 'Content-Type': 'text/plain' },
        }),

    rejeterPourRescan: (id: number, motif: string) =>
        apiClient.put(`${BASE}/demandes/${id}/rejeter-pour-rescan`, motif, {
            headers: { 'Content-Type': 'text/plain' },
        }),

    envoyerDaf: (id: number) =>
        apiClient.put(`${BASE}/demandes/${id}/envoyer-daf`, null),

    retourDaf: (id: number, motif: string) =>
        apiClient.put(`${BASE}/demandes/${id}/retour-daf`, motif, {
            headers: { 'Content-Type': 'text/plain' },
        }),

    viser: (id: number) =>
        apiClient.put(`${BASE}/demandes/${id}/viser`, null),

    /* --- Actions groupées --- */
    accepterGroupe: (data: ActionRequest) =>
        apiClient.post(`${BASE}/demandes/actions/accepter`, data),

    validerGroupe: (data: ActionRequest) =>
        apiClient.post(`${BASE}/demandes/actions/valider`, data),

    rejeterGroupe: (data: ActionRequest) =>
        apiClient.post(`${BASE}/demandes/actions/rejeter`, data),

    rejeterPourRescanGroupe: (data: ActionRequest) =>
        apiClient.post(`${BASE}/demandes/actions/rejeter-pour-rescan`, data),

    envoyerDafGroupe: (data: ActionRequest) =>
        apiClient.post(`${BASE}/demandes/actions/envoyer-daf`, data),

    retourDafGroupe: (data: ActionRequest) =>
        apiClient.post(`${BASE}/demandes/actions/retour-daf`, data),

    viserGroupe: (data: ActionRequest) =>
        apiClient.post(`${BASE}/demandes/actions/viser`, data),

    genererOv: (data: ActionRequest) =>
        apiClient.post(`${BASE}/demandes/actions/generer-ov`, data),

    /* --- Niveau scolaire (circulaire CIR /26) --- */

    /**
     * Confirmation manuelle du niveau d'après l'attestation de scolarité.
     * niveau : '2BAC', '1BAC', 'TRONC_COMMUN' ou 'AUTRE'.
     */
    definirNiveauManuel: (data: { ids: number[]; niveau: string }) =>
        apiClient.post(`${BASE}/massar/niveau-manuel`, data),

    /** Vérification du niveau auprès du service Massar, pour un lot de codes. */
    verifierMassarLot: (codes: string[], annee?: string) =>
        apiClient.post<InfoMassar[]>(`${BASE}/massar/verifier`, { codes, annee }),

    /** Vérification d'un code Massar isolé. */
    verifierMassar: (code: string, annee?: string) =>
        apiClient.get<InfoMassar>(`${BASE}/massar/${encodeURIComponent(code)}`,
            { params: { annee } }),

    /** Test de connexion au gateway Massar. */
    santeMassar: () =>
        apiClient.get<{ tokenObtenu: boolean }>(`${BASE}/massar/sante`),

    /* --- Fiche incident / justificatif de paiement --- */

    /** Dépôt de la fiche incident (PDF, JPG ou PNG, 5 Mo max). */
    uploadJustifPaiement: (id: number, fichier: File) => {
        const form = new FormData();
        form.append('file', fichier);
        return apiClient.post(`${BASE}/demandes/${id}/justif-paiement`, form, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },

    /** Consultation de la fiche incident (renvoie le fichier en Blob). */
    getJustifPaiement: (id: number) =>
        apiClient.get(`${BASE}/demandes/${id}/justif-paiement`, { responseType: 'blob' }),
};

export default SubventionPcApi;