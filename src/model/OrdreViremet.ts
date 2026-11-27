// Interface pour les ordres de virement
export interface OrdreVirement {
  _id: string;
  ref: string;
  typeOV: string;
  dateGenerationOv: string;
  nombreDossiers: number;
  montantTotal: number;
  fichierOV: string;
  fichierUNL?: string;
}