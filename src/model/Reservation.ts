export interface Reservation {
    id?: number;
    dossierId: number;
    appartementId: number;
    periodeId: number;
    nbPlaces: number;
    serviceNettoyage: boolean;
    montantServiceNettoyage: number;
    montantTotal?: number;
    statut?: 'EN_ATTENTE' | 'CONFIRMEE' | 'ANNULEE' | 'PAYEE';
    dateReservation?: Date;
    dateConfirmation?: Date;
}