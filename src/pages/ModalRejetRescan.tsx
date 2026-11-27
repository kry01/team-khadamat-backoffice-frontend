import React, { useState } from 'react';
import { BiX } from 'react-icons/bi';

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

interface ModalRejetRescanProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (motif: string) => Promise<void> | void;
}

const ModalRejetRescan: React.FC<ModalRejetRescanProps> = ({ isOpen, onClose, onConfirm }) => {
  const [motifSelectionne, setMotifSelectionne] = useState('');
  const [motifAutre, setMotifAutre] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoiEnCours, setEnvoiEnCours] = useState(false);

  if (!isOpen) return null;

  const reinitialiser = () => {
    setMotifSelectionne('');
    setMotifAutre('');
    setErreur('');
  };

  const fermer = () => {
    reinitialiser();
    onClose();
  };

  const handleConfirmer = async () => {
    const motifFinal = motifSelectionne === 'AUTRE'
      ? motifAutre.trim()
      : motifSelectionne;

    if (!motifFinal) {
      setErreur('Veuillez sélectionner ou saisir un motif de rejet.');
      return;
    }

    setErreur('');
    setEnvoiEnCours(true);
    try {
      await onConfirm(motifFinal);
      reinitialiser();
    } finally {
      setEnvoiEnCours(false);
    }
  };

  return (
    <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">Motif du rejet pour rescan</h5>
            <button type="button" className="btn-close" onClick={fermer}></button>
          </div>

          <div className="modal-body">
            <p className="text-muted small mb-3">
              Sélectionnez le motif du rejet. L'adhérent en sera notifié.
            </p>

            {motifsPredefinis.map((motif) => (
              <div className="form-check mb-2" key={motif}>
                <input
                  className="form-check-input"
                  type="radio"
                  name="motifRejet"
                  id={`motif-${motif}`}
                  value={motif}
                  checked={motifSelectionne === motif}
                  onChange={(e) => setMotifSelectionne(e.target.value)}
                />
                <label className="form-check-label" htmlFor={`motif-${motif}`}>
                  {motif}
                </label>
              </div>
            ))}

            <div className="form-check mb-2">
              <input
                className="form-check-input"
                type="radio"
                name="motifRejet"
                id="motif-autre"
                value="AUTRE"
                checked={motifSelectionne === 'AUTRE'}
                onChange={(e) => setMotifSelectionne(e.target.value)}
              />
              <label className="form-check-label" htmlFor="motif-autre">
                Autre (préciser)
              </label>
            </div>

            {motifSelectionne === 'AUTRE' && (
              <textarea
                className="form-control mt-2"
                rows={3}
                placeholder="Précisez le motif du rejet..."
                value={motifAutre}
                onChange={(e) => setMotifAutre(e.target.value)}
              />
            )}

            {erreur && <div className="text-danger small mt-2">{erreur}</div>}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline-secondary" onClick={fermer} disabled={envoiEnCours}>
              Annuler
            </button>
            <button type="button" className="btn btn-danger" onClick={handleConfirmer} disabled={envoiEnCours}>
              {envoiEnCours ? (
                <><span className="spinner-border spinner-border-sm me-2"></span>Envoi...</>
              ) : 'Confirmer le rejet'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ModalRejetRescan;
