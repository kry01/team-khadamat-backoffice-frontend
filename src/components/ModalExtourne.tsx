import React, { useState } from 'react';
import { Modal } from 'react-bootstrap';

interface ModalExtourneProps {
  show: boolean;
  numeroDossier?: string;
  onClose: () => void;
  onConfirm: (motif: string, justificatif: File) => Promise<void>;
}

const TYPES_AUTORISES = ['application/pdf', 'image/jpeg', 'image/png'];
const TAILLE_MAX = 5 * 1024 * 1024; // 5 Mo

const ModalExtourne: React.FC<ModalExtourneProps> = ({ show, numeroDossier, onClose, onConfirm }) => {
  const [confirme, setConfirme] = useState(false);
  const [motif, setMotif] = useState('');
  const [fichier, setFichier] = useState<File | null>(null);
  const [erreurFichier, setErreurFichier] = useState('');
  const [loading, setLoading] = useState(false);

  const reset = () => {
    setConfirme(false);
    setMotif('');
    setFichier(null);
    setErreurFichier('');
    setLoading(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setErreurFichier('');
    if (f) {
      if (!TYPES_AUTORISES.includes(f.type)) {
        setErreurFichier('Format non autorisé (PDF, JPG ou PNG uniquement)');
        setFichier(null);
        return;
      }
      if (f.size > TAILLE_MAX) {
        setErreurFichier('Le fichier dépasse 5 Mo');
        setFichier(null);
        return;
      }
    }
    setFichier(f);
  };

  const canSubmit = confirme && motif.trim().length > 0 && !!fichier && !loading;

  const handleSubmit = async () => {
    if (!canSubmit || !fichier) return;
    setLoading(true);
    try {
      await onConfirm(motif.trim(), fichier);
      reset();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal show={show} onHide={handleClose} centered>
      <Modal.Header closeButton>
        <Modal.Title>Extourner le virement</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p>Dossier : <strong>{numeroDossier}</strong></p>

        <div className="mb-3">
          <label className="form-label">Raison de l'extourne <span className="text-danger">*</span></label>
          <textarea
            className="form-control"
            rows={3}
            maxLength={1000}
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
          />
        </div>

        <div className="mb-3">
          <label className="form-label">Justificatif (PDF, JPG, PNG – 5 Mo max) <span className="text-danger">*</span></label>
          <input type="file" className="form-control" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileChange} />
          {erreurFichier && <small className="text-danger">{erreurFichier}</small>}
        </div>

        <div className="form-check">
          <input
            id="confirmExtourne"
            type="checkbox"
            className="form-check-input"
            checked={confirme}
            onChange={(e) => setConfirme(e.target.checked)}
          />
          <label htmlFor="confirmExtourne" className="form-check-label">
            Je confirme vouloir extourner le virement de ce dossier
          </label>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <button className="btn btn-secondary" onClick={handleClose} disabled={loading}>Annuler</button>
        <button className="btn btn-primary" onClick={handleSubmit} disabled={!canSubmit}>
          {loading ? 'Extourne en cours...' : 'Extourner'}
        </button>
      </Modal.Footer>
    </Modal>
  );
};

export default ModalExtourne;