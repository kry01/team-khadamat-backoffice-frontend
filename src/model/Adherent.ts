export interface Adherent {
    id?: number;
    matricule?: number;
    nom_adherent?: string;
    prenom_adherent?: string;
    nom_prenom_adherent?: string;
    cin?: string;
    gsm?: string;
    email?: string;
    rib?: string;
    adresse?: string;
    service?: string;
    date_naissance?: any;
    date_entree?: Date;
    direction?: string;
    position?: PositionAdherent;
    situation_famille?: string;
    genre?: string;
    adroitAaccesAprestation?: boolean;
    date_adhesion?: string;
    echelle?: string;
    echelon?: string;
    numadh?: number;
    pension?: string;
    imputation?: string;
    nom_ar?: string;
    prenom_ar?: string;
    date_recrutement?: string;
    date_integration?: string;
    type_recrutement?: string;
    date_retraite?: string;
    date_deces?: string;
    code_grade?: string;
    statut_rib?: string;
    date_finadhesion?: string;
    code_residence?: string;
    date_position_admin?: string;
    code_position_stat?: string;
    date_position_stat?: string;
    date_heure_saisie?: string;
    code_lt?: string;
    carte?: string;
    ordre?: string;
    nom_poste?: string;
    ip_poste?: string;
    categorie_position?: string;
    fonction?: string;
}

export interface SituationAdherent {
    id?: number;
    matricule?: number;
    nbrEnfants?: number;
    impayesCotisation?: number;
    impayesPretsSurPrime?: number;
    impayesPretSurSalaire?: number;
    releve?: number;
    resteKaria?: number;
    beneficiairePrestationLogement?: boolean;
    beneficiairePretLogement?: boolean;
    beneficiaireProjetLogement?: boolean;
    beneficiaireRistourne?: boolean;
}

export interface PositionAdherent {
    pos?: number;
    type?: string;
    position?: string;
    droit?: boolean;
    droitAdhesion?: boolean;
    positionsap?: string;
    prcteprime?: boolean;
    typeDetail?: string;
}