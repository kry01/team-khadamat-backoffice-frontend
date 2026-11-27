// model/DemandeSubventionPc.ts

export interface DemandeSubventionPc {
    id: number;
    numeroDossier?: string;
    matricule?: number;
    dateCreation?: string;
    annee?: number;
    dernierStatut?: string;
    motif?: string;
    dateValidation?: string;

    // Adhérent, figé au dépôt
    nomAdherent?: string;
    prenomAdherent?: string;
    actifRetraite?: string;
    dateNaissance?: string;
    dateRecrutement?: string;
    situationFamille?: string;
    genre?: string;
    echelle?: number;
    direction?: string;
    lieuTravail?: string;
    region?: string;
    telephone?: string;
    email?: string;
    rib?: string;
    adresse?: string;
    /** 'SAINE' lorsque l'adhérent est en règle vis-à-vis de la Fondation. */
    situationAdherent?: string;
    justifPaiement?: string;
    // Enfant bénéficiaire
    enfantId?: number;
    nomEnfant?: string;
    prenomEnfant?: string;
    dateNaissanceEnfant?: string;
    ageEnfant?: number;
    codeMassar?: string;
    /** '2BAC' pour la 2e année du cycle baccalauréat, seul niveau éligible. */
    niveauScolaire?: string;
    /** Valeur brute de CD_NIVEAU renvoyée par Massar, pour traçabilité. */
    codeNiveauBrut?: string;
    /** false = code hors référentiel connu, à contrôler sur l'attestation. */
    niveauCertain?: boolean;
    niveauVerifieLe?: string;
    /** Nom d'utilisateur ayant confirmé, ou 'MASSAR'. */
    niveauVerifiePar?: string;
    /** Établissement figurant sur l'attestation de scolarité. */
    etablissement?: string;

    // Prestation
    montant?: number;
    dateRef?: string;

    // Pièces scannées
    scanFacture?: string;
    scanAttestationScolarite?: string;
    /** Montant TTC lu sur la facture : doit être ≥ 2 000 Dhs. */
    montantFacture?: number;
    /** Date de la facture, pour en vérifier le caractère récent. */
    dateFacture?: string;

    // Virement
    refOv?: string;
    montantVire?: number;
}

export interface HistoriqueDemandeSubventionPc {
    id?: number;
    statut?: string;
    motif?: string;
    utilisateur?: string;
    dateAction?: string;
}

/** Statuts back-office, alignés sur StatutSubventionPc côté Java. */
export const STATUTS_SPC = {
    ENVOYE: 'ENVOYE',
    RESCAN: 'RESCAN',
    REJETE_NOUVEAU_SCAN: 'REJETE_NOUVEAU_SCAN',
    SELECTIONNE: 'SELECTIONNE',
    VALIDE: 'VALIDE',
    ENVOI_DAF: 'ENVOI_DAF',
    RETOUR_DAF: 'RETOUR_DAF',
    VISE: 'VISE',
    VIRE: 'VIRE',
    REJETE_METIER: 'REJETE_METIER',
} as const;

export const LIBELLES_STATUTS: Record<string, string> = {
    ENVOYE: 'Envoyé',
    RESCAN: 'Rescan',
    REJETE_NOUVEAU_SCAN: 'Rejeté pour nouveau scan',
    SELECTIONNE: 'Sélectionné',
    VALIDE: 'Validé',
    ENVOI_DAF: 'Envoi DAF',
    RETOUR_DAF: 'Retour DAF',
    VISE: 'Visé',
    VIRE: 'Viré',
    REJETE_METIER: 'Rejeté par le métier',
};

/* ------------------------------------------------------------------ */
/* Éligibilité (circulaire CIR /26)                                    */
/* ------------------------------------------------------------------ */

/**
 * Niveaux issus du référentiel Massar (CD_NIVEAU), regroupés par cycle.
 * Seul 2BAC ouvre droit à la subvention.
 */
export const NIVEAUX_SCOLAIRES = {
    PRIMAIRE: 'PRIMAIRE',
    COLLEGE: 'COLLEGE',
    TRONC_COMMUN: 'TRONC_COMMUN',
    PREMIERE_BAC: '1BAC',
    DEUXIEME_BAC: '2BAC',
    SUPERIEUR: 'SUPERIEUR',
    AUTRE: 'AUTRE',
    INCONNU: 'INCONNU',
} as const;

export const LIBELLES_NIVEAUX: Record<string, string> = {
    PRIMAIRE: 'Primaire',
    COLLEGE: 'Secondaire collégial',
    TRONC_COMMUN: 'Tronc commun',
    '1BAC': '1re année du baccalauréat',
    '2BAC': '2e année du baccalauréat',
    SUPERIEUR: 'Enseignement supérieur',
    AUTRE: 'Autre niveau',
    INCONNU: 'Niveau inconnu',
};

export const LIBELLES_SITUATIONS: Record<string, string> = {
    SAINE: 'En règle vis-à-vis de la Fondation',
    IRREGULIERE: 'Situation irrégulière',
};