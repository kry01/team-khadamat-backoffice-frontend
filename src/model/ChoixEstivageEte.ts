import type { CentreEstivage } from "./CentreEstivage";
import type { DossierEstivageEte } from "./DossierEstivageEte";
import type { Facture } from "./Facture";
import type { Periode } from "./Periode";


// ChoixEstivageEte
export interface ChoixEstivageEte   {
    id?: number;
    dossierEstivageEte?: DossierEstivageEte;
    numeroDossier?: string;
    centre?: CentreEstivage;
    facture?:Facture;
    numeroPriorite?: number;
    annee?: number;
    dateCreation?: string;
    statut?: 'EN_ATTENTE' | 'ACCEPTE' | 'REJETE' | 'EN_COURS'| 'ATTRIBUE';
    typeChoix?: 'facture' | 'fondation' | 'location';
    periode?: Periode;

  }