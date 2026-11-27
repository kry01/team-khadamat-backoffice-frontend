import type { DossierEstivageEte } from "./DossierEstivageEte";

export interface HistoriqueDossierEstivage {
    id?: number;
    dossier?: DossierEstivageEte;
    dateModif?: Date;
    numeroDossier?: string;
    statut?: string;
    detail?:string;
    auteur?: string;
}