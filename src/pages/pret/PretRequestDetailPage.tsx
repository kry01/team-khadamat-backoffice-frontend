import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { extractPretError, pretDemandeApi, pretReferentielApi } from '../../api/pret/pretApi';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretModal } from '../../components/pret/PretModal';
import { usePretToast } from '../../components/pret/PretToast';
import { formatDateFr, formatDateTimeFr, formatDh } from '../../components/pret/pretInputUtils';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type {
    BoAvailableTransition,
    BoDemandeDetail,
    BoWorkflowStage,
    PretReferentielItem,
} from '../../model/pret/pretTypes';

const ROLE_LABELS: Record<string, string> = {
    ADHERENT: 'Adhérent',
    CASE_MANAGER: 'Gestionnaire métier',
    BUSINESS_SUPERVISOR: 'Responsable métier',
    CMR: 'Partenaire CMR',
    DAF_VALIDATOR: 'Validateur DAF',
};

const PretRequestDetailPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const returnSearch = (location.state as { returnSearch?: string } | null)?.returnSearch || '';
    const backToRequestsUrl = `/backoffice/pret/demandes${returnSearch}`;
    const toast = usePretToast();
    const { hasPermission } = usePretAccess();

    const showFinancial = hasPermission('request:view:financial');
    const showMember = hasPermission('request:view:member');
    const showNotary = hasPermission('request:view:notary');
    const showCustomFields = hasPermission('request:view:custom_fields');
    const showDocuments = hasPermission('request:view:documents');
    const showAmortization = hasPermission('request:view:amortization');
    const showEligibility = hasPermission('request:view:eligibility');
    const showHistory = hasPermission('request:view:history');

    const [detail, setDetail] = useState<BoDemandeDetail | null>(null);
    const [rejectionReasons, setRejectionReasons] = useState<PretReferentielItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [pendingTransition, setPendingTransition] = useState<BoAvailableTransition | null>(null);
    const [reasonCode, setReasonCode] = useState('');
    const [comment, setComment] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const [notaryRibInput, setNotaryRibInput] = useState('');
    const [notarySurnameInput, setNotarySurnameInput] = useState('');
    const [notaryGivenNameInput, setNotaryGivenNameInput] = useState('');
    const [notaryPhoneInput, setNotaryPhoneInput] = useState('');
    const [savingNotary, setSavingNotary] = useState(false);

    const syncNotaryInputs = (d: BoDemandeDetail) => {
        setNotaryRibInput(d.notaryRib || '');
        setNotarySurnameInput(d.notarySurname || '');
        setNotaryGivenNameInput(d.notaryGivenName || '');
        setNotaryPhoneInput(d.notaryPhone || '');
    };

    const load = async () => {
        if (!id) return;
        setLoading(true);
        setError(null);
        try {
            const [d, ref] = await Promise.all([
                pretDemandeApi.getById(Number(id)),
                pretReferentielApi.getCatalog().catch(() => null),
            ]);
            setDetail(d);
            syncNotaryInputs(d);
            if (ref) setRejectionReasons(ref.rejectionReasons.filter((r) => r.active));
        } catch (err) {
            setError(extractPretError(err));
        } finally {
            setLoading(false);
        }
    };

    const handleExportAmortizationPdf = () => {
        if (!detail) return;
        const isContract = Boolean(detail.contract);
        const rows = detail.contract ? detail.contract.schedule : detail.previewSchedule || [];
        if (rows.length === 0) return;

        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const summary = detail.summary;
        const title = isContract
            ? `Tableau d'amortissement — Contrat ${detail.contract!.contractNumber}`
            : `Tableau d'amortissement prévisionnel — ${summary.dossierNumber}`;

        doc.setFontSize(14);
        doc.setTextColor(2, 83, 115);
        doc.text('FOS-MEF · Module Prêts & Dons', 14, 16);

        doc.setFontSize(11);
        doc.setTextColor(21, 55, 72);
        doc.text(title, 14, 24);

        doc.setFontSize(9.5);
        doc.setTextColor(92, 112, 124);
        doc.text(
            `Adhérent : ${summary.memberName} (PPR : ${summary.memberMatricule || '—'})   |   Prestation : ${summary.prestationLabel}`,
            14,
            31
        );
        doc.text(
            `Montant demandé : ${formatDh(summary.requestedAmount)}   |   Net à virer : ${formatDh(summary.netDisbursed)}   |   Échéances : ${rows.length}`,
            14,
            37
        );

        const head = isContract
            ? [['#', "Date d'échéance", 'Échéance', 'Capital', 'Charges', 'Capital restant', 'Statut']]
            : [['#', 'Date estimée', 'Échéance', 'Capital', 'Intérêts', 'Capital restant']];

        const body = rows.map((line) =>
            isContract
                ? [
                      `#${line.number}`,
                      line.dueDate || '—',
                      formatDh(line.amount),
                      formatDh(line.principal),
                      formatDh(line.charges),
                      formatDh(line.remainingBalance),
                      line.status || '—',
                  ]
                : [
                      `#${line.number}`,
                      line.dueDate || '—',
                      formatDh(line.amount),
                      formatDh(line.principal),
                      formatDh(line.charges),
                      formatDh(line.remainingBalance),
                  ]
        );

        autoTable(doc, {
            startY: 43,
            head,
            body,
            theme: 'grid',
            headStyles: { fillColor: [2, 83, 115], textColor: 255, fontSize: 8.5 },
            bodyStyles: { fontSize: 8.5, textColor: [21, 55, 72] },
            alternateRowStyles: { fillColor: [245, 248, 250] },
            margin: { left: 14, right: 14 },
        });

        const fileName = `tableau-amortissement-${summary.dossierNumber || summary.id}.pdf`;
        doc.save(fileName);
    };

    const handleExportAmortizationExcel = () => {
        if (!detail) return;
        const isContract = Boolean(detail.contract);
        const rows = detail.contract ? detail.contract.schedule : detail.previewSchedule || [];
        if (rows.length === 0) return;

        const summary = detail.summary;
        const sheetData = rows.map((line) =>
            isContract
                ? {
                      'N°': line.number,
                      "Date d'échéance": line.dueDate || '',
                      'Échéance (DH)': Number(line.amount ?? 0),
                      'Capital (DH)': Number(line.principal ?? 0),
                      'Charges (DH)': Number(line.charges ?? 0),
                      'Capital restant (DH)': Number(line.remainingBalance ?? 0),
                      Statut: line.status || '',
                  }
                : {
                      'N°': line.number,
                      'Date estimée': line.dueDate || '',
                      'Échéance (DH)': Number(line.amount ?? 0),
                      'Capital (DH)': Number(line.principal ?? 0),
                      'Intérêts (DH)': Number(line.charges ?? 0),
                      'Capital restant (DH)': Number(line.remainingBalance ?? 0),
                  }
        );

        const ws = XLSX.utils.json_to_sheet(sheetData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Amortissement');
        XLSX.writeFile(wb, `tableau-amortissement-${summary.dossierNumber || summary.id}.xlsx`);
    };

    const handleSaveNotary = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!detail || savingNotary) return;
        const cleanRib = notaryRibInput.replace(/\s+/g, '');
        if (!/^\d{24}$/.test(cleanRib)) {
            toast.warning('RIB invalide', 'Le RIB du notaire doit contenir exactement 24 chiffres.');
            return;
        }
        setSavingNotary(true);
        try {
            const updated = await pretDemandeApi.updateNotary(detail.summary.id, {
                notaryRib: cleanRib,
                notarySurname: notarySurnameInput.trim(),
                notaryGivenName: notaryGivenNameInput.trim(),
                notaryPhone: notaryPhoneInput.trim(),
            });
            setDetail(updated);
            syncNotaryInputs(updated);
            toast.success('RIB du notaire enregistré', 'Les coordonnées bancaires du notaire ont été mises à jour.');
        } catch (err) {
            toast.error('Enregistrement impossible', extractPretError(err));
        } finally {
            setSavingNotary(false);
        }
    };

    useEffect(() => {
        load();
    }, [id]);

    const handleConfirmTransition = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!detail || !pendingTransition || submitting) return;
        setSubmitting(true);
        try {
            const updated = await pretDemandeApi.executeTransition(detail.summary.id, {
                actionCode: pendingTransition.actionCode,
                reasonCode: reasonCode || undefined,
                comment: comment.trim() || undefined,
            });
            setDetail(updated);
            toast.success(
                'Statut mis à jour',
                `Le dossier ${updated.summary.dossierNumber} est maintenant « ${updated.summary.backofficeLabel} ».`
            );
            setPendingTransition(null);
            setReasonCode('');
            setComment('');
        } catch (err) {
            toast.error('Transition refusée', extractPretError(err));
        } finally {
            setSubmitting(false);
        }
    };

    const badgeClass = (kind?: string) => {
        if (kind === 'success') return 'success';
        if (kind === 'warning') return 'warning';
        if (kind === 'danger') return 'danger';
        return 'navy';
    };

    if (loading) {
        return <div className="pret-empty">Chargement du dossier…</div>;
    }
    if (error || !detail) {
        return (
            <div className="pret-stack">
                <div className="pret-alert danger">{error || 'Dossier introuvable.'}</div>
                <div>
                    <button
                        type="button"
                        className="pret-btn secondary"
                        onClick={() => navigate(backToRequestsUrl)}
                    >
                        <PretIcon name="back" size={14} /> Retour aux demandes
                    </button>
                </div>
            </div>
        );
    }

    const s = detail.summary;
    const isNegativeAction = (t: BoAvailableTransition) =>
        t.actionCode.includes('REJET') || t.actionCode.includes('RETOUR');
    const rescanTransition = detail.availableTransitions.find(
        (t) =>
            t.allowedForCurrentUser &&
            (t.actionCode.toUpperCase().includes('RESCAN') ||
                t.targetStateCode.toUpperCase().includes('RESCAN'))
    );

    const customEntries = Object.entries(detail.customParameters || {});

    return (
        <div className="pret-stack" style={{ gap: 18 }}>
            {/* Top FOS Navy Banner */}
            <div className="pret-editor-banner">
                <div>
                    <button
                        type="button"
                        className="pret-editor-back"
                        style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer' }}
                        onClick={() => navigate(backToRequestsUrl)}
                    >
                        <PretIcon name="back" size={14} /> Retour à la file des demandes
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <h2 style={{ margin: 0 }}>{s.dossierNumber}</h2>
                        <span className={`pret-badge ${badgeClass(s.badgeKind)}`}>{s.backofficeLabel}</span>
                        <span
                            className="pret-badge"
                            style={{ background: 'rgba(255,255,255,0.16)', color: '#fff' }}
                        >
                            Vu adhérent : {s.frontofficeLabel}
                        </span>
                        {s.structureLabel && (
                            <span
                                className="pret-badge"
                                style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }}
                            >
                                Structure : {s.structureLabel}
                            </span>
                        )}
                    </div>
                    <small style={{ display: 'block', marginTop: 6 }}>
                        {s.prestationLabel}
                        {s.campaignTitle ? ` · ${s.campaignTitle}` : ''} · Déposé le {formatDateFr(s.submittedDate)}
                    </small>
                </div>

                {/* Dynamic workflow action buttons */}
                <div className="pret-actions" style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {detail.availableTransitions.length === 0 ? (
                        <span
                            className="pret-badge"
                            style={{
                                background: 'rgba(255,255,255,0.16)',
                                color: '#fff',
                                padding: '6px 12px',
                                fontSize: 12.5,
                            }}
                        >
                            {s.finalState
                                ? 'Dossier clôturé (statut final)'
                                : 'En attente d’action (autre rôle ou adhérent)'}
                        </span>
                    ) : (
                        detail.availableTransitions.map((t) => (
                            <button
                                key={t.actionCode}
                                type="button"
                                className={`pret-btn ${isNegativeAction(t) ? 'danger' : ''}`}
                                disabled={!t.allowedForCurrentUser}
                                title={
                                    t.allowedForCurrentUser
                                        ? `Passer vers « ${t.targetBackofficeLabel} »`
                                        : t.targetStateCode?.toUpperCase() === 'ENVOI_DAF' ||
                                          t.actionCode?.toUpperCase().includes('ENVOYER_DAF') ||
                                          t.actionCode?.toUpperCase().includes('RENVOYER_DAF')
                                        ? 'Réservé aux gestionnaires métier de Niveau 2 (transmission DAF)'
                                        : `Permission requise : ${t.requiredPermission}`
                                }
                                onClick={() => {
                                    setPendingTransition(t);
                                    setReasonCode('');
                                    setComment('');
                                }}
                            >
                                <PretIcon name={isNegativeAction(t) ? 'close' : 'check'} size={14} />{' '}
                                {t.actionLabel}
                            </button>
                        ))
                    )}
                </div>
            </div>

            {/* 1. Visual Workflow Progress Bar */}
            {detail.workflowStages && detail.workflowStages.length > 0 && (
                <div className="pret-panel">
                    <div className="pret-panel-head" style={{ marginBottom: 14 }}>
                        <div>
                            <h3 className="pret-panel-title" style={{ margin: 0 }}>
                                Avancement du workflow
                            </h3>
                            <span className="pret-sub">
                                Étape actuelle : <strong>{s.backofficeLabel}</strong> · Responsable :{' '}
                                <strong>{ROLE_LABELS[s.responsibleRole] || s.responsibleRole}</strong>
                            </span>
                        </div>
                        <span className={`pret-badge ${badgeClass(s.badgeKind)}`}>
                            {s.finalState ? 'Statut final' : 'En cours de circuit'}
                        </span>
                    </div>
                    <div
                            style={{
                                display: 'flex',
                                alignItems: 'stretch',
                                gap: 10,
                                overflowX: 'auto',
                                padding: '6px 2px 4px',
                            }}
                        >
                            {detail.workflowStages.map((stage: BoWorkflowStage, idx: number) => {
                                const isDone = stage.progressState === 'DONE';
                                const isCurrent = stage.progressState === 'CURRENT';
                                const isDanger = stage.badgeKind === 'danger';
                                const isWarning = stage.badgeKind === 'warning';

                                const borderColor = isCurrent
                                    ? isDanger
                                        ? '#c62828'
                                        : isWarning
                                        ? '#c87a00'
                                        : 'var(--fos-pink)'
                                    : isDone
                                    ? 'var(--success)'
                                    : 'var(--line)';

                                const bgColor = isCurrent
                                    ? isDanger
                                        ? '#fef1f1'
                                        : isWarning
                                        ? '#fff8eb'
                                        : '#fdf2f8'
                                    : isDone
                                    ? '#eefaf3'
                                    : '#f8fafc';

                                const circleBg = isCurrent
                                    ? isDanger
                                        ? '#c62828'
                                        : isWarning
                                        ? '#c87a00'
                                        : 'var(--fos-pink)'
                                    : isDone
                                    ? 'var(--success)'
                                    : '#cbd5e1';

                                return (
                                    <React.Fragment key={stage.code}>
                                        <div
                                            style={{
                                                flex: '1 0 150px',
                                                border: `1.5px solid ${borderColor}`,
                                                background: bgColor,
                                                borderRadius: 12,
                                                padding: '12px 14px',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: 6,
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                                                <span
                                                    style={{
                                                        width: 24,
                                                        height: 24,
                                                        borderRadius: '50%',
                                                        background: circleBg,
                                                        color: '#fff',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontSize: 12,
                                                        fontWeight: 700,
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    {isDone ? '✓' : idx + 1}
                                                </span>
                                                <strong
                                                    style={{
                                                        fontSize: 13.5,
                                                        color: isCurrent ? 'var(--fos-navy)' : '#334155',
                                                        lineHeight: 1.25,
                                                    }}
                                                >
                                                    {stage.backofficeLabel}
                                                </strong>
                                            </div>
                                            <div style={{ fontSize: 12, color: 'var(--muted)', paddingLeft: 33 }}>
                                                {ROLE_LABELS[stage.responsibleRole] || stage.responsibleRole}
                                            </div>
                                        </div>
                                        {idx < detail.workflowStages.length - 1 && (
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    color: isDone ? 'var(--success)' : '#94a3b8',
                                                    fontWeight: 700,
                                                    fontSize: 16,
                                                    flexShrink: 0,
                                                }}
                                            >
                                                →
                                            </div>
                                        )}
                                    </React.Fragment>
                                );
                            })}
                        </div>
                </div>
            )}

            {/* 2. Synthèse financière (Full-width columned section) */}
            {showFinancial && (
            <div className="pret-panel">
                <div className="pret-panel-head" style={{ marginBottom: 14 }}>
                    <h3 className="pret-panel-title" style={{ margin: 0 }}>
                        Synthèse financière
                    </h3>
                </div>
                <div className="pret-detail-kpis">
                        <div className="pret-detail-kpi">
                            <span className="pret-detail-kpi-label">Montant demandé</span>
                            <span className="pret-detail-kpi-val" style={{ color: 'var(--fos-pink)' }}>
                                {formatDh(s.requestedAmount)}
                            </span>
                        </div>
                        <div className="pret-detail-kpi">
                            <span className="pret-detail-kpi-label">Net à virer</span>
                            <span className="pret-detail-kpi-val" style={{ color: 'var(--success)' }}>
                                {formatDh(s.netDisbursed)}
                            </span>
                        </div>
                        <div className="pret-detail-kpi">
                            <span className="pret-detail-kpi-label">Échéances</span>
                            <span className="pret-detail-kpi-val" style={{ fontSize: 16 }}>
                                {s.instalments && s.instalments > 0
                                    ? `${formatDh(s.instalmentAmount)} × ${s.instalments}`
                                    : 'Aucun remboursement'}
                            </span>
                            <small className="pret-sub">
                                {s.instalments && s.instalments > 0
                                    ? `Prélèvement : ${detail.repaymentMode || 'PRIME'}`
                                    : 'Prestation de type Don'}
                            </small>
                        </div>
                        <div className="pret-detail-kpi">
                            <span className="pret-detail-kpi-label">Frais &amp; Assurance</span>
                            <span className="pret-detail-kpi-val" style={{ fontSize: 16 }}>
                                {formatDh(detail.processingFee || 0)} / {formatDh(detail.insuranceAmount || 0)}
                            </span>
                            <small className="pret-sub">Frais dossier / Assurance</small>
                        </div>
                    </div>
            </div>
            )}

            {/* 3. Adhérent & Coordonnées (Full-width columned section) */}
            {showMember && (
            <div className="pret-panel">
                <div className="pret-panel-head" style={{ marginBottom: 14 }}>
                    <h3 className="pret-panel-title" style={{ margin: 0 }}>
                        Adhérent &amp; Coordonnées
                    </h3>
                    <span className="pret-badge navy">
                        {detail.memberPopulation === 'RETIRED' ? 'Retraité' : 'Actif'} · {s.memberGrade || '—'}
                    </span>
                </div>
                <div className="pret-detail-meta-grid">
                        <div className="pret-detail-meta-item">
                            <small>Nom complet</small>
                            <strong>{s.memberName}</strong>
                        </div>
                        <div className="pret-detail-meta-item">
                            <small>Matricule (PPR) / CIN</small>
                            <strong>
                                {s.memberMatricule || '—'} · {detail.memberCin || '—'}
                            </strong>
                        </div>
                        <div className="pret-detail-meta-item">
                            <small>Statut &amp; Échelle</small>
                            <strong>
                                {detail.memberPopulation === 'RETIRED' ? 'Retraité' : 'Actif'} · {s.memberGrade || '—'}
                            </strong>
                        </div>
                        <div className="pret-detail-meta-item">
                            <small>RIB (capture dossier)</small>
                            <strong style={{ fontFamily: 'monospace', letterSpacing: '0.02em' }}>
                                {detail.ribSnapshot || '—'}
                            </strong>
                        </div>
                        <div className="pret-detail-meta-item">
                            <small>Adresse e-mail</small>
                            <strong>{detail.memberEmail || '—'}</strong>
                        </div>
                        <div className="pret-detail-meta-item">
                            <small>Téléphone (GSM)</small>
                            <strong>{detail.memberGsm || '—'}</strong>
                        </div>
                    </div>
            </div>
            )}

            {/* 3b. Coordonnées & RIB du notaire (Saisie Gestionnaire Métier) */}
            {showNotary &&
                ((detail.notaryRibPhase && detail.notaryRibPhase !== 'NONE') ||
                    detail.notaryRib ||
                    detail.notarySurname) && (
                <div className="pret-panel">
                    <div className="pret-panel-head" style={{ marginBottom: 14 }}>
                        <div>
                            <h3 className="pret-panel-title" style={{ margin: 0 }}>
                                Coordonnées &amp; RIB du notaire
                            </h3>
                            <span className="pret-sub">
                                {detail.notaryRibPhase === 'COMPLEMENT'
                                    ? 'Phase configurée : saisie du RIB lors de la phase de complément du dossier (documents physiques).'
                                    : 'Phase configurée : saisie du RIB dès la création de la demande (d’après le scan joint par l’adhérent).'}
                            </span>
                        </div>
                        <span
                            className={`pret-badge ${
                                detail.notaryRib && /^\d{24}$/.test(detail.notaryRib) ? 'success' : 'warning'
                            }`}
                        >
                            {detail.notaryRib && /^\d{24}$/.test(detail.notaryRib)
                                ? 'RIB notaire renseigné'
                                : 'RIB notaire à saisir'}
                        </span>
                    </div>

                    {detail.canEditNotaryRib ? (
                        <form onSubmit={handleSaveNotary} className="pret-stack" style={{ gap: 12 }}>
                            <div className="pret-formgrid">
                                <div className="pret-field">
                                    <label>RIB du notaire (24 chiffres) *</label>
                                    <input
                                        maxLength={24}
                                        placeholder="24 chiffres sans espaces"
                                        style={{ fontFamily: 'monospace', letterSpacing: '0.04em' }}
                                        value={notaryRibInput}
                                        onChange={(e) => setNotaryRibInput(e.target.value.replace(/[^0-9]/g, ''))}
                                    />
                                    <span className="pret-format-hint">{notaryRibInput.length} / 24 chiffres</span>
                                </div>
                                <div className="pret-field">
                                    <label>Nom du notaire</label>
                                    <input
                                        value={notarySurnameInput}
                                        onChange={(e) => setNotarySurnameInput(e.target.value)}
                                    />
                                </div>
                                <div className="pret-field">
                                    <label>Prénom du notaire</label>
                                    <input
                                        value={notaryGivenNameInput}
                                        onChange={(e) => setNotaryGivenNameInput(e.target.value)}
                                    />
                                </div>
                                <div className="pret-field">
                                    <label>Téléphone du notaire</label>
                                    <input
                                        value={notaryPhoneInput}
                                        onChange={(e) => setNotaryPhoneInput(e.target.value)}
                                    />
                                </div>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                <button
                                    type="submit"
                                    className="pret-btn small"
                                    disabled={savingNotary || notaryRibInput.length !== 24}
                                >
                                    <PretIcon name="check" size={14} />{' '}
                                    {savingNotary ? 'Enregistrement…' : 'Enregistrer le RIB du notaire'}
                                </button>
                            </div>
                        </form>
                    ) : (
                        <div className="pret-detail-meta-grid">
                            <div className="pret-detail-meta-item">
                                <small>RIB du notaire</small>
                                <strong style={{ fontFamily: 'monospace', letterSpacing: '0.02em' }}>
                                    {detail.notaryRib || 'Non renseigné'}
                                </strong>
                            </div>
                            <div className="pret-detail-meta-item">
                                <small>Notaire</small>
                                <strong>
                                    {[detail.notaryGivenName, detail.notarySurname].filter(Boolean).join(' ') || '—'}
                                </strong>
                            </div>
                            <div className="pret-detail-meta-item">
                                <small>Téléphone</small>
                                <strong>{detail.notaryPhone || '—'}</strong>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* 4. Informations saisies par l'adhérent (Full-width columned section) */}
            {showCustomFields && (
            <div className="pret-panel">
                <div className="pret-panel-head" style={{ marginBottom: 14 }}>
                    <h3 className="pret-panel-title" style={{ margin: 0 }}>
                        Informations saisies par l’adhérent ({customEntries.length + (detail.purpose ? 1 : 0)})
                    </h3>
                </div>
                {customEntries.length === 0 && !detail.purpose ? (
                        <div className="pret-empty" style={{ padding: '18px 14px' }}>
                            Aucun champ personnalisé saisi pour ce dossier.
                        </div>
                    ) : (
                        <div className="pret-detail-meta-grid">
                            {detail.purpose && (
                                <div className="pret-detail-meta-item">
                                    <small>Motif / Objet</small>
                                    <strong>{detail.purpose}</strong>
                                </div>
                            )}
                            {customEntries.map(([k, v]) => (
                                <div key={k} className="pret-detail-meta-item">
                                    <small>{k}</small>
                                    <strong>{v}</strong>
                                </div>
                            ))}
                        </div>
                    )}
            </div>
            )}

            {/* 5. Pièces justificatives*/}
            {showDocuments && (
            <div className="pret-panel">
                <div className="pret-panel-head" style={{ marginBottom: 14 }}>
                    <h3 className="pret-panel-title" style={{ margin: 0 }}>
                        Pièces justificatives
                    </h3>
                    {rescanTransition && (
                        <button
                            type="button"
                            className="pret-btn small danger"
                            onClick={() => {
                                setPendingTransition(rescanTransition);
                                setReasonCode('');
                                setComment('');
                            }}
                        >
                            <PretIcon name="restore" size={13} /> {rescanTransition.actionLabel}
                        </button>
                    )}
                </div>
                {detail.documents.length === 0 ? (
                        <div className="pret-empty" style={{ padding: '18px 14px' }}>
                            Aucune pièce justificative jointe à ce dossier.
                        </div>
                    ) : (
                        <div className="pret-stack" style={{ gap: 10 }}>
                            {detail.documents.map((doc) => (
                                <div key={doc.demandeDocumentId} className="pret-soft-block pret-spread">
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <strong>{doc.nature}</strong>
                                            {doc.latestVersionNumber && (
                                                <span className="pret-badge">v{doc.latestVersionNumber}</span>
                                            )}
                                        </div>
                                        <span className="pret-sub">{doc.latestFileName || 'Aucun fichier'}</span>
                                    </div>
                                    {doc.latestFileId && (
                                        <button
                                            type="button"
                                            className="pret-btn small navy"
                                            onClick={() =>
                                                pretDemandeApi.downloadFile(
                                                    doc.latestFileId!,
                                                    doc.latestFileName || undefined
                                                )
                                            }
                                        >
                                            <PretIcon name="eye" size={13} /> Voir / Ouvrir
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
            </div>
            )}

            {/* 6. Contrat & Échéancier when VIRE, or Tableau d'amortissement prévisionnel before VIRE */}
            {showAmortization && detail.contract ? (
                <div className="pret-panel">
                    <div className="pret-panel-head" style={{ marginBottom: 14 }}>
                        <h3 className="pret-panel-title" style={{ margin: 0 }}>
                            Contrat {detail.contract.contractNumber} &amp; Tableau d’amortissement (
                            {detail.contract.schedule.length} échéances)
                        </h3>
                        <div className="pret-actions">
                            <span className="pret-badge success">{detail.contract.status}</span>
                            <button
                                type="button"
                                className="pret-btn secondary small"
                                onClick={handleExportAmortizationExcel}
                            >
                                <PretIcon name="download" size={13} /> Excel
                            </button>
                            <button
                                type="button"
                                className="pret-btn navy small"
                                onClick={handleExportAmortizationPdf}
                            >
                                <PretIcon name="download" size={13} /> Télécharger PDF
                            </button>
                        </div>
                    </div>
                    <div className="pret-table-scroll" style={{ maxHeight: 340 }}>
                            <table className="pret-table pret-table-sticky">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Date d’échéance</th>
                                        <th>Échéance</th>
                                        <th>Capital</th>
                                        <th>Charges</th>
                                        <th>Capital restant</th>
                                        <th>Statut</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {detail.contract.schedule.map((line) => (
                                        <tr key={line.number}>
                                            <td>{line.number}</td>
                                            <td>{formatDateFr(line.dueDate)}</td>
                                            <td>
                                                <strong>{formatDh(line.amount)}</strong>
                                            </td>
                                            <td>{formatDh(line.principal)}</td>
                                            <td>{formatDh(line.charges)}</td>
                                            <td>{formatDh(line.remainingBalance)}</td>
                                            <td>
                                                <span className="pret-badge">{line.status}</span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                </div>
            ) : showAmortization && detail.previewSchedule && detail.previewSchedule.length > 0 ? (
                <div className="pret-panel">
                    <div className="pret-panel-head" style={{ marginBottom: 14 }}>
                        <h3 className="pret-panel-title" style={{ margin: 0 }}>
                            Tableau d’amortissement prévisionnel ({detail.previewSchedule.length} échéances)
                        </h3>
                        <div className="pret-actions">
                            <span className="pret-badge">Prévisionnel</span>
                            <button
                                type="button"
                                className="pret-btn secondary small"
                                onClick={handleExportAmortizationExcel}
                            >
                                <PretIcon name="download" size={13} /> Excel
                            </button>
                            <button
                                type="button"
                                className="pret-btn navy small"
                                onClick={handleExportAmortizationPdf}
                            >
                                <PretIcon name="download" size={13} /> Télécharger PDF
                            </button>
                        </div>
                    </div>
                    <div className="pret-table-scroll" style={{ maxHeight: 340 }}>
                        <table className="pret-table pret-table-sticky">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Date estimée</th>
                                    <th>Échéance</th>
                                    <th>Capital</th>
                                    <th>Intérêts</th>
                                    <th>Capital restant</th>
                                </tr>
                            </thead>
                            <tbody>
                                {detail.previewSchedule.map((line) => (
                                    <tr key={line.number}>
                                        <td>#{line.number}</td>
                                        <td>{formatDateFr(line.dueDate)}</td>
                                        <td>
                                            <strong>{formatDh(line.amount)}</strong>
                                        </td>
                                        <td>{formatDh(line.principal)}</td>
                                        <td>{formatDh(line.charges)}</td>
                                        <td>{formatDh(line.remainingBalance)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : null}

            {/* 7. Contrôles d'éligibilité (Full-width columned section) */}
            {showEligibility && (
            <div className="pret-panel">
                <div className="pret-panel-head" style={{ marginBottom: 14 }}>
                    <h3 className="pret-panel-title" style={{ margin: 0 }}>
                        Contrôles d’éligibilité ({detail.ruleEvaluations.length})
                    </h3>
                </div>
                {detail.ruleEvaluations.length === 0 ? (
                        <div className="pret-empty" style={{ padding: '18px 14px' }}>
                            Aucune trace d’évaluation enregistrée.
                        </div>
                    ) : (
                        <div className="pret-stack" style={{ gap: 8 }}>
                            {detail.ruleEvaluations.map((ev) => (
                                <div
                                    key={ev.id}
                                    className="pret-soft-block pret-spread"
                                    style={{ padding: '10px 14px' }}
                                >
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                        <strong>{ev.ruleLabel}</strong>
                                        {ev.examinedValue && <span className="pret-sub">{ev.examinedValue}</span>}
                                    </div>
                                    <span className={`pret-badge ${ev.result === 'PASS' ? 'success' : 'danger'}`}>
                                        {ev.result === 'PASS' ? 'OK' : 'Échec'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
            </div>
            )}

            {/* 8. Historique du workflow (Full-width timeline section) */}
            {showHistory && (
            <div className="pret-panel">
                <div className="pret-panel-head" style={{ marginBottom: 14 }}>
                    <h3 className="pret-panel-title" style={{ margin: 0 }}>
                        Historique du workflow ({detail.history.length})
                    </h3>
                </div>
                {detail.history.length === 0 ? (
                        <div className="pret-empty" style={{ padding: '18px 14px' }}>
                            Aucun événement enregistré.
                        </div>
                    ) : (
                        <div className="pret-detail-timeline">
                            {detail.history.map((h) => (
                                <div key={h.id} className="pret-detail-timeline-item">
                                    <div className="pret-spread" style={{ gap: 8, flexWrap: 'wrap' }}>
                                        <strong style={{ color: 'var(--fos-navy)' }}>{h.backofficeLabel}</strong>
                                        <small className="pret-sub">
                                            {formatDateTimeFr(h.actionAtUtc)}
                                        </small>
                                    </div>
                                    <small className="pret-sub" style={{ display: 'block', marginTop: 2 }}>
                                        Par <strong>{h.actorName || 'Système'}</strong> ({h.actorRole || '—'})
                                    </small>
                                    {h.comment && (
                                        <div style={{ fontSize: 13.5, marginTop: 6, color: 'var(--ink)' }}>
                                            {h.comment}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
            </div>
            )}

            {/* Transition Confirmation Modal */}
            <PretModal
                open={Boolean(pendingTransition)}
                title={pendingTransition?.actionLabel || 'Confirmer l’action'}
                subtitle={
                    pendingTransition
                        ? `Le dossier ${s.dossierNumber} passera au statut « ${pendingTransition.targetBackofficeLabel} ».`
                        : ''
                }
                size="md"
                onClose={() => !submitting && setPendingTransition(null)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={submitting}
                            onClick={() => setPendingTransition(null)}
                        >
                            Annuler
                        </button>
                        <button
                            type="submit"
                            form="pret-transition-form"
                            className={`pret-btn ${
                                pendingTransition && isNegativeAction(pendingTransition) ? 'danger' : ''
                            }`}
                            disabled={submitting}
                        >
                            {submitting ? 'Traitement…' : 'Confirmer'}
                        </button>
                    </>
                }
            >
                {pendingTransition && (
                    <form id="pret-transition-form" className="pret-stack" onSubmit={handleConfirmTransition}>
                        {pendingTransition.requiresReason && (
                            <div className="pret-field">
                                <label>Motif *</label>
                                <select
                                    value={reasonCode}
                                    onChange={(e) => setReasonCode(e.target.value)}
                                    required
                                >
                                    <option value="">— Sélectionner un motif —</option>
                                    {rejectionReasons.map((r) => (
                                        <option key={r.id} value={r.label}>
                                            {r.label}
                                        </option>
                                    ))}
                                    <option value="Autre motif">Autre motif (préciser en commentaire)</option>
                                </select>
                            </div>
                        )}
                        <div className="pret-field">
                            <label>
                                Commentaire {pendingTransition.requiresComment ? '*' : '(optionnel)'}
                            </label>
                            <textarea
                                rows={3}
                                value={comment}
                                onChange={(e) => setComment(e.target.value)}
                                required={pendingTransition.requiresComment}
                                placeholder="Observations pour l’historique et l’adhérent…"
                            />
                        </div>
                    </form>
                )}
            </PretModal>
        </div>
    );
};

export default PretRequestDetailPage;
