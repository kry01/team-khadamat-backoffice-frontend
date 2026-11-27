// ModalDetailSubventionPc.tsx
import React, { useEffect, useState } from 'react';
import { BiCheck, BiCheckCircle, BiDownload, BiFile, BiHistory, BiUser, BiXCircle } from 'react-icons/bi';
import SubventionPcApi from '../api/SubventionPcApi';
import type { DemandeSubventionPc, HistoriqueDemandeSubventionPc } from '../model/DemandeSubventionPc';
import { LIBELLES_STATUTS, STATUTS_SPC } from '../model/DemandeSubventionPc';

interface Props {
    demande: DemandeSubventionPc;
    /** Le profil métier peut accepter, valider ou rejeter depuis la fiche. */
    peutTraiter?: boolean;
    onAccepter?: (demande: DemandeSubventionPc) => void;
    onValider?: (demande: DemandeSubventionPc) => void;
    onRejeter?: (demande: DemandeSubventionPc) => void;
    onClose: () => void;
}

const formaterDate = (valeur?: string) => {
    if (!valeur) return '—';
    const d = new Date(valeur);
    return isNaN(d.getTime()) ? valeur : d.toLocaleString('fr-FR');
};

/**
 * Circuit métier (SubventionPcBackOfficeService) : un dossier déposé, renvoyé après
 * rescan ou retourné par la DAF est d'abord accepté (il passe à SELECTIONNE),
 * puis validé (VALIDE). Le rejet reste possible à ces deux étapes.
 */
const A_ACCEPTER = [STATUTS_SPC.ENVOYE, STATUTS_SPC.RESCAN, STATUTS_SPC.RETOUR_DAF];
const A_VALIDER = [STATUTS_SPC.SELECTIONNE];

