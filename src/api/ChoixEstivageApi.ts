import type { NouveauChoixData } from "../model/NouveauChoixData";
import apiClient from "./api";

// Définir les interfaces
export interface ChoixEstivageData {
  dossier: {
    id: number;
  };
  centre?: {
    id?: number;
  };
  facture?: {
    id?: number;
  };
  numeroPriorite: number;
  version?: number;
}

export interface ChoixEstivageResponse {
  id: number;
  dossier: {
    id: number;
    code: string;
  };
  centre?: {
    id: number;
    nom: string;
  };
  facture?: {
    id: number;
    code: string;
  };
  priorite: number;
  createdAt: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  count?: number;
  dossierId?: number;
}

export const ChoixEstivageApi = {
  getAllChoixEstivages: () => apiClient.get<ChoixEstivageResponse[]>("/choix-estivage-ete"),
  
  getChoixEstivageById: (id: string | number) => 
    apiClient.get<ChoixEstivageResponse>(`/choix-estivage-ete/${id}`),
  
  // CORRECTION : Envoyer directement la liste, pas un objet wrapper
  createChoixEstivages: (choixList: ChoixEstivageData[]) => 
    apiClient.post<ApiResponse>("/choix-estivage-ete/list", choixList),
  
  createChoixEstivage: (data: NouveauChoixData) => 
    apiClient.post<ChoixEstivageResponse>("/choix-estivage-ete", data),
  
  updateChoixEstivage: (id: string | number, data: Partial<ChoixEstivageData>) =>
    apiClient.put<ChoixEstivageResponse>(`/choix-estivage-ete/${id}`, data),
  
  deleteChoixEstivage: (id: string | number) => 
    apiClient.delete(`/choix-estivage-ete/${id}`),

  // Alternative : méthode avec wrapper si nécessaire
  createChoixEstivagesWithWrapper: (dossierId: number, choixList: ChoixEstivageData[]) => 
    apiClient.post<ApiResponse>("/choix-estivage-ete/list-with-dossier", {
      dossierId,
      choixList
    }),

  getChoixByDossierId: (dossierId: number) =>
    apiClient.get<any[]>(`/choix-estivage-ete/dossier/${dossierId}`)
};

export default ChoixEstivageApi;