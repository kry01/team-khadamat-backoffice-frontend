// ModalRejet.tsx
import React, { useState } from 'react';
import { BiXCircle } from 'react-icons/bi';
import type { DossierEstivageEte } from '../model/DossierEstivageEte';

type TypeRejet = 'REJETE_AVANT_SELECTION' | 'REJETE_ADHERENT' | 'REJET_SANS_BENEFICE' | 'REJET_AVEC_BENEFICE' | 'REJET_DEFINITIF';

interface ModalRejetProps {
  dossier: DossierEstivageEte;
  onClose: () => void;
  onConfirm: (motif: string, typeRejet: TypeRejet, fichier?: File) => void;
}

const ModalRejet: React.FC<ModalRejetProps> = ({ dossier, onClose, onConfirm }) => {
  const [motif, setMotif] = useState('');
  const [autreMotif, setAutreMotif] = useState('');
  const [typeRejet, setTypeRejet] = useState<TypeRejet>('REJETE_AVANT_SELECTION');
  const [fichier, setFichier] = useState<File | null>(null);
  const [fichierErreur, setFichierErreur] = useState('');

  const motifsPredefinis = [
    'Absence des identifiants fiscaux',
    'Période non spécifiée',
    'Document incomplet',
    'Document illisible',
    'Non-concordance entre le justificatif de paiement et la facture',
    'Facture non conforme aux normes',
    'Absence de cachet',
    'Devise non précisée',
  ];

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
    const motifFinal = motif === 'Autre' ? autreMotif : motif;
    if (!motifFinal) return false;

    if (typeRejet === 'REJETE_AVANT_SELECTION' && dossier.dernierStatut !== 'ENVOYE') return false;

    if (typeRejet === 'REJET_SANS_BENEFICE') {
      if (dossier.dernierStatut !== 'SELECTIONNE') return false;  // statut requis
      if (!fichier) return false;                                  // fichier requis
    }

    if (typeRejet === 'REJET_AVEC_BENEFICE') {
      if (dossier.dernierStatut !== 'PAYE') return false;  // statut requis
      if (!fichier) return false;                           // fichier requis
    }

    return true;
  };

  const handleConfirm = () => {
    if (!isFormValid()) return;
    const motifFinal = motif === 'Autre' ? autreMotif : motif;
    onConfirm(motifFinal, typeRejet, fichier ?? undefined);
  };

  const typesRejet: { value: TypeRejet; label: string; description: string; color: string }[] = [
    {
      value: 'REJETE_AVANT_SELECTION',
      label: 'Rejet avant sélection',
      description: 'Rejet effectué avant l\'étape de sélection.',
      color: 'danger',
    },
    {
      value: 'REJETE_ADHERENT',
      label: "Annulation à l'initiative de l'adhérent",
      description: "L'adhérent a demandé à annuler sa propre demande.",
      color: 'warning',
    },
    {
      value: 'REJET_SANS_BENEFICE',
      label: 'Rejet sans bénéfice',
      description: 'Rejet effectué sans attribution de bénéfice.',
      color: 'secondary',
    },
    {
      value: 'REJET_AVEC_BENEFICE',
      label: 'Rejet avec bénéfice',
      description: 'Rejet effectué avec attribution de bénéfice.',
      color: 'success',
    },
     {
      value: 'REJET_DEFINITIF',
      label: 'Rejet définitif',
      description: 'Rejet effectué de manière définitive.',
      color: 'dark',
    },
  ];

  return (
    <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div className="modal-content">

          {/* Header */}
          <div className="modal-header bg-danger text-white">
            <h5 className="modal-title">
              <BiXCircle className="me-2" />
              Rejet du dossier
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

            {/* --- Type de rejet (radio) --- */}
            <div className="mb-4">
              <label className="form-label fw-bold">Type de rejet *</label>
              <div className="d-flex flex-column gap-2">
                {typesRejet.map(({ value, label, description, color }) => (
                  <div
                    key={value}
                    className={`border rounded p-3 cursor-pointer ${typeRejet === value ? `border-${color} bg-${color} bg-opacity-10` : 'border-secondary'
                      }`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setTypeRejet(value)}
                  >
                    <div className="form-check mb-0">
                      <input
                        className="form-check-input"
                        type="radio"
                        name="typeRejet"
                        id={`radio_${value}`}
                        value={value}
                        checked={typeRejet === value}
                        onChange={() => setTypeRejet(value)}
                      />
                      <label
                        className="form-check-label fw-semibold"
                        htmlFor={`radio_${value}`}
                        style={{ cursor: 'pointer' }}
                      >
                        {label}
                      </label>
                      <small className="text-muted d-block ms-0 mt-1">{description}</small>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* --- Motif du rejet --- */}
            <div className="mb-3">
              <label className="form-label fw-bold">Motif du rejet *</label>
              <select
                className="form-select mb-2"
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
              >
                <option value="">— Sélectionner un motif —</option>
                {motifsPredefinis.map((m, i) => (
                  <option key={i} value={m}>{m}</option>
                ))}
                <option value="Autre">Autre motif...</option>
              </select>

              {motif === 'Autre' && (
                <textarea
                  className="form-control"
                  rows={3}
                  placeholder="Décrivez le motif du rejet..."
                  value={autreMotif}
                  onChange={(e) => setAutreMotif(e.target.value)}
                />
              )}
            </div>

            {/* --- Upload fichier (uniquement pour REJET_SANS_BENEFICE) --- */}
            {(typeRejet === 'REJET_SANS_BENEFICE'|| typeRejet === 'REJET_AVEC_BENEFICE') && (
              <div className="mb-3">
                <label className="form-label fw-bold">
                  Justificatif <span className="text-danger">*</span>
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
            )}

          </div>

          {/* Footer */}
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={onClose}>
              Annuler
            </button>
            <button
              className="btn btn-danger"
              onClick={handleConfirm}
              disabled={!isFormValid()}
            >
              {typeRejet === 'REJETE_ADHERENT'
                ? "Confirmer l'annulation adhérent"
                : typeRejet === 'REJET_SANS_BENEFICE'
                  ? 'Confirmer le rejet sans bénéfice'
                  : typeRejet === 'REJET_AVEC_BENEFICE'
                    ? 'Confirmer le rejet avec bénéfice'
                    : typeRejet === 'REJETE_AVANT_SELECTION'
                      ? 'Confirmer le rejet avant sélection'
                      : typeRejet === 'REJET_DEFINITIF'
                        ? 'Confirmer le rejet définitif'
                        : 'Confirmer le rejet'}
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};

export default ModalRejet;