const ModalDetailSubventionPc: React.FC<Props> = ({
                                                      demande, peutTraiter, onAccepter, onValider, onRejeter, onClose,
                                                  }) => {
    const [historique, setHistorique] = useState<HistoriqueDemandeSubventionPc[]>([]);
    const [chargement, setChargement] = useState(true);

    /* Fiche incident : chargement en cours de l'ouverture du fichier */
    const [ouvertureFiche, setOuvertureFiche] = useState(false);

    useEffect(() => {
        let annule = false;
        SubventionPcApi.getHistorique(demande.id)
            .then((res) => { if (!annule) setHistorique(res.data); })
            .catch(() => { if (!annule) setHistorique([]); })
            .finally(() => { if (!annule) setChargement(false); });
        return () => { annule = true; };
    }, [demande.id]);

    const ouvrirDocument = async (type: 'facture' | 'attestation') => {
        try {
            const res = await SubventionPcApi.telechargerDocument(demande.id, type);
            const url = URL.createObjectURL(new Blob([res.data], { type: res.headers['content-type'] }));
            window.open(url, '_blank');
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch {
            alert("Le document n'a pas pu être ouvert.");
        }
    };

    /** Ouvre la fiche incident / le reçu de paiement dans un nouvel onglet. */
    const ouvrirFicheIncident = async () => {
        setOuvertureFiche(true);
        try {
            const res = await SubventionPcApi.getJustifPaiement(demande.id);
            const url = URL.createObjectURL(new Blob([res.data], { type: res.headers['content-type'] }));
            window.open(url, '_blank');
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch {
            alert("La fiche incident n'a pas pu être ouverte.");
        } finally {
            setOuvertureFiche(false);
        }
    };

    const statut = demande.dernierStatut as any;
    const peutAccepter = Boolean(peutTraiter) && A_ACCEPTER.includes(statut);
    const peutValider = Boolean(peutTraiter) && A_VALIDER.includes(statut);

    return (
        <div className="spc-modal-overlay" onClick={onClose}>
            <div className="spc-modal spc-modal-large" onClick={(e) => e.stopPropagation()}>
                <div className="spc-modal-header">
                    <h3><BiFile /> Dossier {demande.numeroDossier}</h3>
                    <button className="spc-modal-close" onClick={onClose}>&times;</button>
                </div>

                <div className="spc-modal-body">
                    <div className="spc-detail-grille">
                        <section className="spc-detail-bloc">
                            <h4><BiUser /> Adhérent</h4>
                            <dl>
                                <dt>Matricule</dt><dd>{demande.matricule ?? '—'}</dd>
                                <dt>Nom et prénom</dt>
                                <dd>{`${demande.nomAdherent ?? ''} ${demande.prenomAdherent ?? ''}`.trim() || '—'}</dd>
                                <dt>Catégorie</dt><dd>{demande.actifRetraite ?? '—'}</dd>
                                <dt>Direction</dt><dd>{demande.direction ?? '—'}</dd>
                                <dt>Lieu de travail</dt><dd>{demande.lieuTravail ?? '—'}</dd>
                                <dt>Région</dt><dd>{demande.region ?? '—'}</dd>
                                <dt>Échelle</dt><dd>{demande.echelle ?? '—'}</dd>
                                <dt>E-mail</dt><dd>{demande.email ?? '—'}</dd>
                                <dt>Téléphone</dt><dd>{demande.telephone ?? '—'}</dd>
                                <dt>Adresse</dt><dd>{demande.adresse ?? '—'}</dd>
                                <dt>RIB</dt><dd className="spc-mono">{demande.rib ?? '—'}</dd>
                            </dl>
                        </section>

                        <section className="spc-detail-bloc">
                            <h4>Enfant bénéficiaire</h4>
                            <dl>
                                <dt>Nom et prénom</dt>
                                <dd>{`${demande.nomEnfant ?? ''} ${demande.prenomEnfant ?? ''}`.trim() || '—'}</dd>
                                <dt>Date de naissance</dt><dd>{demande.dateNaissanceEnfant ?? '—'}</dd>
                                <dt>Âge</dt><dd>{demande.ageEnfant ?? '—'} ans</dd>
                                <dt>Code Massar</dt><dd className="spc-mono">{demande.codeMassar ?? '—'}</dd>
                            </dl>

                            <h4>Demande</h4>
                            <dl>
                                <dt>Numéro de dossier</dt><dd>{demande.numeroDossier ?? '—'}</dd>
                                <dt>Date de création</dt><dd>{formaterDate(demande.dateCreation)}</dd>
                                <dt>Montant</dt><dd>{demande.montant ?? 0} Dhs</dd>
                                <dt>Statut</dt>
                                <dd>
                                    <span className={`spc-badge spc-badge-${(demande.dernierStatut ?? '').toLowerCase()}`}>
                                        {LIBELLES_STATUTS[demande.dernierStatut ?? ''] ?? demande.dernierStatut}
                                    </span>
                                </dd>
                                {demande.motif && (<><dt>Motif</dt><dd>{demande.motif}</dd></>)}
                                {demande.refOv && (<><dt>Référence OV</dt><dd>{demande.refOv}</dd></>)}
                            </dl>
                        </section>
                    </div>

                    <section className="spc-detail-bloc">
                        <h4><BiFile /> Pièces justificatives</h4>
                        <div className="spc-documents">
                            <button className="spc-btn spc-btn-secondaire"
                                    disabled={!demande.scanFacture}
                                    onClick={() => ouvrirDocument('facture')}>
                                <BiDownload /> Facture d'achat
                            </button>
                            <button className="spc-btn spc-btn-secondaire"
                                    disabled={!demande.scanAttestationScolarite}
                                    onClick={() => ouvrirDocument('attestation')}>
                                <BiDownload /> Attestation de scolarité
                            </button>

                            {/* Fiche incident : affichée seulement si une fiche a été déposée */}
                            {demande.justifPaiement && (
                                <button className="spc-btn spc-btn-succes"
                                        disabled={ouvertureFiche}
                                        onClick={ouvrirFicheIncident}>
                                    <BiDownload /> {ouvertureFiche
                                        ? 'Chargement…'
                                        : 'Fiche incident / reçu de paiement'}
                                </button>
                            )}
                        </div>
                    </section>

                    <section className="spc-detail-bloc">
                        <h4><BiHistory /> Historique</h4>
                        {chargement ? (
                            <p className="spc-vide">Chargement…</p>
                        ) : historique.length === 0 ? (
                            <p className="spc-vide">Aucun mouvement enregistré.</p>
                        ) : (
                            <table className="spc-table spc-table-compacte">
                                <thead>
                                <tr><th>Date</th><th>Statut</th><th>Motif</th><th>Utilisateur</th></tr>
                                </thead>
                                <tbody>
                                {historique.map((h) => (
                                    <tr key={h.id}>
                                        <td>{formaterDate(h.dateAction)}</td>
                                        <td>{LIBELLES_STATUTS[h.statut ?? ''] ?? h.statut}</td>
                                        <td>{h.motif ?? '—'}</td>
                                        <td>{h.utilisateur ?? '—'}</td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        )}
                    </section>
                </div>

                <div className="spc-modal-footer">
                    <button className="spc-btn spc-btn-secondaire" onClick={onClose}>Fermer</button>

                    {(peutAccepter || peutValider) && (
                        <button className="spc-btn spc-btn-danger"
                                onClick={() => onRejeter?.(demande)}>
                            <BiXCircle /> Rejeter
                        </button>
                    )}
                    {peutAccepter && (
                        <button className="spc-btn spc-btn-primaire"
                                onClick={() => onAccepter?.(demande)}>
                            <BiCheck /> Accepter
                        </button>
                    )}
                    {peutValider && (
                        <button className="spc-btn spc-btn-primaire"
                                onClick={() => onValider?.(demande)}>
                            <BiCheckCircle /> Valider
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ModalDetailSubventionPc;