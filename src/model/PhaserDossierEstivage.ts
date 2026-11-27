import type { EstivagePrestation } from "./EstivagePrestation";

export interface PhaseDossier {
    id?: number;
    code?: string;
    nom?: string;
    active?: boolean;

    prestation?: EstivagePrestation;

    statut?: string;  // EN_ATTENTE, EN_COURS, TERMINEE, BLOQUEE
    dateDebut?: string;
    dateFin?: string;
    commentaire?: string;
}
