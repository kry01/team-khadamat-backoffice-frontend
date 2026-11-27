// src/pages/OrdresVirementSubventionPc.tsx
import React, { useEffect, useState } from 'react';
import { BiDownload, BiRefresh, BiShow } from 'react-icons/bi';
import { useOvSubventionPc, type TypeFichierOv } from '../hooks/useOvSubventionPc';
import type { OVData } from '../components/OVGenerator';

interface Props {
    annee: number;
    notifier: (titre: string, message: string,
               type?: 'info' | 'success' | 'warning' | 'error') => void;
}

const formaterDate = (valeur?: string) => {
    if (!valeur) return '—';
    const d = new Date(valeur);
    return isNaN(d.getTime()) ? valeur : d.toLocaleDateString('fr-FR');
};

const formaterMontant = (m: number) =>
    m.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Liste des ordres de virement de la subvention PC, avec consultation du PDF et du UNL. */
const OrdresVirementSubventionPc: React.FC<Props> = ({ annee, notifier }) => {
    const { anciensOrdres, voirFichier } = useOvSubventionPc(annee);
    const [ordres, setOrdres] = useState<OVData[]>([]);
    const [chargement, setChargement] = useState(true);
    const [enCours, setEnCours] = useState<string | null>(null);

    const charger = async () => {
        setChargement(true);
        setOrdres(await anciensOrdres());
        setChargement(false);
    };

    useEffect(() => {
        charger();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [annee]);

    const ouvrir = async (ordre: OVData, type: TypeFichierOv, telecharger = false) => {
        setEnCours(`${ordre._id}-${type}`);
        const res = await voirFichier(ordre, type, telecharger);
        setEnCours(null);
        if (!res.ok) {
            notifier('Fichier indisponible', res.message ?? 'Fichier introuvable.', 'error');
        }
    };

    return (
        <>
            <div className="spc-barre">
                <p className="spc-selection-info" style={{ margin: 0 }}>
                    {ordres.length} ordre(s) de virement en {annee}
                </p>
                <div className="spc-actions">
                    <button className="spc-btn spc-btn-secondaire" onClick={charger} disabled={chargement}>
                        <BiRefresh /> Actualiser
                    </button>
                </div>
            </div>

            <div className="spc-tableau-conteneur">
                <table className="spc-table">
                    <thead>
                    <tr>
                        <th>Référence</th>
                        <th>Date de génération</th>
                        <th>Type</th>
                        <th>Dossiers</th>
                        <th>Montant total</th>
                        <th>Ordre de virement (PDF)</th>
                        <th>Fichier UNL</th>
                    </tr>
                    </thead>
                    <tbody>
                    {chargement ? (
                        <tr><td colSpan={7} className="spc-vide">Chargement des ordres de virement…</td></tr>
                    ) : ordres.length === 0 ? (
                        <tr><td colSpan={7} className="spc-vide">Aucun ordre de virement pour {annee}.</td></tr>
                    ) : ordres.map((o) => {
                        const aUnl = o.typeOV === 'en masse';
                        return (
                            <tr key={o._id}>
                                <td className="spc-mono">{o.ref}</td>
                                <td>{formaterDate(o.dateGenerationOv)}</td>
                                <td>{aUnl ? 'En masse' : 'Individuel'}</td>
                                <td>{o.nombreDossiers}</td>
                                <td>{formaterMontant(o.montantTotal)} Dhs</td>
                                <td>
                                    <button className="spc-btn-icone" title="Voir le PDF"
                                            disabled={enCours === `${o._id}-ov`}
                                            onClick={() => ouvrir(o, 'ov')}>
                                        <BiShow />
                                    </button>
                                    <button className="spc-btn-icone" title="Télécharger le PDF"
                                            disabled={enCours === `${o._id}-ov`}
                                            onClick={() => ouvrir(o, 'ov', true)}>
                                        <BiDownload />
                                    </button>
                                </td>
                                <td>
                                    {aUnl ? (
                                        <>
                                            <button className="spc-btn-icone" title="Voir le fichier UNL"
                                                    disabled={enCours === `${o._id}-unl`}
                                                    onClick={() => ouvrir(o, 'unl')}>
                                                <BiShow />
                                            </button>
                                            <button className="spc-btn-icone" title="Télécharger le fichier UNL"
                                                    disabled={enCours === `${o._id}-unl`}
                                                    onClick={() => ouvrir(o, 'unl', true)}>
                                                <BiDownload />
                                            </button>
                                        </>
                                    ) : '—'}
                                </td>
                            </tr>
                        );
                    })}
                    </tbody>
                </table>
            </div>
        </>
    );
};

export default OrdresVirementSubventionPc;