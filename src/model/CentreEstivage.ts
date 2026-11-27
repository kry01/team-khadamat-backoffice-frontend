
  // CentreEstivage
  export interface CentreEstivage   {
    id?: number;
    code?: string;
    nom?: string;
    ville?: string;
    region?: string;
    disponible?: boolean;
    typeLogement?: 'Centre estivage' | 'Location';
    capaciteMax?: number;
    nombreAppartements?: number;
    appartementsDisponibles?: number;
    actif?: number;
    retraite?: number;
    serviceNettoyage?: boolean;
    montantNettoyage?: number;
    description?: string;
  }

