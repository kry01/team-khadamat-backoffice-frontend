import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { extractPretError, pretDemandeApi } from '../../api/pret/pretApi';
import type { BoDemandeListItem } from '../../model/pret/pretTypes';
import { formatDateFr, formatDh } from '../../components/pret/pretInputUtils';
import { PretIcon } from '../../components/pret/PretIcon';
import { usePretToast } from '../../components/pret/PretToast';

const STATUS_OPTIONS = [
    { value: 'all', label: 'Tous les statuts' },
    { value: 'ENVOYE', label: 'Envoyé' },
    { value: 'REJETE_RESCAN', label: 'Rejeté pour nouveau scan' },
    { value: 'RESCAN', label: 'Rescan reçu' },
    { value: 'SELECTIONNE', label: 'Sélectionné' },
    { value: 'CONFIRMATION_EN_COURS', label: 'Confirmation CMR en cours' },
    { value: 'CONFIRMATION_VALIDEE', label: 'Confirmation CMR validée' },
    { value: 'VALIDE', label: 'Validé métier' },
    { value: 'ENVOI_DAF', label: 'Envoi DAF' },
    { value: 'RETOUR_DAF', label: 'Retour DAF' },
    { value: 'VISE', label: 'Visé DAF' },
    { value: 'VIRE', label: 'Viré' },
    { value: 'REJETE_METIER', label: 'Rejeté par le métier' },
    { value: 'DESISTE', label: 'Désisté' },
];

const ROLE_LABELS: Record<string, string> = {
    ADHERENT: 'Adhérent',
    CASE_MANAGER: 'Gestionnaire métier',
    BUSINESS_SUPERVISOR: 'Responsable métier',
    CMR: 'Partenaire CMR',
    DAF_VALIDATOR: 'Validateur DAF',
};

const PretRequestsPage: React.FC = () => {
    const navigate = useNavigate();
    const toast = usePretToast();
    const [q, setQ] = useState('');
    const [status, setStatus] = useState('all');
    const [items, setItems] = useState<BoDemandeListItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await pretDemandeApi.list(q, status);
            setItems(data);
        } catch (err) {
            setError(extractPretError(err));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            load();
        }, 200);
        return () => clearTimeout(timer);
    }, [q, status]);

    const handleExportExcel = async () => {
        if (exporting) return;
        setExporting(true);
        try {
            const rows = await pretDemandeApi.exportAll(q, status);
            if (!rows || rows.length === 0) {
                toast.warning('Aucune demande', 'Aucune demande ne correspond aux filtres actuels.');
                return;
            }
            const ws = XLSX.utils.json_to_sheet(rows);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Demandes');
            const today = new Date().toISOString().slice(0, 10);
            XLSX.writeFile(wb, `export-demandes-pret-${today}.xlsx`);
            toast.success('Export terminé', `${rows.length} demande${rows.length > 1 ? 's' : ''} exportée${rows.length > 1 ? 's' : ''}.`);
        } catch (err) {
            toast.error('Export impossible', extractPretError(err));
        } finally {
            setExporting(false);
        }
    };

    const badgeClass = (kind?: string) => {
        if (kind === 'success') return 'success';
        if (kind === 'warning') return 'warning';
        if (kind === 'danger') return 'danger';
        return 'navy';
    };

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <h2>Demandes de prêt & don ({items.length})</h2>
                    <p>
                        File d’instruction métier, suivi synchronisé avec l’adhérent, vérification CMR et validation
                        financière DAF.
                    </p>
                </div>
                <div className="pret-actions">
                    <button
                        type="button"
                        className="pret-btn navy small"
                        onClick={handleExportExcel}
                        disabled={loading || exporting || items.length === 0}
                    >
                        <PretIcon name="download" size={14} />{' '}
                        {exporting ? 'Export en cours…' : 'Exporter Excel'}
                    </button>
                    <button type="button" className="pret-btn secondary small" onClick={load} disabled={loading}>
                        <PretIcon name="restore" size={14} /> Actualiser
                    </button>
                </div>
            </div>

            {error && <div className="pret-alert danger">{error}</div>}

            <div className="pret-table-wrap">
                <div className="pret-toolbar">
                    <div className="pret-field" style={{ flex: '1 1 240px' }}>
                        <label>Rechercher un dossier</label>
                        <input
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="N° dossier, nom, matricule, prestation…"
                        />
                    </div>
                    <div className="pret-field" style={{ minWidth: 230 }}>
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
                            {loading ? (
                                <tr>
                                    <td colSpan={8}>
                                        <div className="pret-empty">Chargement des dossiers…</div>
                                    </td>
                                </tr>
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan={8}>
                                        <div className="pret-empty">
                                            <strong>Aucune demande de prêt déposée</strong>
                                            Les dossiers soumis par les adhérents s’afficheront automatiquement dans
                                            cette file.
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                items.map((item) => (
                                    <tr key={item.id}>
                                        <td>
                                            <strong>{item.dossierNumber}</strong>
                                            <span className="pret-sub">{formatDateFr(item.submittedDate)}</span>
                                        </td>
                                        <td>
                                            <strong>{item.prestationLabel}</strong>
                                            <span className="pret-sub">{item.campaignTitle || item.prestationCode}</span>
                                        </td>
                                        <td>
                                            <strong>{item.memberName}</strong>
                                            <span className="pret-sub">
                                                PPR {item.memberMatricule || '—'} · {item.memberGrade || '—'}
                                            </span>
                                        </td>
                                        <td>
                                            <strong>{formatDh(item.requestedAmount)}</strong>
                                            <span className="pret-sub">
                                                {item.instalments && item.instalments > 0
                                                    ? `${item.instalments} éch.`
                                                    : 'Don'}
                                            </span>
                                        </td>
                                        <td>
                                            <span className={`pret-badge ${badgeClass(item.badgeKind)}`}>
                                                {item.backofficeLabel}
                                            </span>
                                        </td>
                                        <td>
                                            <span className="pret-badge">{item.frontofficeLabel}</span>
                                        </td>
                                        <td>{ROLE_LABELS[item.responsibleRole] || item.responsibleRole}</td>
                                        <td>
                                            <button
                                                type="button"
                                                className="pret-btn small navy"
                                                onClick={() => navigate(`/backoffice/pret/demandes/${item.id}`)}
                                            >
                                                Traiter
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default PretRequestsPage;
