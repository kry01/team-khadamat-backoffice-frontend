// src/hooks/useOvSubventionPc.ts
import { useState } from 'react';
import { OVGenerator, type Beneficiaire, type OVData } from '../components/OVGenerator';
import apiClient from '../api/api';

/** Au-dela de ce seuil, un fichier UNL accompagne le PDF. */
export const SEUIL_OV_MASSE = 11;

interface ResultatGeneration {
    ov: OVData;
    beneficiaires: Beneficiaire[];
    demandesVirees: number;
    unlRequis: boolean;
}

export type TypeFichierOv = 'ov' | 'unl';

const extraireMessage = (err: any, defaut: string): string =>
    err?.response?.data?.message ??
    err?.response?.data?.error ??
    err?.message ??
    defaut;

export const useOvSubventionPc = (annee: number) => {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    /**
     * Genere l'ordre de virement : le serveur cree l'OV et passe les demandes
     * a VIRE, le navigateur produit le PDF et, au-dela de 11 dossiers, l'UNL,
     * puis les envoie au serveur qui les enregistre dans C:\upload.
     */
    const genererOv = async (
        idsDemandes: number[],
        utilisateur?: string
    ): Promise<{ ok: boolean; message: string }> => {
        setLoading(true);
        setError(null);

        try {
            // 1. Creation cote serveur et bascule des statuts.
            const reponse = await apiClient.post('/subvention-pc/ov/generer', {
                idsDemandes,
                annee
            });

            const resultat: ResultatGeneration = reponse.data;
            const { ov, beneficiaires, demandesVirees, unlRequis } = resultat;

            // 2. PDF, dans tous les cas.
            const pdfBlob = await OVGenerator.genererPDF(ov, beneficiaires);
            const nomPdf = `${ov.ref.replace(/\//g, '_')}.pdf`;
            OVGenerator.telechargerBlob(pdfBlob, nomPdf);

            // 3. UNL, seulement pour un OV de masse.
            let unlBlob: Blob | null = null;
            let nomUnl: string | null = null;
            if (unlRequis) {
                const contenuUnl = OVGenerator.genererUNL(ov, beneficiaires);
                const dernierJour = new Date(
                    new Date().getFullYear(),
                    new Date().getMonth() + 1,
                    0
                );
                nomUnl = `bvov7110000000${OVGenerator.formatDate(dernierJour, 'yyMMdd')}${OVGenerator.padZero(ov.numeroUNL ?? 1, 4)}.unl`;

                unlBlob = new Blob([contenuUnl], { type: 'text/plain;charset=utf-8' });
                OVGenerator.telechargerBlob(unlBlob, nomUnl);
            }

            // 4. Envoi des fichiers au serveur (ecrits dans C:\upload).
            const formData = new FormData();
            formData.append('fichierOV', pdfBlob, nomPdf);
            if (unlBlob && nomUnl) {
                formData.append('fichierUNL', unlBlob, nomUnl);
            }

            try {
                await apiClient.post(`/subvention-pc/ov/${ov._id}/fichiers`, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
            } catch (errEnvoi: any) {
                // L'OV est deja genere et les demandes sont VIRE : on ne le cache pas.
                const detail = extraireMessage(errEnvoi, 'erreur inconnue');
                const message =
                    `OV ${ov.ref} généré et fichiers téléchargés sur votre poste, ` +
                    `mais leur enregistrement sur le serveur a échoué (${detail}). ` +
                    `Conservez les fichiers téléchargés.`;
                setError(message);
                setLoading(false);
                return { ok: false, message };
            }

            setLoading(false);
            return {
                ok: true,
                message: unlRequis
                    ? `OV de masse ${ov.ref} généré : ${demandesVirees} dossiers virés, PDF et fichier UNL enregistrés.`
                    : `OV ${ov.ref} généré : ${demandesVirees} dossier(s) viré(s), PDF enregistré.`,
            };
        } catch (err: any) {
            const message = extraireMessage(err, "La génération de l'ordre de virement a échoué.");
            setError(message);
            setLoading(false);
            return { ok: false, message };
        }
    };

    const anciensOrdres = async (): Promise<OVData[]> => {
        try {
            const reponse = await apiClient.get('/subvention-pc/ov/anciens', {
                params: { annee },
            });
            return reponse.data;
        } catch {
            return [];
        }
    };

    /**
     * Consultation d'un fichier enregistre : ouvre le PDF / UNL dans un nouvel onglet,
     * ou le telecharge si telecharger = true.
     */
    const voirFichier = async (
        ov: OVData,
        type: TypeFichierOv,
        telecharger = false
    ): Promise<{ ok: boolean; message?: string }> => {
        // Ouvrir l'onglet tout de suite (sinon le navigateur bloque le pop-up apres l'await)
        const onglet = telecharger ? null : window.open('', '_blank');
        try {
            const reponse = await apiClient.get(`/subvention-pc/ov/${ov._id}/fichiers/${type}`, {
                responseType: 'blob',
            });
            const blob: Blob = reponse.data;
            const nom =
                (type === 'ov' ? ov.fichierOV : ov.fichierUNL) ||
                `${ov.ref.replace(/\//g, '_')}.${type === 'ov' ? 'pdf' : 'unl'}`;

            if (telecharger || !onglet) {
                OVGenerator.telechargerBlob(blob, nom);
            } else {
                const url = URL.createObjectURL(blob);
                onglet.location.href = url;
                setTimeout(() => URL.revokeObjectURL(url), 60_000);
            }
            return { ok: true };
        } catch (err: any) {
            onglet?.close();
            // Avec responseType 'blob', le message d'erreur arrive lui aussi en Blob
            let message = 'Fichier introuvable.';
            const data = err?.response?.data;
            if (data instanceof Blob) {
                try {
                    const json = JSON.parse(await data.text());
                    message = json.message ?? json.error ?? message;
                } catch { /* texte non JSON */ }
            } else {
                message = extraireMessage(err, message);
            }
            return { ok: false, message };
        }
    };

    return { loading, error, genererOv, anciensOrdres, voirFichier };
};