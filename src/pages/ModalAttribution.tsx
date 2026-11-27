// ModalAttribution.tsx
import React, { useState } from 'react';
import { BiBuilding,  BiCheckCircle } from 'react-icons/bi';
import { type DossierEstivageEte } from '../model/DossierEstivageEte';

interface ModalAttributionProps {
  dossier: DossierEstivageEte;
  centres: any[];
  onClose: () => void;
  onConfirm: (centreId: number, periode?: string) => void;
}

const ModalAttribution: React.FC<ModalAttributionProps> = ({
  dossier,
  centres,
  onClose,
  onConfirm
}) => {
  const [selectedCentreId, setSelectedCentreId] = useState<number | ''>('');
  const [selectedPeriode, setSelectedPeriode] = useState('');

  // Filtrer les centres disponibles
  const centresDisponibles = centres.filter(c => c.disponible);

  // Périodes disponibles
  const periodes = [
    '1ère quinzaine - Juillet',
    '2ème quinzaine - Juillet',
    '1ère quinzaine - Août',
    '2ème quinzaine - Août',
    '1ère quinzaine - Septembre',
    '2ème quinzaine - Septembre'
  ];

  const handleConfirm = () => {
    if (selectedCentreId) {
      onConfirm(Number(selectedCentreId), selectedPeriode);
    }
  };

  // Trier les choix de l'adhérent par priorité
  const choixTries = dossier.choix 
    ? [...dossier.choix].sort((a, b) => a.numeroPriorite! - b.numeroPriorite!)
    : [];

  return (
    <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
      <div className="modal-dialog modal-lg modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header bg-success text-white">
            <h5 className="modal-title">
              <BiBuilding className="me-2" />
              Attribution d'un centre
            </h5>
            <button type="button" className="btn-close btn-close-white" onClick={onClose}></button>
          </div>
          <div className="modal-body">
            {/* Informations dossier */}
            <div className="alert alert-info">
              <div className="row">
                <div className="col-md-6">
                  <strong>Dossier:</strong> {dossier.numeroDossier}
                </div>
                {/* <div className="col-md-6">
                  <strong>Adhérent:</strong> {dossier.adherent?.nom_prenom_adherent || dossier.nom_prenom_adherent}
                </div> */}
                <div className="col-md-6 mt-2">
                  <strong>Score:</strong> {dossier.score?.toFixed(2)} points
                </div>
                <div className="col-md-6 mt-2">
                  <strong>Âge:</strong> {dossier.age?.toFixed(1)} ans
                </div>
              </div>
            </div>

            {/* Choix de l'adhérent */}
            {choixTries.length > 0 && (
              <div className="mb-4">
                <h6>Choix de l'adhérent (par ordre de priorité)</h6>
                <div className="table-responsive">
                  <table className="table table-sm table-bordered">
                    <thead className="table-light">
                      <tr>
                        <th>Priorité</th>
                        <th>Centre</th>
                        <th>Ville</th>
                        <th>Disponibilité</th>
                      </tr>
                    </thead>
                    <tbody>
                      {choixTries.map(choix => {
                        const centre = centres.find(c => c.id === choix.centre?.id);
                        return (
                          <tr key={choix.id}>
                            <td className="text-center">
                              <span className="badge bg-primary">#{choix.numeroPriorite}</span>
                            </td>
                            <td>{choix.centre?.nom}</td>
                            <td>{choix.centre?.ville}</td>
                            <td>
                              {centre?.disponible ? (
                                <span className="badge bg-success">Disponible</span>
                              ) : (
                                <span className="badge bg-danger">Indisponible</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Formulaire d'attribution */}
            <div className="row">
              <div className="col-md-12">
                <label className="form-label">Centre à attribuer *</label>
                <select 
                  className="form-select mb-3"
                  value={selectedCentreId}
                  onChange={(e) => setSelectedCentreId(e.target.value ? Number(e.target.value) : '')}
                  required
                >
                  <option value="">Sélectionner un centre</option>
                  {centresDisponibles.map(centre => (
                    <option key={centre.id} value={centre.id}>
                      {centre.nom} - {centre.ville} (Capacité: {centre.capaciteMax})
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-12">
                <label className="form-label">Période (optionnel)</label>
                <select 
                  className="form-select"
                  value={selectedPeriode}
                  onChange={(e) => setSelectedPeriode(e.target.value)}
                >
                  <option value="">Sélectionner une période</option>
                  {periodes.map((periode, index) => (
                    <option key={index} value={periode}>{periode}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Recommandation d'attribution */}
            {choixTries.length > 0 && (
              <div className="mt-4 p-3 bg-light rounded">
                <h6 className="text-primary">
                  <BiCheckCircle className="me-2" />
                  Recommandation
                </h6>
                {choixTries.some(c => {
                  const centre = centres.find(ctr => ctr.id === c.centre?.id);
                  return centre?.disponible;
                }) ? (
                  <p className="mb-0">
                    👍 Un des choix de l'adhérent est disponible. 
                    Priorité recommandée: #{choixTries.find(c => {
                      const centre = centres.find(ctr => ctr.id === c.centre?.id);
                      return centre?.disponible;
                    })?.numeroPriorite}
                  </p>
                ) : (
                  <p className="mb-0 text-warning">
                    ⚠️ Aucun des choix de l'adhérent n'est disponible.
                    Vous pouvez attribuer un centre différent.
                  </p>
                )}
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={onClose}>
              Annuler
            </button>
            <button 
              className="btn btn-success" 
              onClick={handleConfirm}
              disabled={!selectedCentreId}
            >
              Confirmer l'attribution
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ModalAttribution;