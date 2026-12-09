import React, { useState } from 'react';

const STATUS_OPTIONS = [
    { value: 'all', label: 'Tous les statuts' },
    { value: 'ENVOYE', label: 'Envoyé' },
    { value: 'REJETE_POUR_SCAN', label: 'Rejeté pour nouveau scan' },
    { value: 'RESCAN', label: 'Rescan reçu' },
    { value: 'SELECTIONNE', label: 'Sélectionné' },
    { value: 'CONFIRMATION_CMR', label: 'Confirmation CMR en cours' },
    { value: 'VALIDE_METIER', label: 'Validé métier' },
    { value: 'ENVOI_DAF', label: 'Envoi DAF' },
    { value: 'VISE_DAF', label: 'Visé DAF' },
    { value: 'VIRE', label: 'Viré' },
    { value: 'REJETE', label: 'Rejeté' },
];

const PretRequestsPage: React.FC = () => {
    const [q, setQ] = useState('');
    const [status, setStatus] = useState('all');

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <h2>Demandes de prêt & don</h2>
                    <p>
                        File d’instruction métier, suivi synchronisé avec l’adhérent, vérification CMR et validation
                        financière DAF.
                    </p>
                </div>
            </div>

            <div className="pret-table-wrap">
                <div className="pret-toolbar">
                    <div className="pret-field" style={{ flex: '1 1 240px' }}>
                        <label>Rechercher un dossier</label>
                        <input
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="N° dossier, nom, matricule…"
                        />
                    </div>
                    <div className="pret-field" style={{ minWidth: 220 }}>
                        <label>Statut du dossier</label>
                        <select value={status} onChange={(e) => setStatus(e.target.value)}>
                            {STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="pret-table-scroll">
                    <table className="pret-table">
                        <thead>
                            <tr>
                                <th>Dossier</th>
                                <th>Prestation</th>
                                <th>Adhérent</th>
                                <th>Montant</th>
                                <th>Statut Back-Office</th>
                                <th>Statut vu par l’Adhérent</th>
                                <th>Responsable</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td colSpan={8}>
                                    <div className="pret-empty">
                                        <strong>Aucune demande de prêt déposée</strong>
                                        Les dossiers soumis par les adhérents s’afficheront automatiquement dans cette
                                        file.
                                    </div>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default PretRequestsPage;
