export interface ExportDossierData {
  // Informations dossier
  'N° Dossier': string;
  'Matricule': string;
  'Nom Prénom': string;
  'Date Naissance': string;
  'Lieu Naissance': string;
  'Adresse': string;
  'Ville': string;
  'Téléphone': string;
  'Email': string;
  'Situation Familiale': string;
  'Nombre Enfants': number;
  'Catégorie': string;
  
  // Informations professionnelles
  'Matricule CNAM': string;
  'Employeur': string;
  'Date Embauche': string;
  'Salaire': number;
  
  // Informations dossier estivage
  'Année': number;
  'Score': number;
  'Statut': string;
  'Date Création': string;
  'Date Dernière Modification': string;
  
  // Choix
  'Choix 1 - Type': string;
  'Choix 1 - Centre/Location': string;
  'Choix 1 - Statut': string;
  'Choix 1 - Date Début': string;
  'Choix 1 - Date Fin': string;
  
  'Choix 2 - Type': string;
  'Choix 2 - Centre/Location': string;
  'Choix 2 - Statut': string;
  'Choix 2 - Date Début': string;
  'Choix 2 - Date Fin': string;
  
  'Choix 3 - Type': string;
  'Choix 3 - Centre/Location': string;
  'Choix 3 - Statut': string;
  'Choix 3 - Date Début': string;
  'Choix 3 - Date Fin': string;
  
  // Informations attribution
  'Attribution - Type': string;
  'Attribution - Centre/Location': string;
  'Attribution - Période': string;
  'Attribution - Date Attribution': string;
  'Montant Attribué': number;
  
  // Informations paiement
  'RIB': string;
  'Banque': string;
  'Montant Payé': number;
  'Date Paiement': string;
  'Référence Paiement': string;
  
  // Informations OV
  'N° OV': string;
  'Date OV': string;
  'Type OV': string;
  
  // Commentaires
  'Commentaire Agent': string;
  'Motif Rejet': string;
}