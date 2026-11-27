import type { DossierEstivageEte } from "./DossierEstivageEte";

  // StatutDossierEstivage
  export interface StatutDossierEstivage   {
    id?: number;
    dossierEstivageEte?: DossierEstivageEte;
    statut?: string;
    dateModification?: string;
  }
  