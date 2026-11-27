import type { Pret } from "./Pret";

export interface Dossier {
  id?: number;
  numeroDossier?: string;
  statut: string;
  date: string;
  pret?: Pret;
  montant?: number;
  nombreEcheances?: number;
  adherentId?: string;
  adherentNom?: string;
  codeTemplate?:string;
  dateDebut?:string;
  dateFin?:string;
  amortissement?: AmortissementRow[];
}
export interface AmortissementRow {
  numero: number;
  date: string;
  capitalRembourse: number;
  interets: number;
  montantEcheance: number;
  capitalRestant: number;
  periodeType?: string;
}