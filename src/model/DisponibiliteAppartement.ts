import type { Appartement } from "./Appartement";

  // DisponibiliteAppartement
  export interface DisponibiliteAppartement   {
    id?: number;
    appartement?: Appartement;
    dateDebut?: string;
    dateFin?: string;
  }
  