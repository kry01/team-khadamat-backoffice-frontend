// Adapter le chemin d'import ci-dessous selon votre configuration axios existante
// (le même client/instance utilisé par DossierEstivageApi).
import axiosInstance from './api';

export interface Devise {
    code: string;       // ex: "MAD", "EUR", "USD"
    libelle: string;    // ex: "Dirham marocain", "Euro"
    tauxChange: number; // 1 unité de cette devise = tauxChange Dhs (MAD)
    parDefaut: boolean; // true pour la devise sélectionnée par défaut (MAD)
}

const DeviseApi = {
    /**
     * Récupère la liste des devises actives depuis la base de données.
     * Adapter l'URL selon l'endpoint réellement exposé côté backend.
     */
    getAllDevises: () => axiosInstance.get<Devise[]>('/devises'),
};

export default DeviseApi;
