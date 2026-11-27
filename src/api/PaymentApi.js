// api/PaiementApi.js
import apiClient from "./api";

export const PaiementApi = {
    initierPaiement: (data) =>
        apiClient.post("/paiement/initier", data),

    verifierPaiement: (reference) =>
        apiClient.get(`/paiement/verifier/${reference}`),
};

export default PaiementApi;