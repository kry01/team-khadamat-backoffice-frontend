export interface Adherent {
    echelle: string;
    sexe: string;
    region: string;
    type?: string;
    date_naissance?: any;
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
    date_entree?: Date;
    direction?: string;
    situationAdherent?: SituationAdherent;
    position?: PositionAdherent;
    situation_famille?:string;
    genre?:string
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
}

export interface PositionAdherent {
    pos?: number;
    type?: string;
    position?: string;
    droit?: boolean;
    droitAdhesion?: boolean;
    positionsap?: string;
}