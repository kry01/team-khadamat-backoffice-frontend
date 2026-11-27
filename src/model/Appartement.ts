import type { CentreEstivage } from "./CentreEstivage";

  // Appartement
  export interface Appartement   {
    id?: number;
    centreEstivage?: CentreEstivage;
    numeroAppartement?: string;
    description?: string;
    disponible?: boolean;
    prixHauteSaison?: number;
    prix2?: number;
    nbPlaces?: number;
    // images?: string[]; // À ajouter si nécessaire
  }