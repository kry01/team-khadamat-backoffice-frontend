// src/hooks/useOVGeneration.ts
import { useState } from 'react';
import { OVGenerator, type Beneficiaire, type OVData } from '../components/OVGenerator';
import apiClient from '../api/api';
import AdherentApi from '../api/AdherentApi';

export const useOVGeneration = (prestation: string, annee: string) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verifierOVMasse = async (idsDossiers: string[]): Promise<boolean> => {
    try {
      const idsAsNumbers = idsDossiers.map(id => parseInt(id, 10));
      const response = await apiClient.post('/ov-unls/verifier-ov-masse', idsAsNumbers);
      return response.data.peutGenerer;
    } catch (err) {
      console.error('Erreur vérification:', err);
      return false;
    }
  };
  function getLastDayOfMonth(date: Date): Date {
        return new Date(date.getFullYear(), date.getMonth() + 1, 0);
  }
  const genererOV = async (idsDossiers: string[],  typeOV: 'individuel' | 'en masse', estExtourne: boolean, typeRemboursement: string): Promise<boolean> => {
    setLoading(true);
    setError(null);

    try {
      const idsAsNumbers = idsDossiers.map(id => parseInt(id, 10));
     
    const today = new Date();
    const lastDay = getLastDayOfMonth(today);
    const dateUNL = OVGenerator.formatDate(lastDay, 'yyMMdd');
      // 1. Appel API pour créer l'OV
      const response = await apiClient.post('/ov-unls/generer', {
        prestation,
        annee,
        idsDossiers: idsAsNumbers,
        typeOV,
        dateUNL,
        typeRemboursement,
        estExtourne: estExtourne ,

      });

      const ov: OVData = response.data;

      // 2. Récupérer les bénéficiaires
      const beneficiairesResponse = await apiClient.get(`/ov-unls/${ov._id}/beneficiaires`);
      const beneficiaires: Beneficiaire[] = beneficiairesResponse.data;

      // 3. Générer le PDF blob
      if(ov.typeOV==="individuel"){
        const adh=(await AdherentApi.getAdherentsByNumPpr(beneficiaires[0].matricule)).data;
        beneficiaires[0].cin=adh.cin;
      }
      const pdfBlob = await OVGenerator.genererPDF(ov, beneficiaires);
      
      // 4. Nom du fichier PDF
      const nomFichierPDF = `${ov.ref.replace(/\//g, '_')}.pdf`;

      // 5. Télécharger le PDF localement
      OVGenerator.telechargerBlob(pdfBlob, nomFichierPDF);

      // 6. Uploader le PDF sur le serveur
      const formDataPDF = new FormData();
      formDataPDF.append('file', pdfBlob, nomFichierPDF);
      formDataPDF.append('type', 'OV');
      formDataPDF.append('prestation', prestation);
      formDataPDF.append('annee', annee);
      formDataPDF.append('ref', ov.ref);
      
      await apiClient.post('/upload', formDataPDF, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      // 7. Pour OV de masse, générer UNL
      if (typeOV === 'en masse') {
        const contenuUNL = OVGenerator.genererUNL(ov, beneficiaires);
        
        function getLastDayOfMonth(date: Date): Date {
          return new Date(date.getFullYear(), date.getMonth() + 1, 0);
        }

        const today = new Date();
        const lastDay = getLastDayOfMonth(today);
        const numeroUNL = ov.numeroUNL ?? 1;
        const nomFichierUNL = `bvov7110000000${OVGenerator.formatDate(lastDay, 'yyMMdd')}${OVGenerator.padZero(numeroUNL, 4)}.unl`;
        
        // Télécharger UNL localement
        const unlBlob = new Blob([contenuUNL], { type: 'text/plain;charset=utf-8' });
        OVGenerator.telechargerBlob(unlBlob, nomFichierUNL);
        
        // Uploader UNL sur le serveur
        const formDataUNL = new FormData();
        formDataUNL.append('file', unlBlob, nomFichierUNL);
        formDataUNL.append('type', 'UNL');
        formDataUNL.append('prestation', prestation);
        formDataUNL.append('annee', annee);
        formDataUNL.append('ref', ov.ref);
        
        await apiClient.post('/upload', formDataUNL, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      }

      // // 8. Enregistrer les chemins dans la base de données
      // await apiClient.post(`/ov-unls/${ov._id}/enregistrer-fichiers`, {
      //   cheminOV: `F:/upload/${nomFichierPDF}`,
      //   cheminUNL: typeOV === 'en masse' ? `F:/upload/${nomFichierPDF.replace('.pdf', '.unl')}` : null
      // });

      setLoading(false);
      return true;

    } catch (err: any) {
      console.error('Erreur génération OV:', err);
      if (err.response) {
        setError(err.response.data?.error || `Erreur ${err.response.status}: ${err.response.statusText}`);
      } else {
        setError(err.message || 'Erreur lors de la génération');
      }
      setLoading(false);
      return false;
    }
  };

  const getAnciensOrdres = async (): Promise<OVData[]> => {
    try {
      const response = await apiClient.get(`/ov-unls/anciens/${prestation}/${annee}`);
      return response.data;
    } catch (err) {
      console.error('Erreur chargement OV:', err);
      return [];
    }
  };

const telechargerFichier = async (ov: OVData, type: 'OV' | 'UNL') => {
  try {
    const chemin = type === 'OV' ? ov.fichierOV : ov.fichierUNL;
    if (!chemin) throw new Error(`Aucun fichier ${type} trouvé`);

    const response = await apiClient.get(`/ov-unls/fichiers/${chemin}`, {
      responseType: 'blob'
    });

    // response.data est déjà un Blob, utiliser directement
    const url = window.URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = chemin;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);

  } catch (err) {
    console.error(`Erreur téléchargement ${type}:`, err);
    setError(`Erreur lors du téléchargement du fichier ${type}`);
  }
};

  return {
    loading,
    error,
    verifierOVMasse,
    genererOV,
    getAnciensOrdres,
    telechargerFichier
  };
};

