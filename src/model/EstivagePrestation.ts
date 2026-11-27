
  // EstivagePrestation
  export interface EstivagePrestation   {
    id?: number;
    maxChoix?: number;
    paiementEnLigne?: boolean;
    code?: string;
    titre?: string;
    description?: string;
    actif?: boolean;
    templatePrestation?: any; // À typer selon votre modèle TemplatePrestation
    prochainNumero?: number;
    codePrefixe?: string;
    dateRef?:Date;
    dateDebut?:Date;
    dateFin?:Date;
    maxRejetAdherent?:number;
  }