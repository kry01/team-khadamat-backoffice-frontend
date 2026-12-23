import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { extractPretError, pretDemandeApi, pretReferentielApi } from '../../api/pret/pretApi';
import type {
    BoBatchActionOption,
    BoDemandeFilterMetadata,
    BoDemandeListItem,
    PretReferentielItem,
} from '../../model/pret/pretTypes';
import { formatDateFr, formatDh } from '../../components/pret/pretInputUtils';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretModal } from '../../components/pret/PretModal';
import { usePretToast } from '../../components/pret/PretToast';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';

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

interface AggregatedBatchAction {
    action: BoBatchActionOption;
    eligibleItems: BoDemandeListItem[];
}

const PretRequestsPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const toast = usePretToast();
    const { access } = usePretAccess();

    // Applied filters (synced with URL query params so back-navigation preserves state)
    const hasSearched = searchParams.get('searched') === '1';
    const appliedQ = searchParams.get('q') || '';
    const appliedStatus = searchParams.get('status') || 'all';
    const appliedPrestation = searchParams.get('prestationId') || 'all';
    const appliedYear = searchParams.get('year') || 'all';

    // Toolbar draft inputs
    const [draftQ, setDraftQ] = useState(appliedQ);
    const [draftStatus, setDraftStatus] = useState(appliedStatus);
    const [draftPrestation, setDraftPrestation] = useState(appliedPrestation);
    const [draftYear, setDraftYear] = useState(appliedYear);

    const [meta, setMeta] = useState<BoDemandeFilterMetadata | null>(null);
    const [rejectionReasons, setRejectionReasons] = useState<PretReferentielItem[]>([]);

    const [items, setItems] = useState<BoDemandeListItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Multi-selection & grouped batch action state
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [pendingBatch, setPendingBatch] = useState<AggregatedBatchAction | null>(null);
    const [batchReasonCode, setBatchReasonCode] = useState('');
    const [batchComment, setBatchComment] = useState('');
    const [sendingBatch, setSendingBatch] = useState(false);

    // Sync draft fields if URL params change externally
    useEffect(() => {
        setDraftQ(appliedQ);
        setDraftStatus(appliedStatus);
        setDraftPrestation(appliedPrestation);
        setDraftYear(appliedYear);
    }, [appliedQ, appliedStatus, appliedPrestation, appliedYear]);

    // Load filter options (prestations in user's structure scope + years) & rejection reasons
    useEffect(() => {
        let mounted = true;
        Promise.all([
            pretDemandeApi.getFilters().catch(() => null),
            pretReferentielApi.getCatalog().catch(() => null),
        ]).then(([filterData, catalog]) => {
            if (!mounted) return;
            if (filterData) setMeta(filterData);
            if (catalog?.rejectionReasons) {
                setRejectionReasons(catalog.rejectionReasons.filter((r) => r.active));
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    const activePrestationId =
        appliedPrestation !== 'all' && !Number.isNaN(Number(appliedPrestation))
            ? Number(appliedPrestation)
            : null;
    const activeYear =
        appliedYear !== 'all' && !Number.isNaN(Number(appliedYear)) ? Number(appliedYear) : null;

    const selectedPrestationMeta = useMemo(
        () => (activePrestationId != null ? meta?.prestations.find((p) => p.id === activePrestationId) || null : null),
        [meta, activePrestationId]
    );

    const draftPrestationMeta = useMemo(
        () =>
            draftPrestation !== 'all'
                ? meta?.prestations.find((p) => String(p.id) === draftPrestation) || null
                : null,
        [meta, draftPrestation]
    );

    const yearOptions = useMemo(() => {
        if (!meta) return [];
        const combined = new Set<number>(meta.years);
        (draftPrestationMeta?.availableYears || []).forEach((y) => combined.add(y));
        return Array.from(combined).sort((a, b) => b - a);
    }, [meta, draftPrestationMeta]);

    const load = useCallback(async () => {
        if (!hasSearched) {
            setItems([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const data = await pretDemandeApi.list(appliedQ, appliedStatus, activePrestationId, activeYear);
            setItems(data);
        } catch (err) {
            setError(extractPretError(err));
        } finally {
            setLoading(false);
        }
    }, [hasSearched, appliedQ, appliedStatus, activePrestationId, activeYear]);

    useEffect(() => {
        load();
    }, [load]);

    const applyFilters = (next: { q: string; status: string; prestationId: string; year: string }) => {
        const params: Record<string, string> = { searched: '1' };
        if (next.q.trim()) params.q = next.q.trim();
        if (next.status && next.status !== 'all') params.status = next.status;
        if (next.prestationId && next.prestationId !== 'all') params.prestationId = next.prestationId;
        if (next.year && next.year !== 'all') params.year = next.year;
        setSelectedIds([]);
        setSearchParams(params);
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters({
            q: draftQ,
            status: draftStatus,
            prestationId: draftPrestation,
            year: draftYear,
        });
    };

    const handleResetFilters = () => {
        setDraftQ('');
        setDraftStatus('all');
        setDraftPrestation('all');
        setDraftYear('all');
        setSelectedIds([]);
        setSearchParams({});
    };

    const hasActiveFilter =
        hasSearched ||
        Boolean(appliedQ) ||
        appliedStatus !== 'all' ||
        appliedPrestation !== 'all' ||
        appliedYear !== 'all';

    // Rows on which the current user can perform at least one workflow action
    const actionableItems = useMemo(
        () => items.filter((it) => (it.availableActions?.length ?? 0) > 0),
        [items]
    );

    useEffect(() => {
        const allowedSet = new Set(actionableItems.map((it) => it.id));
        setSelectedIds((prev) => prev.filter((id) => allowedSet.has(id)));
    }, [actionableItems]);

    const allActionableSelected =
        actionableItems.length > 0 && actionableItems.every((it) => selectedIds.includes(it.id));

    const toggleSelectAll = () => {
        if (allActionableSelected) {
            setSelectedIds([]);
        } else {
            setSelectedIds(actionableItems.map((it) => it.id));
        }
    };

    const toggleSelectOne = (id: number) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const selectedItems = useMemo(
        () => items.filter((it) => selectedIds.includes(it.id)),
        [items, selectedIds]
    );

    const selectedTotalAmount = useMemo(
        () => selectedItems.reduce((sum, it) => sum + Number(it.requestedAmount || 0), 0),
        [selectedItems]
    );

    const selectedPrestationsCount = useMemo(
        () => new Set(selectedItems.map((it) => it.prestationId ?? it.prestationCode)).size,
        [selectedItems]
    );

    const aggregatedBatchActions = useMemo<AggregatedBatchAction[]>(() => {
        const byCode = new Map<string, AggregatedBatchAction>();
        for (const item of selectedItems) {
            for (const act of item.availableActions || []) {
                const key = act.actionCode.toUpperCase();
                const existing = byCode.get(key);
                if (existing) {
                    existing.eligibleItems.push(item);
                } else {
                    byCode.set(key, { action: act, eligibleItems: [item] });
                }
            }
        }
        return Array.from(byCode.values()).sort((a, b) => {
            const aNeg = isNegativeActionCode(a.action.actionCode) ? 1 : 0;
            const bNeg = isNegativeActionCode(b.action.actionCode) ? 1 : 0;
            if (aNeg !== bNeg) return aNeg - bNeg;
            return b.eligibleItems.length - a.eligibleItems.length;
        });
    }, [selectedItems]);

    const handleConfirmBatchTransition = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!pendingBatch || sendingBatch) return;
        const targetIds = pendingBatch.eligibleItems.map((it) => it.id);
        if (targetIds.length === 0) return;

        setSendingBatch(true);
        try {
            const res = await pretDemandeApi.batchTransition({
                demandeIds: targetIds,
                actionCode: pendingBatch.action.actionCode,
                reasonCode: batchReasonCode || undefined,
                comment: batchComment.trim() || undefined,
            });
            if (res.succeededCount > 0) {
                toast.success(
                    'Traitement groupé effectué',
                    `${res.succeededCount} dossier${res.succeededCount > 1 ? 's traités' : ' traité'} → « ${pendingBatch.action.targetBackofficeLabel} ».`
                );
            }
            if (res.errors && res.errors.length > 0) {
                toast.warning(
                    'Certains dossiers n’ont pas pu être traités',
                    res.errors.slice(0, 3).join(' · ')
                );
            }
            setPendingBatch(null);
            setBatchReasonCode('');
            setBatchComment('');
            setSelectedIds([]);
            await load();
        } catch (err) {
            toast.error('Traitement groupé refusé', extractPretError(err));
        } finally {
            setSendingBatch(false);
        }
    };

    const handleExportExcel = async () => {
        if (exporting) return;
        setExporting(true);
        try {
            const rows = await pretDemandeApi.exportAll(appliedQ, appliedStatus, activePrestationId, activeYear);
            if (!rows || rows.length === 0) {
                toast.warning('Aucune demande', 'Aucune demande ne correspond aux filtres actuels.');
                return;
            }
            const ws = XLSX.utils.json_to_sheet(rows);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Demandes');
            const codeSlug = selectedPrestationMeta?.code
                ? selectedPrestationMeta.code.toLowerCase().replace(/[^a-z0-9_-]/g, '-')
                : 'toutes-prestations';
            const yearSlug = activeYear ? `-${activeYear}` : `-${new Date().toISOString().slice(0, 10)}`;
            XLSX.writeFile(wb, `demandes-${codeSlug}${yearSlug}.xlsx`);
            toast.success(
                'Export terminé',
                `${rows.length} demande${rows.length > 1 ? 's' : ''} exportée${rows.length > 1 ? 's' : ''}.`
            );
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

    const showCheckboxCol = actionableItems.length > 0;
    const totalCols = showCheckboxCol ? 9 : 8;

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <h2>
                            {selectedPrestationMeta ? selectedPrestationMeta.label : 'Demandes de prêt & don'} (
                            {items.length})
                        </h2>
                        {activeYear && <span className="pret-badge pink">Année {activeYear}</span>}
                        {access?.structureLabel && (
                            <span className="pret-badge navy">Structure : {access.structureLabel}</span>
                        )}
                        {access?.niveauIntervention && (
                            <span
                                className={`pret-badge ${
                                    access.niveauIntervention >= 2 ? 'success' : 'warning'
                                }`}
                            >
                                Niveau {access.niveauIntervention}
                                {access.niveauIntervention >= 2
                                    ? ' · Transmission DAF autorisée'
                                    : ' · Instruction individuelle'}
                            </span>
                        )}
                    </div>
                    <p>
                        File d’instruction métier, filtrage par prestation et année pour vos traitements groupés (envoi
                        DAF, visa financier, ordres de virement en masse).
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
                    <button
                        type="button"
                        className="pret-btn secondary small"
                        onClick={load}
                        disabled={loading || !hasSearched}
                    >
                        <PretIcon name="restore" size={14} /> Actualiser
                    </button>
                </div>
            </div>

            {error && <div className="pret-alert danger">{error}</div>}

            {/* BARRE DE TRAITEMENT GROUPÉ */}
            {selectedIds.length > 0 && (
                <div
                    className="pret-panel"
                    style={{
                        borderColor: 'var(--fos-navy, #025373)',
                        background: 'rgba(2, 83, 115, 0.04)',
                        padding: '14px 18px',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 12,
                            flexWrap: 'wrap',
                        }}
                    >
                        <div>
                            <strong style={{ color: 'var(--fos-navy, #025373)', fontSize: 14 }}>
                                {selectedIds.length} dossier{selectedIds.length > 1 ? 's sélectionnés' : ' sélectionné'}
                            </strong>
                            <span className="pret-sub" style={{ marginLeft: 10 }}>
                                Montant cumulé : <strong>{formatDh(selectedTotalAmount)}</strong>
                            </span>
                            {selectedPrestationsCount > 1 && (
                                <span
                                    className="pret-badge warning"
                                    style={{ marginLeft: 10 }}
                                    title="Sélectionnez une prestation dans le filtre ci-dessous pour traiter une seule prestation à la fois"
                                >
                                    {selectedPrestationsCount} prestations différentes
                                </span>
                            )}
                        </div>
                        <div className="pret-actions" style={{ flexWrap: 'wrap', gap: 8 }}>
                            {aggregatedBatchActions.map((group) => {
                                const isNeg = isNegativeActionCode(group.action.actionCode);
                                return (
                                    <button
                                        key={group.action.actionCode}
                                        type="button"
                                        className={`pret-btn small ${isNeg ? 'danger' : ''}`}
                                        disabled={sendingBatch}
                                        title={`Appliquer « ${group.action.actionLabel} » aux ${group.eligibleItems.length} dossier(s) éligible(s)`}
                                        onClick={() => {
                                            setPendingBatch(group);
                                            setBatchReasonCode('');
                                            setBatchComment('');
                                        }}
                                    >
                                        <PretIcon name={isNeg ? 'close' : 'check'} size={14} />{' '}
                                        {group.action.actionLabel} ({group.eligibleItems.length})
                                    </button>
                                );
                            })}
                            <button
                                type="button"
                                className="pret-btn small secondary"
                                onClick={() => setSelectedIds([])}
                            >
                                Désélectionner
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="pret-table-wrap">
                <form className="pret-toolbar" onSubmit={handleSearchSubmit} style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div className="pret-field" style={{ flex: '1 1 220px' }}>
                        <label htmlFor="pret-filter-q">Rechercher un dossier</label>
                        <input
                            id="pret-filter-q"
                            value={draftQ}
                            onChange={(e) => setDraftQ(e.target.value)}
                            placeholder="N° dossier, nom, matricule (PPR)…"
                        />
                    </div>

                    <div className="pret-field" style={{ minWidth: 230, flex: '1 1 220px' }}>
                        <label htmlFor="pret-filter-prestation">Prestation Prêt / Don</label>
                        <select
                            id="pret-filter-prestation"
                            value={draftPrestation}
                            onChange={(e) => setDraftPrestation(e.target.value)}
                        >
                            <option value="all">Toutes les prestations</option>
                            {(meta?.prestations || []).map((p) => (
                                <option key={p.id} value={String(p.id)}>
                                    {p.label} ({p.demandesCount})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="pret-field" style={{ minWidth: 150 }}>
                        <label htmlFor="pret-filter-year">Année concernée</label>
                        <select
                            id="pret-filter-year"
                            value={draftYear}
                            onChange={(e) => setDraftYear(e.target.value)}
                        >
                            <option value="all">Toutes les années</option>
                            {yearOptions.map((y) => (
                                <option key={y} value={String(y)}>
                                    {y}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="pret-field" style={{ minWidth: 200 }}>
                        <label htmlFor="pret-filter-status">Statut du dossier</label>
                        <select
                            id="pret-filter-status"
                            value={draftStatus}
                            onChange={(e) => setDraftStatus(e.target.value)}
                        >
                            {STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="pret-actions" style={{ gap: 8 }}>
                        <button type="submit" className="pret-btn small">
                            Rechercher
                        </button>
                        {hasActiveFilter && (
                            <button
                                type="button"
                                className="pret-btn small secondary"
                                onClick={handleResetFilters}
                            >
                                Réinitialiser
                            </button>
                        )}
                    </div>
                </form>

                <div className="pret-table-scroll">
                    <table className="pret-table">
                        <thead>
                            <tr>
                                {showCheckboxCol && (
                                    <th style={{ width: 42, textAlign: 'center' }}>
                                        <input
                                            type="checkbox"
                                            aria-label="Sélectionner tous les dossiers éligibles"
                                            checked={allActionableSelected}
                                            disabled={actionableItems.length === 0}
                                            onChange={toggleSelectAll}
                                        />
                                    </th>
                                )}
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
                                    <td colSpan={totalCols}>
                                        <div className="pret-empty">Chargement des dossiers…</div>
                                    </td>
                                </tr>
                            ) : !hasSearched ? (
                                <tr>
                                    <td colSpan={totalCols}>
                                        <div className="pret-empty">
                                            <strong>Sélectionnez vos critères puis cliquez sur « Rechercher »</strong>
                                            Choisissez une prestation, une année ou un statut ci-dessus pour afficher
                                            les dossiers correspondants.
                                        </div>
                                    </td>
                                </tr>
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan={totalCols}>
                                        <div className="pret-empty">
                                            <strong>Aucune demande de prêt trouvée</strong>
                                            {hasActiveFilter
                                                ? 'Aucun dossier ne correspond aux filtres sélectionnés (prestation, année, statut ou recherche).'
                                                : 'Les dossiers soumis par les adhérents s’afficheront automatiquement dans cette file.'}
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                items.map((item) => {
                                    const canSelectRow = (item.availableActions?.length ?? 0) > 0;
                                    return (
                                        <tr key={item.id}>
                                            {showCheckboxCol && (
                                                <td style={{ textAlign: 'center' }}>
                                                    <input
                                                        type="checkbox"
                                                        aria-label={`Sélectionner le dossier ${item.dossierNumber}`}
                                                        checked={selectedIds.includes(item.id)}
                                                        disabled={!canSelectRow}
                                                        title={
                                                            canSelectRow
                                                                ? 'Sélectionner pour traitement groupé'
                                                                : 'Aucune action groupée disponible pour votre profil à cette étape'
                                                        }
                                                        onChange={() => toggleSelectOne(item.id)}
                                                    />
                                                </td>
                                            )}
                                            <td>
                                                <strong>{item.dossierNumber}</strong>
                                                <span className="pret-sub">{formatDateFr(item.submittedDate)}</span>
                                            </td>
                                            <td>
                                                <strong>{item.prestationLabel}</strong>
                                                <span className="pret-sub">
                                                    {item.campaignTitle || item.prestationCode}
                                                </span>
                                                {item.structureLabel && (
                                                    <span
                                                        className="pret-badge"
                                                        style={{ marginTop: 4, display: 'inline-block', fontSize: 11 }}
                                                    >
                                                        {item.structureLabel}
                                                    </span>
                                                )}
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
                                                    onClick={() =>
                                                        navigate(`/backoffice/pret/demandes/${item.id}`, {
                                                            state: { returnSearch: location.search },
                                                        })
                                                    }
                                                >
                                                    Traiter
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MODALE DE CONFIRMATION TRAITEMENT GROUPÉ */}
            <PretModal
                open={Boolean(pendingBatch)}
                title={
                    pendingBatch
                        ? `${pendingBatch.action.actionLabel} — ${pendingBatch.eligibleItems.length} dossier${
                              pendingBatch.eligibleItems.length > 1 ? 's' : ''
                          }`
                        : ''
                }
                subtitle={
                    pendingBatch
                        ? `Les dossiers concernés passeront au statut « ${pendingBatch.action.targetBackofficeLabel} ».`
                        : undefined
                }
                size="md"
                onClose={() => !sendingBatch && setPendingBatch(null)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={sendingBatch}
                            onClick={() => setPendingBatch(null)}
                        >
                            Annuler
                        </button>
                        <button
                            type="submit"
                            form="pret-batch-action-form"
                            className={`pret-btn ${
                                pendingBatch && isNegativeActionCode(pendingBatch.action.actionCode) ? 'danger' : ''
                            }`}
                            disabled={sendingBatch}
                        >
                            <PretIcon name="check" size={15} />{' '}
                            {sendingBatch
                                ? 'Traitement en cours…'
                                : `Confirmer (${pendingBatch?.eligibleItems.length || 0})`}
                        </button>
                    </>
                }
            >
                {pendingBatch && (
                    <form id="pret-batch-action-form" onSubmit={handleConfirmBatchTransition} className="pret-stack">
                        <div className="pret-note">
                            <strong>
                                Dossiers concernés ({pendingBatch.eligibleItems.length}
                                {selectedItems.length > pendingBatch.eligibleItems.length
                                    ? ` sur ${selectedItems.length} sélectionnés`
                                    : ''}
                                ) :
                            </strong>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                                {pendingBatch.eligibleItems.map((it) => (
                                    <span key={it.id} className="pret-badge navy">
                                        {it.dossierNumber} · {it.memberName} ({formatDh(it.requestedAmount)})
                                    </span>
                                ))}
                            </div>
                            {selectedItems.length > pendingBatch.eligibleItems.length && (
                                <div style={{ marginTop: 8, fontSize: 12, color: 'var(--muted)' }}>
                                    Les autres dossiers sélectionnés ne sont pas à une étape compatible avec cette
                                    action et resteront inchangés.
                                </div>
                            )}
                        </div>

                        {pendingBatch.action.requiresReason && (
                            <div className="pret-field">
                                <label>Motif *</label>
                                {rejectionReasons.length > 0 ? (
                                    <select
                                        value={batchReasonCode}
                                        onChange={(e) => setBatchReasonCode(e.target.value)}
                                        required={!batchComment.trim()}
                                    >
                                        <option value="">— Sélectionner un motif —</option>
                                        {rejectionReasons.map((r) => (
                                            <option key={r.code} value={r.label}>
                                                {r.label}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        value={batchReasonCode}
                                        onChange={(e) => setBatchReasonCode(e.target.value)}
                                        placeholder="Saisissez le motif…"
                                        required={!batchComment.trim()}
                                    />
                                )}
                            </div>
                        )}

                        <div className="pret-field">
                            <label>
                                Commentaire / Bordereau{' '}
                                {pendingBatch.action.requiresComment ? '*' : '(optionnel)'}
                            </label>
                            <textarea
                                rows={3}
                                value={batchComment}
                                onChange={(e) => setBatchComment(e.target.value)}
                                placeholder="ex: Traitement groupé validé pour cette prestation."
                                maxLength={500}
                                required={pendingBatch.action.requiresComment && !batchReasonCode}
                            />
                        </div>
                    </form>
                )}
            </PretModal>
        </div>
    );
};

function isNegativeActionCode(actionCode?: string | null): boolean {
    if (!actionCode) return false;
    const u = actionCode.toUpperCase();
    return u.includes('REJET') || u.includes('RETOUR') || u.includes('RESCAN');
}

export default PretRequestsPage;
