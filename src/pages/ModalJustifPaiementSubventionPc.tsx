// ModalJustifPaiementSubventionPc.tsx
import React, { useState } from 'react';
import { BiMoney } from 'react-icons/bi';
import type { DemandeSubventionPc } from '../model/DemandeSubventionPc';

interface Props {
    demande: DemandeSubventionPc;
    onClose: () => void;
    onConfirm: (fichier: File) => Promise<void>;
}

const TYPES_ACCEPTES = ['application/pdf', 'image/jpeg', 'image/png'];
const TAILLE_MAX = 5 * 1024 * 1024;

const ModalJustifPaiementSubventionPc: React.FC<Props> = ({ demande, onClose, onConfirm }) => {
    const [fichier, setFichier] = useState<File | null>(null);
    const [erreur, setErreur] = useState('');
    const [envoi, setEnvoi] = useState(false);

    const choisirFichier = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        setErreur('');
        setFichier(null);
        if (!file) return;

        if (!TYPES_ACCEPTES.includes(file.type)) {
            setErreur('Seuls les fichiers PDF, JPG et PNG sont acceptés.');
            return;
        }
        if (file.size > TAILLE_MAX) {
            setErreur('La taille du fichier ne doit pas dépasser 5 Mo.');
            return;
        }
        setFichier(file);
    };

    const confirmer = async () => {
        if (!fichier) return;
        setEnvoi(true);
        try {
            await onConfirm(fichier);
        } finally {
            setEnvoi(false);
        }
    };

    return (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <div className="modal-dialog modal-dialog-centered modal-lg">
                <div className="modal-content">
                    <div className="modal-header bg-success text-white">
                        <h5 className="modal-title">
                            <BiMoney className="me-2" />
                            Fiche incident / Justificatif de paiement
                        </h5>
                        <button type="button" className="btn-close btn-close-white"
                                onClick={onClose} disabled={envoi} />
                    </div>

                    <div className="modal-body">
                        <div className="alert alert-warning py-2">
                            <strong>Dossier :</strong> {demande.numeroDossier} &nbsp;|&nbsp;
                            <strong>Matricule :</strong> {demande.matricule} &nbsp;|&nbsp;
                            <strong>Adhérent :</strong> {`${demande.nomAdherent ?? ''} ${demande.prenomAdherent ?? ''}`.trim()}
                        </div>

                        <label className="form-label fw-bold">
                            Fiche incident ou reçu de paiement <span className="text-danger">*</span>
                            <small className="text-muted fw-normal ms-2">(PDF, JPG ou PNG — max 5 Mo)</small>
                        </label>
                        <input
                            type="file"
                            className={`form-control ${erreur ? 'is-invalid' : fichier ? 'is-valid' : ''}`}
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={choisirFichier}
                            disabled={envoi}
                        />
                        {erreur && <div className="invalid-feedback">{erreur}</div>}
                        {fichier && !erreur && (
                            <div className="valid-feedback d-block">
                                ✓ Fichier sélectionné : <strong>{fichier.name}</strong> ({(fichier.size / 1024).toFixed(1)} Ko)
                            </div>
                        )}
                    </div>

                    <div className="modal-footer">
                        <button className="btn btn-secondary" onClick={onClose} disabled={envoi}>
                            Annuler
                        </button>
                        <button className="btn btn-success" onClick={confirmer} disabled={!fichier || envoi}>
                            {envoi ? (
                                <><span className="spinner-border spinner-border-sm me-2" />Envoi…</>
                            ) : 'Enregistrer'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ModalJustifPaiementSubventionPc;