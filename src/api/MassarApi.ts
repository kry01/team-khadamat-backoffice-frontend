// src/api/MassarApi.ts
import apiClient from './api';

const BASE = '/subvention-pc/massar';

export interface InfoMassar {
    codeMassar: string;
    annee: string;
    trouve: boolean;
    niveau?: string;
    niveauCertain?: boolean;
    codeNiveauBrut?: string;
    nom?: string;
    prenom?: string;
    moyenne?: string;
    etablissement?: string;
    erreur?: string;
}

export const MassarApi = {
    sante: () => apiClient.get<{ tokenObtenu: boolean }>(`${BASE}/sante`),

    verifier: (code: string, annee?: string) =>
        apiClient.get<InfoMassar>(`${BASE}/${encodeURIComponent(code)}`, { params: { annee } }),

    verifierLot: (codes: string[], annee?: string) =>
        apiClient.post<InfoMassar[]>(`${BASE}/verifier`, { codes, annee }),

    niveauxInconnus: () => apiClient.get<Record<string, number>>(`${BASE}/niveaux-inconnus`),
};

export default MassarApi;