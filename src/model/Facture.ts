export interface Facture{
    id?: number;
    code?: string;
    typeFacture?: string;
    nbBenifActif?: number;
    nbBenifRetraite?: number;
    statut?: string;        
    annee?: number;
    actif?: boolean;
    fichier?:string;
    montant?:number;
}