// // src/hooks/useOVGeneration.ts - VERSION SIMPLIFIÉE

// import { useState } from 'react';
// import { OVGenerator, type Beneficiaire, type OVData } from '../components/OVGenerator';
// import apiClient from '../api/api';

// export const useOVGeneration = (prestation: string, annee: string) => {
//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState<string | null>(null);

//   // Fonction pour uploader un fichier sur le serveur
//   const uploadFichier = async (blob: Blob, fileName: string, type: 'OV' | 'UNL'): Promise<boolean> => {
//     try {
//       const formData = new FormData();
//       formData.append('file', blob, fileName);
//       formData.append('type', type);
//       formData.append('prestation', prestation);
//       formData.append('annee', annee);

//       const response = await apiClient.post('/upload', formData, {
//         headers: { 'Content-Type': 'multipart/form-data' }
//       });
      
//       return response.status === 200;
//     } catch (err) {
//       console.error(`Erreur upload ${type}:`, err);
//       return false;
//     }
//   };

//   const verifierOVMasse = async (idsDossiers: string[]): Promise<boolean> => {
//     try {
//       const idsAsNumbers = idsDossiers.map(id => parseInt(id, 10));
//       const response = await apiClient.post('/ov-unls/verifier-ov-masse', idsAsNumbers);
//       return response.data.peutGenerer;
//     } catch (err) {
//       console.error('Erreur vérification:', err);
//       return false;
//     }
//   };

//   const genererOV = async (idsDossiers: string[], typeOV: 'individuel' | 'en masse'): Promise<boolean> => {
//     setLoading(true);
//     setError(null);

//     try {
//       // 1. Convertir les IDs en nombres
//       const idsAsNumbers = idsDossiers.map(id => parseInt(id, 10));

//       // 2. Appel API pour créer l'OV
//       const response = await apiClient.post('/ov-unls/generer', {
//         prestation,
//         annee,
//         idsDossiers: idsAsNumbers,
//         typeOV
//       });

