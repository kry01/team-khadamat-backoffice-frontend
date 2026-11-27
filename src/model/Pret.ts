import type { Template } from "./Template";

export interface Pret {
  id: number;
  titre: string;
  type: string;
  description: string;
taux: number;
  dateDebut: string;
  dateFin: string;
  actif: boolean;
  montantMin: number;
  montantMax: number;
  pas: number;
  echeanceMin: number;
  echeanceMax: number;
  periodicite: string;
  frais: number;
  templatePrestation?:Template;
  annee?: number;
}