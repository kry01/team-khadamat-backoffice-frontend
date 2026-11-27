import type { ChoixEstivageEte } from "./ChoixEstivageEte";
import type { EstivagePrestation } from "./EstivagePrestation";
import type { HistoriqueDossierEstivage } from "./HistoriqueDossierEstivageEte";

// DossierEstivageEte
export interface DossierEstivageEte {
  lieuTravail: string;
  email: string;
  motif: string;
  id?: number;
  numeroDossier?: string;
  matricule?: number;
  dateCreation?: Date;
  annee?: number;
  dernierStatut?: string;
  dateValidation?: string;
  adherentId?: string;
  nbEnfants?: number;
  anciennete?: number;
  dateRef?: string;
  score?: number;
  dateNaissance?: string;
  age?: number;
  dateRecrutement?: string;
  nbBenefice?: number;
  anneeDernierBenefice?: number;
  choix?: ChoixEstivageEte[];
  estivagePrestation?: EstivagePrestation;
  nomPrenom?: string;
  rib?: string;
  telephone?: string;
  historique?: HistoriqueDossierEstivage[];
  actifRetraite?: string;
  nom?: string;
  prenom?: string;
  refOv?: string;
  justifPaiement?: string;
  extourne?: boolean;
  extourneRefOv?: string;
  extourneRib?: string;
  montantVire?: number;
  scanFacturesDocument?: string;
  extourneJustif?: string;

}
