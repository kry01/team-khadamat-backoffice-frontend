import apiClient from "./api";

export const PeriodeApi = {
    getAllPeriodes: () => apiClient.get("/periodes/ete/2026"),
    
    getPeriodeById: (id: number) => apiClient.get(`/periodes/${id}`),
    
    getPeriodesByCentre: (centreId: number) => 
        apiClient.get(`/periodes/centre/${centreId}`),
    
    getPeriodesByAnnee: (annee: number) => 
        apiClient.get(`/periodes/annee/${annee}`),
     getPeriodesEte: (annee: number = 2026) => 
        apiClient.get(`/periodes/ete/${annee}`),
   getPeriodesEteByTypeLogement: (annee: number ,typeLogement:string) =>
           apiClient.get(`/periodes/ete/${annee}/typeLogement/${typeLogement}`),
};

export default PeriodeApi;