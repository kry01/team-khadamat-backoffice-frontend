export interface ReservationDTO {
    id?: number;
    dossierId: number;
    appartementId: number;
    periodeId: number;
    nbPlaces: number;
    serviceNettoyage: boolean;
    montantServiceNettoyage: number;
    montantTotal?: number;
    statut?: string;
    dateReservation?: string;
    dateConfirmation?: string;
}