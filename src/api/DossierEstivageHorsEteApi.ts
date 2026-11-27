import apiClient from "./api";

const DossierEstivageHorsEteApi = {
  getAllDossierEstivageHorsEtes: () =>
    apiClient.get(`/dossier-estivage-hors-ete`, {
    }),
};

export default DossierEstivageHorsEteApi;