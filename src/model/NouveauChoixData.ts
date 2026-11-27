  // Types pour les formulaires
  export interface NouveauChoixData {
    appartementId?: number;
    numeroPriorite?: number;
    typeChoix?: 'facture' | 'fondation' | 'location';
    periode?: {
      dateEntree?: string;
      dateDepart?: string;
    };
  }