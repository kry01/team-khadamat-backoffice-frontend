import type { ReservationDTO } from "../model/ReservationDTO";
import apiClient from "./api";



export const ReservationApi = {
    // ===================== CRUD Operations =====================
    getAllReservations: () => apiClient.get("/reservations"),
    
    getReservationById: (id: number) => apiClient.get(`/reservations/${id}`),
    
    createReservation: (data: ReservationDTO) => apiClient.post("/reservations", data),
    
    updateReservation: (id: number, data: ReservationDTO) => 
        apiClient.put(`/reservations/${id}`, data),
    
    deleteReservation: (id: number) => apiClient.delete(`/reservations/${id}`),
    
    // ===================== Business Operations =====================
    confirmerReservation: (id: number) => 
        apiClient.post(`/reservations/${id}/confirmer`),
    
    annulerReservation: (id: number, motif?: string) => 
        apiClient.post(`/reservations/${id}/annuler${motif ? `?motif=${motif}` : ''}`),
    
    marquerPayee: (id: number) => 
        apiClient.post(`/reservations/${id}/payer`),
    
    // ===================== Query Operations =====================
    getReservationsByDossier: (dossierId: number) => 
        apiClient.get(`/reservations/dossier/${dossierId}`),
    
    getReservationsByAppartement: (appartementId: number) => 
        apiClient.get(`/reservations/appartement/${appartementId}`),
    
    getReservationsByPeriode: (periodeId: number) => 
        apiClient.get(`/reservations/periode/${periodeId}`),
    
    getReservationsByStatut: (statut: string) => 
        apiClient.get(`/reservations/statut/${statut}`),
    
    // Vérifier la disponibilité d'un appartement pour une période
    checkDisponibilite: (appartementId: number, periodeId: number) => 
        apiClient.get(`/reservations/disponibilite?appartementId=${appartementId}&periodeId=${periodeId}`),
    
    // Récupérer les réservations PAYEES pour un centre et une période
    getReservationsPayeesByCentreAndPeriode: (centreId: number, periodeId: number) => 
        apiClient.get(`/reservations/centre/${centreId}/periode/${periodeId}/payees`),
    
    // Récupérer toutes les réservations PAYEES pour un centre
    getReservationsPayeesByCentre: (centreId: number) => 
        apiClient.get(`/reservations/centre/${centreId}/payees`),
};

export default ReservationApi;