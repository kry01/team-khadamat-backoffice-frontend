// ModalRejetSubventionPc.tsx
import React, { useState } from 'react';
import { BiXCircle } from 'react-icons/bi';

export type TypeRejetSpc = 'REJET_METIER' | 'REJET_RESCAN';

interface Props {
    /** Nombre de demandes concernées, pour un rejet groupé. */
    nombre: number;
    /** Le rescan n'est proposé que si toutes les demandes sont encore au dépôt. */
    rescanPossible: boolean;
    onClose: () => void;
    onConfirm: (motif: string, type: TypeRejetSpc) => void;
}

/** Rejet définitif : le dossier ne remplit pas les conditions de la circulaire. */
const MOTIFS_METIER = [
    "Enfant non inscrit en 2e année du cycle baccalauréat",
    "Code Massar introuvable pour l'année scolaire 2026/2027",
    "Code Massar erroné",
    "Adhérent en situation irrégulière vis-à-vis de la Fondation",
    "Demande déposée hors délai (23/10/2026 10h00 – 16/11/2026 16h00)",
    "Facture d'un montant inférieur à 2 000,00 Dhs",
    "Facture non récente",
    "Facture au nom d'un tiers",
    "Matériel non éligible : seul l'ordinateur portable est pris en charge",
    "RIB non conforme au compte déposé auprès de la Fondation",
    "Dossier en double pour le même enfant",
    "Quota de 3 enfants par adhérent atteint",
    "Crédits budgétaires 2026 épuisés",
];

/** Rejet pour nouveau scan : la pièce est à redéposer, le dossier reste actif. */
const MOTIFS_RESCAN = [
    "Facture illisible",
    "Montant de la facture illisible",
    "Facture incomplète",
    "Absence de cachet sur la facture",
    "Mauvais document déposé",
    "Document corrompu ou impossible à ouvrir",
];

const ModalRejetSubventionPc: React.FC<Props> = ({ nombre, rescanPossible, onClose, onConfirm }) => {
    const [type, setType] = useState<TypeRejetSpc>(rescanPossible ? 'REJET_RESCAN' : 'REJET_METIER');
    const [motif, setMotif] = useState('');
    const [autreMotif, setAutreMotif] = useState('');

    const motifs = type === 'REJET_RESCAN' ? MOTIFS_RESCAN : MOTIFS_METIER;
    const motifFinal = motif === 'Autre' ? autreMotif.trim() : motif;
    const valide = motifFinal.length > 2;

    const changerType = (nouveau: TypeRejetSpc) => {
        setType(nouveau);
        setMotif('');
        setAutreMotif('');
    };

    return (
        <div className="spc-modal-overlay" onClick={onClose}>
            <div className="spc-modal" onClick={(e) => e.stopPropagation()}>
                <div className="spc-modal-header">
                    <h3><BiXCircle /> Rejeter {nombre > 1 ? `${nombre} demandes` : 'la demande'}</h3>
                    <button className="spc-modal-close" onClick={onClose}>&times;</button>
                </div>

                <div className="spc-modal-body">
                    <div className="spc-types-rejet">
                        {rescanPossible && (
                            <label className={`spc-type-rejet ${type === 'REJET_RESCAN' ? 'actif' : ''}`}>
                                <input
                                    type="radio"
                                    checked={type === 'REJET_RESCAN'}
                                    onChange={() => changerType('REJET_RESCAN')}
                                />
                                <div>
                                    <strong>Rejet pour nouveau scan</strong>
                                    <p>L'adhérent est invité à redéposer ses pièces. Le dossier reste actif.</p>
                                </div>
                            </label>
                        )}

                        <label className={`spc-type-rejet ${type === 'REJET_METIER' ? 'actif' : ''}`}>
                            <input
                                type="radio"
                                checked={type === 'REJET_METIER'}
                                onChange={() => changerType('REJET_METIER')}
                            />
                            <div>
                                <strong>Rejet définitif</strong>
                                <p>La demande est close. L'adhérent pourra en déposer une nouvelle.</p>
                            </div>
                        </label>
                    </div>

                    <p className="spc-aide">
                        Circulaire CIR&nbsp;/26 — le motif est communiqué tel quel à l'adhérent.
                    </p>

                    <label className="spc-label" htmlFor="motif">Motif du rejet</label>
                    <select
                        id="motif"
                        className="spc-input"
                        value={motif}
                        onChange={(e) => setMotif(e.target.value)}
                    >
                        <option value="">Choisir un motif…</option>
                        {motifs.map((m) => <option key={m} value={m}>{m}</option>)}
                        <option value="Autre">Autre motif</option>
                    </select>

                    {motif === 'Autre' && (
                        <textarea
                            className="spc-input"
                            rows={3}
                            placeholder="Précisez le motif communiqué à l'adhérent"
                            value={autreMotif}
                            onChange={(e) => setAutreMotif(e.target.value)}
                        />
                    )}
                </div>

                <div className="spc-modal-footer">
                    <button className="spc-btn spc-btn-secondaire" onClick={onClose}>Annuler</button>
                    <button
                        className="spc-btn spc-btn-danger"
                        disabled={!valide}
                        onClick={() => onConfirm(motifFinal, type)}
                    >
                        Confirmer le rejet
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ModalRejetSubventionPc;