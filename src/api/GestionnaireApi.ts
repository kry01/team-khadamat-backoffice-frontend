// api/GestionnaireApi.ts
import apiClient from "./api";

export type Profil = 'ADMIN' | 'DPS' | 'DAF' | 'CONSULTATION';

export interface Gestionnaire {
    id?: number;
    matricule: string;
    nom: string;
    prenom: string;
    username: string;
    profil: Profil;
    email?: string;
    actif?: boolean;
    derniereConnexion?: string;
    dateCreation?: string;
    dateModification?: string;
}

export interface AuthRequest {
    username: string;
    password: string;
}

export interface AuthResponse {
    id: number;
    username: string;
    nom: string;
    prenom: string;
    matricule: string;
    profil: Profil;
    token: string;                 // JWT renvoyé par le backend
}

export interface ChangePasswordRequest {
    ancienPassword: string;
    nouveauPassword: string;
}

export interface PermissionsResponse {
    peutRejeterOuSelectionner: boolean;
    peutGenererOV: boolean;
    peutConsulter: boolean;
    peutExporter: boolean;
    estAdmin: boolean;
}

export interface CreateGestionnaireRequest {
    matricule: string;
    nom: string;
    prenom: string;
    username: string;
    password: string;
    profil: Profil;
    email?: string;
}

export const GestionnaireApi = {
    // Authentification
    login: (username: string, password: string) =>
        apiClient.post<AuthResponse>("/gestionnaires/login", { username, password }),

    // CRUD Gestionnaires (ADMIN)
    getAllGestionnaires: () =>
        apiClient.get<Gestionnaire[]>("/gestionnaires"),

    getGestionnaireById: (id: number) =>
        apiClient.get<Gestionnaire>(`/gestionnaires/${id}`),

    createGestionnaire: (data: CreateGestionnaireRequest) =>
        apiClient.post<Gestionnaire>("/gestionnaires", data),

    updateGestionnaire: (id: number, data: Partial<Gestionnaire>) =>
        apiClient.put<Gestionnaire>(`/gestionnaires/${id}`, data),

    deleteGestionnaire: (id: number) =>
        apiClient.delete(`/gestionnaires/${id}`),

    // Mots de passe
    // Sur soi-même : l'identité vient du jeton, plus d'id
    changePassword: (ancienPassword: string, nouveauPassword: string) =>
        apiClient.post("/gestionnaires/me/change-password", {
            ancienPassword,
            nouveauPassword,
        } as ChangePasswordRequest),

    // ADMIN : mot de passe dans le corps, plus dans l'URL
    resetPassword: (id: number, nouveauPassword: string) =>
        apiClient.post<Gestionnaire>(`/gestionnaires/${id}/reset-password`, { nouveauPassword }),

    // Activation / Désactivation (ADMIN)
    activerCompte: (id: number) =>
        apiClient.put<Gestionnaire>(`/gestionnaires/${id}/activer`),

    desactiverCompte: (id: number) =>
        apiClient.put<Gestionnaire>(`/gestionnaires/${id}/desactiver`),

    // Permissions de l'utilisateur connecté
    getPermissions: () =>
        apiClient.get<PermissionsResponse>("/gestionnaires/me/permissions"),

    // Profil de l'utilisateur connecté
    getMe: () =>
        apiClient.get<Gestionnaire>("/gestionnaires/me"),

    updateMe: (data: { nom: string; prenom: string; email?: string }) =>
        apiClient.put<Gestionnaire>("/gestionnaires/me", data),

    // ⚠️ Endpoints ci-dessous : absents du contrôleur actuel (404 tant
    // qu'ils ne sont pas ajoutés côté backend avec @PreAuthorize("hasRole('ADMIN')"))
    getGestionnaireByUsername: (username: string) =>
        apiClient.get<Gestionnaire>(`/gestionnaires/username/${encodeURIComponent(username)}`),

    rechercherGestionnaires: (search: string) =>
        apiClient.get<Gestionnaire[]>(`/gestionnaires/recherche`, { params: { q: search } }),

    getGestionnairesByProfil: (profil: Profil) =>
        apiClient.get<Gestionnaire[]>(`/gestionnaires/profil/${profil}`),

    checkUsernameExists: (username: string) =>
        apiClient.get<boolean>(`/gestionnaires/check-username/${encodeURIComponent(username)}`),

    checkMatriculeExists: (matricule: string) =>
        apiClient.get<boolean>(`/gestionnaires/check-matricule/${encodeURIComponent(matricule)}`),
};

export default GestionnaireApi;