//       const ov: OVData = response.data;

//       // 3. Récupérer les bénéficiaires
//       const beneficiairesResponse = await apiClient.get(`/ov-unls/${ov._id}/beneficiaires`);
//       const beneficiaires: Beneficiaire[] = beneficiairesResponse.data;

//       // 4. Générer le PDF (comme avant)
//       await OVGenerator.genererPDF(ov, beneficiaires);

//       // 5. Pour OV de masse, générer et uploader UNL
//       if (typeOV === 'en masse') {
//         const contenuUNL = OVGenerator.genererUNL(ov, beneficiaires);
//         const match = ov.ref.match(/FA_(\d+)/);
//         const numero = match ? match[1] : '001';
        
//         function getLastDayOfMonth(date: Date): Date {
//           return new Date(date.getFullYear(), date.getMonth() + 1, 0);
//         }

//         const today = new Date();
//         const lastDay = getLastDayOfMonth(today);
//         const nomFichierUNL = `bvov7110000000${OVGenerator.formatDate(lastDay, 'yyMMdd')}0${OVGenerator.padZero(parseInt(numero), 3)}.unl`;
        
//         // Télécharger localement
//         OVGenerator.telechargerUNL(contenuUNL, nomFichierUNL);
        
//         // Uploader sur le serveur (si possible)
//         const unlBlob = new Blob([contenuUNL], { type: 'text/plain;charset=utf-8' });
//         await uploadFichier(unlBlob, nomFichierUNL, 'UNL');
//       }

//       // 6. Uploader le PDF sur le serveur (si possible)
//       const pdfBlob = await fetch(`/${ov.ref.replace(/\//g, '_')}.pdf`).then(r => r.blob());
//       await uploadFichier(pdfBlob, `${ov.ref.replace(/\//g, '_')}.pdf`, 'OV');

//       setLoading(false);
//       return true;

//     } catch (err: any) {
//       console.error('Erreur génération OV:', err);
//       if (err.response) {
//         setError(err.response.data?.error || `Erreur ${err.response.status}: ${err.response.statusText}`);
//       } else {
//         setError(err.message || 'Erreur lors de la génération');
//       }
//       setLoading(false);
//       return false;
//     }
//   };

//   const getAnciensOrdres = async (): Promise<OVData[]> => {
//     try {
//       const response = await apiClient.get(`/ov-unls/anciens/${prestation}/${annee}`);
//       return response.data;
//     } catch (err) {
//       console.error('Erreur chargement OV:', err);
//       return [];
//     }
//   };

//   const telechargerFichier = async (ov: OVData, type: 'OV' | 'UNL') => {
//     try {
//       const chemin = type === 'OV' ? ov.pathFichierOV : ov.pathFichierUNL;
//       if (!chemin) {
//         throw new Error(`Aucun fichier ${type} trouvé`);
//       }

//       const response = await apiClient.get(`/fichiers/${encodeURIComponent(chemin)}`, {
//         responseType: 'blob'
//       });

//       const url = window.URL.createObjectURL(new Blob([response.data]));
//       const link = document.createElement('a');
//       link.href = url;
//       link.download = type === 'OV' ? ov.fichierOV || `${ov.ref}.pdf` : ov.fichierUNL || `${ov.ref}.unl`;
//       document.body.appendChild(link);
//       link.click();
//       link.remove();
//       window.URL.revokeObjectURL(url);
//     } catch (err) {
//       console.error(`Erreur téléchargement ${type}:`, err);
//       setError(`Erreur lors du téléchargement du fichier ${type}`);
//     }
//   };

// const getCompteur = async (type: string): Promise<string | undefined> => {
//     try {
//       const  response = await apiClient.get(`/compteurs/${type}`);
//       return response.data;
//     } catch (err) {
//       console.error('Erreur vérification:', err);
//       return undefined;
//     }
//   };
//   return {
//     loading,
//     error,
//     verifierOVMasse,
//     genererOV,
//     getAnciensOrdres,
//     telechargerFichier,
//     getCompteur
//   };
// };