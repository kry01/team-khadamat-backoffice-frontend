// ModalJustifPaiement.tsx
import React, { useState } from 'react';
import { BiMoney, BiFile } from 'react-icons/bi';
import type { DossierEstivageEte } from '../model/DossierEstivageEte';


interface ModalJustifPaiementProps {
    dossier: DossierEstivageEte;
    onClose: () => void;
    onConfirm: (fichier: File) => void;
}

const ModalJustifPaiement: React.FC<ModalJustifPaiementProps> = ({ dossier, onClose, onConfirm }) => {
    const [fichier, setFichier] = useState<File | null>(null);
    const [fichierErreur, setFichierErreur] = useState('');

    const handleFichierChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        setFichierErreur('');
        if (!file) return;

        const typesAcceptes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
        if (!typesAcceptes.includes(file.type)) {
            setFichierErreur('Seuls les fichiers PDF, JPG et PNG sont acceptés.');
            setFichier(null);
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setFichierErreur('La taille du fichier ne doit pas dépasser 5 Mo.');
            setFichier(null);
            return;
        }
        setFichier(file);
    };

    const isFormValid = () => {
        if (!fichier) return false;
        return true;
    };

    const handleConfirm = () => {
        if (!isFormValid() || !fichier) return;
        onConfirm(fichier);
    };

    return (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <div className="modal-dialog modal-dialog-centered modal-lg">
                <div className="modal-content">

                    {/* Header */}
                    <div className="modal-header bg-success text-white">
                        <h5 className="modal-title">
                            <BiMoney className="me-2" />
                            Fiche incident / Justificatif de paiement
                        </h5>
                        <button type="button" className="btn-close btn-close-white" onClick={onClose} />
                    </div>

                    <div className="modal-body">

                        {/* Infos dossier */}
                        <div className="alert alert-warning py-2">
                            <strong>Dossier :</strong> {dossier.numeroDossier} &nbsp;|&nbsp;
                            <strong>Matricule :</strong> {dossier.matricule} &nbsp;|&nbsp;
                            <strong>Nom :</strong> {dossier.nomPrenom}
                        </div>

                        {/* Justificatif existant */}
                        {dossier.justifPaiement && (
                            <div className="alert alert-info py-2 d-flex justify-content-between align-items-center">
                                <span>Un justificatif existe déjà pour ce dossier.</span>

                                <a
                                    href={dossier.justifPaiement}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn btn-sm btn-primary d-flex align-items-center"
                                >
                                    <BiFile className="me-1" />
                                    Voir le justificatif
                                </a>
                            </div>
                        )}

                        {/* --- Upload fichier --- */}
                        <div className="mb-3">
                            <label className="form-label fw-bold">
                                Reçu de virement <span className="text-danger">*</span>
                                <small className="text-muted fw-normal ms-2">(PDF, JPG ou PNG — max 5 Mo)</small>
                            </label>
                            <input
                                type="file"
                                className={`form-control ${fichierErreur ? 'is-invalid' : fichier ? 'is-valid' : ''}`}
                                accept=".pdf,.jpg,.jpeg,.png"
                                onChange={handleFichierChange}
                            />
                            {fichierErreur && (
                                <div className="invalid-feedback">{fichierErreur}</div>
                            )}
                            {fichier && !fichierErreur && (
                                <div className="valid-feedback d-block">
                                    ✓ Fichier sélectionné : <strong>{fichier.name}</strong> ({(fichier.size / 1024).toFixed(1)} Ko)
                                </div>
                            )}
                        </div>

                    </div>

                    {/* Footer */}
                    <div className="modal-footer">
                        <button className="btn btn-secondary" onClick={onClose}>
                            Annuler
                        </button>
                        <button
                            className="btn btn-success"
                            onClick={handleConfirm}
                            disabled={!isFormValid()}
                        >
                            Enregistrer le justificatif
                        </button>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default ModalJustifPaiement;