export interface ChoixDossier {
  statut: string;
  centre?: {
    id: number;
    nom: string;
    typeLogement: string;
    ville?: string;
    region?: string;
  };
  facture?: {
    id: number;
    typeFacture: string;
    montant: number;
  };
}

export interface DossierEstivageHorsEte {
  id?: number;
  numeroDossier?: string;
  matricule?: string;
  nomPrenom?: string;
  nom?: string;
  prenom?: string;
  score?: number;
  annee?: number;
  actifRetraite?: string;
  dernierStatut?: string;
  dateCreation?: string;
  dateNaissance?: string;
  dateRecrutement?: string;
  dateRef?: string;
  age?: number;
  anciennete?: string;
  nbEnfants?: number;
  nbBenefice?: number;
  anneeDernierBenefice?: number;
  rib?: string;
  email?: string;
  telephone?: string;
  motif?: string;
  montantVire?: number;
  extourne?: boolean;
  extourneRib?: string;
  extourneRefOv?: string;
  refOv?: string;
  justifPaiement?: boolean;
  choix?: ChoixDossier[];
  dateEntree?:Date;
  dateDepart?: Date;
}