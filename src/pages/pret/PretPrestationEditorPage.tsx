import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { extractPretError, pretPrestationApi } from '../../api/pret/pretApi';
import { PretArabicInput } from '../../components/pret/PretArabicInput';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretMemberPreviewModal } from '../../components/pret/PretMemberPreviewModal';
import { PretModal } from '../../components/pret/PretModal';
import { PretParametricStudio, type PretStudioTab } from '../../components/pret/PretParametricStudio';
import { usePretToast } from '../../components/pret/PretToast';
import { validateParametricConfig } from '../../components/pret/pretInputUtils';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type { PretParametricConfig, PretVersionDetail } from '../../model/pret/pretTypes';

const VALID_TABS: PretStudioTab[] = [
    'info',
    'custom-params',
    'amounts',
    'charges',
    'rules',
    'documents',
    'front-steps',
    'workflow',
];

const PretPrestationEditorPage: React.FC = () => {
    const { versionId, id } = useParams<{ versionId?: string; id?: string }>();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const toast = usePretToast();
    const { hasPermission } = usePretAccess();

    const canWrite = hasPermission('configuration:write');
    const canPublish = hasPermission('configuration:publish') || hasPermission('configuration:write');

    const requestedTab = searchParams.get('tab') as PretStudioTab | null;
    const [activeTab, setActiveTab] = useState<PretStudioTab>(
        requestedTab && VALID_TABS.includes(requestedTab) ? requestedTab : 'info'
    );

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [dirty, setDirty] = useState(false);

    const [detail, setDetail] = useState<PretVersionDetail | null>(null);
    const [config, setConfig] = useState<PretParametricConfig | null>(null);

    const [statusConfirm, setStatusConfirm] = useState<'PUBLIEE' | 'CLOTUREE' | null>(null);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [pendingNavUrl, setPendingNavUrl] = useState<string | null>(null);

    // + New Version modal directly inside the editor
    const [newVerOpen, setNewVerOpen] = useState(false);
    const [verNumber, setVerNumber] = useState('');
    const [verTitle, setVerTitle] = useState('');
    const [verTitleAr, setVerTitleAr] = useState('');
    const [verCloneId, setVerCloneId] = useState('');

    const loadDetail = useCallback(async () => {
        setLoading(true);
        try {
            let resolvedVersionId = versionId ? Number(versionId) : null;
            if (!resolvedVersionId && id) {
                const prestation = await pretPrestationApi.getById(Number(id));
                if (prestation.versions.length > 0) {
                    navigate(`/backoffice/pret/prestations/versions/${prestation.versions[0].id}`, {
                        replace: true,
                    });
                    return;
                }
                setDetail(null);
                setConfig(null);
                return;
            }
            if (!resolvedVersionId) return;

            const loaded = await pretPrestationApi.getVersionDetail(resolvedVersionId);
            setDetail(loaded);
            setConfig(loaded.config);
            setDirty(false);
        } catch (err) {
            setDetail(null);
            setConfig(null);
            toast.error('Chargement impossible', extractPretError(err));
        } finally {
            setLoading(false);
        }
    }, [versionId, id, navigate, toast]);

    useEffect(() => {
        loadDetail();
    }, [loadDetail]);

    useEffect(() => {
        if (!dirty) return;
        const onBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [dirty]);

    const safeNavigate = (url: string) => {
        if (dirty) {
            setPendingNavUrl(url);
            return;
        }
        navigate(url);
    };

    const handleSaveAll = async () => {
        if (!detail || !config || !canWrite || saving) return;
        const validation = validateParametricConfig(config, 'prestation');
        if (validation.totalErrors > 0 && validation.firstErrorTab) {
            setActiveTab(validation.firstErrorTab);
            toast.warning(
                'Paramétrage à corriger',
                `${validation.totalErrors} point(s) à corriger avant l’enregistrement (voir le détail en rouge).`
            );
            return;
        }
        setSaving(true);
        try {
            const normalized: PretParametricConfig = {
                ...config,
                frontSteps: config.frontSteps.map((s, i) => ({ ...s, stepOrder: i + 1 })),
                workflowSteps: config.workflowSteps.map((w, i) => ({ ...w, stepOrder: i + 1 })),
                amountRanges: config.amountRanges.map((r, i) => ({ ...r, displayOrder: i + 1 })),
                customParameters: config.customParameters.map((p, i) => ({ ...p, displayOrder: i + 1 })),
                eligibilityRules: config.eligibilityRules.map((r, i) => ({ ...r, displayOrder: i + 1 })),
                requiredDocuments: config.requiredDocuments.map((d, i) => ({ ...d, displayOrder: i + 1 })),
            };

            const saved = await pretPrestationApi.saveVersionFull(detail.versionId, {
                versionLock: detail.versionLock,
                config: normalized,
            });
            setDetail(saved);
            setConfig(saved.config);
            setDirty(false);
            toast.success(
                'Paramétrage enregistré',
                `Toutes les configurations de « ${saved.label} v${saved.versionNumber} » sont sauvegardées (sans affecter le type « ${saved.typeLabel} »).`
            );
        } catch (err) {
            toast.error('Enregistrement refusé', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const handleConfirmStatusChange = async () => {
        if (!detail || !statusConfirm || saving) return;
        setSaving(true);
        try {
            const updated = await pretPrestationApi.changeVersionStatus(detail.versionId, statusConfirm);
            setDetail(updated);
            setConfig(updated.config);
            setStatusConfirm(null);
            toast.success(
                statusConfirm === 'PUBLIEE' ? 'Version publiée' : 'Campagne clôturée',
                statusConfirm === 'PUBLIEE'
                    ? `La version v${updated.versionNumber} de « ${updated.label} » est désormais publiée.`
                    : `La version v${updated.versionNumber} a été clôturée.`
            );
        } catch (err) {
            toast.error('Action refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const handleTogglePrestationActive = async () => {
        if (!detail || saving) return;
        setSaving(true);
        try {
            const updatedPrestation = await pretPrestationApi.toggleActive(detail.prestationId);
            setDetail({ ...detail, prestationActive: updatedPrestation.active });
            toast.info(
                updatedPrestation.active ? 'Prestation réactivée' : 'Prestation désactivée',
                updatedPrestation.active
                    ? `« ${detail.label} » est de nouveau active et en lecture seule tant qu’elle est publiée.`
                    : `« ${detail.label} » est temporairement désactivée : vous pouvez maintenant modifier son paramétrage et ajuster son budget.`
            );
        } catch (err) {
            toast.error('Action refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const openNewVersionModal = () => {
        if (!detail) return;
        const year = new Date().getFullYear();
        setVerNumber(`${year}.${detail.siblingVersions.length + 1}`);
        setVerTitle(`${detail.label} ${year}`);
        setVerTitleAr(detail.labelAr || '');
        setVerCloneId(String(detail.versionId));
        setNewVerOpen(true);
    };

    const handleCreateVersion = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!detail || saving) return;
        setSaving(true);
        try {
            const created = await pretPrestationApi.createVersion(detail.prestationId, {
                versionNumber: verNumber.trim(),
                campaignTitle: verTitle.trim(),
                campaignTitleAr: verTitleAr.trim() || undefined,
                cloneFromVersionId: verCloneId ? Number(verCloneId) : null,
            });
            setNewVerOpen(false);
            toast.success('Version créée', `Version v${created.versionNumber} créée en brouillon.`);
            navigate(`/backoffice/pret/prestations/versions/${created.versionId}?tab=${activeTab}`);
        } catch (err) {
            toast.error('Création refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <div className="pret-panel">Chargement du paramétrage de la prestation…</div>;
    }

    if (!detail || !config) {
        return (
            <div className="pret-panel">
                <p>Prestation ou version introuvable.</p>
                <Link to="/backoffice/pret/prestations" className="pret-btn secondary">
                    ← Retour au catalogue
                </Link>
            </div>
        );
    }

    const isLockedPublished = detail.status === 'PUBLIEE' && detail.prestationActive;
    const effectiveCanWrite = canWrite && !isLockedPublished;

    return (
        <div className="pret-stack">
            {/* Dedicated Banner with Prestation Info, Version Pills & Save/Publish */}
            <div className="pret-editor-banner">
                <div>
                    <button
                        type="button"
                        className="pret-editor-back"
                        style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer' }}
                        onClick={() => safeNavigate('/backoffice/pret/prestations')}
                    >
                        <PretIcon name="back" size={14} /> Retour au catalogue des prestations
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <h2>{detail.label}</h2>
                        <span
                            className="pret-code"
                            style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}
                        >
                            {detail.code}
                        </span>
                        <span
                            className={`pret-badge ${detail.status === 'PUBLIEE'
                                    ? 'success'
                                    : detail.status === 'BROUILLON'
                                        ? 'warning'
                                        : 'danger'
                                }`}
                        >
                            v{detail.versionNumber} · {detail.status}
                        </span>
                        <span className={`pret-badge ${detail.prestationActive ? 'success' : 'warning'}`}>
                            {detail.prestationActive ? 'Active' : 'Désactivée'}
                        </span>
                        {dirty && <span className="pret-badge pink">Modifications non enregistrées</span>}
                    </div>
                    <small>
                        Type template d’origine : <strong>{detail.templateLabel}</strong> · {config.campaignTitle}
                    </small>

                    <div className="pret-version-pill-row" role="group" aria-label="Versions de cette prestation">
                        {detail.siblingVersions.map((v) => (
                            <button
                                key={v.id}
                                type="button"
                                className={`pret-version-pill-btn${v.id === detail.versionId ? ' active' : ''}`}
                                onClick={() =>
                                    safeNavigate(`/backoffice/pret/prestations/versions/${v.id}?tab=${activeTab}`)
                                }
                            >
                                v{v.versionNumber} · {v.status}
                            </button>
                        ))}
                        {canWrite && (
                            <button
                                type="button"
                                className="pret-version-pill-btn"
                                onClick={openNewVersionModal}
                            >
                                + Nouvelle version
                            </button>
                        )}
                    </div>
                </div>

                <div className="pret-actions">
                    <button
                        type="button"
                        className="pret-btn secondary"
                        onClick={() => setPreviewOpen(true)}
                    >
                        <PretIcon name="eye" size={15} /> Aperçu Adhérent
                    </button>
                    {canPublish && detail.status !== 'PUBLIEE' && (
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={saving}
                            onClick={() => setStatusConfirm('PUBLIEE')}
                        >
                            <PretIcon name="check" size={15} /> Publier cette version
                        </button>
                    )}
                    {canPublish && detail.status === 'PUBLIEE' && (
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={saving}
                            onClick={() => setStatusConfirm('CLOTUREE')}
                        >
                            Clôturer la campagne
                        </button>
                    )}
                </div>
            </div>

            {isLockedPublished ? (
                <div className="pret-note warning pret-spread" style={{ flexWrap: 'wrap', gap: 12 }}>
                    <div>
                        <strong>Prestation publiée et active (lecture seule) :</strong> aucune modification (y compris
                        l’ajustement du budget) n’est autorisée tant que la prestation est active. Désactivez-la
                        temporairement pour la modifier.
                    </div>
                    {canWrite && (
                        <button
                            type="button"
                            className="pret-btn small"
                            disabled={saving}
                            onClick={handleTogglePrestationActive}
                        >
                            Désactiver pour modifier
                        </button>
                    )}
                </div>
            ) : detail.status === 'PUBLIEE' && !detail.prestationActive ? (
                <div className="pret-note pret-spread" style={{ flexWrap: 'wrap', gap: 12 }}>
                    <div>
                        <strong>Mode édition (prestation désactivée) :</strong> vous pouvez modifier les paramètres, puis enregistrer et réactiver la
                        prestation.
                    </div>
                    {canWrite && (
                        <button
                            type="button"
                            className="pret-btn small navy"
                            disabled={saving || dirty}
                            title={
                                dirty
                                    ? 'Enregistrez d’abord vos modifications avant de réactiver la prestation.'
                                    : 'Réactiver cette prestation pour les adhérents'
                            }
                            onClick={handleTogglePrestationActive}
                        >
                            Réactiver la prestation
                        </button>
                    )}
                </div>
            ) : (
                <div className="pret-note">
                    <strong>Paramétrage indépendant :</strong> cette prestation a été initialisée depuis le modèle{' '}
                    <strong>{detail.templateLabel}</strong>. Elle est totalement isolée : toute modification ici ou sur
                    les types de prestation n’a aucun impact croisé.
                </div>
            )}

            <PretParametricStudio
                config={config}
                onChange={(next) => {
                    if (!effectiveCanWrite) return;
                    setConfig(next);
                    setDirty(true);
                }}
                contextLabel={`Prestation : ${detail.label} (v${detail.versionNumber})`}
                mode="prestation"
                canWrite={effectiveCanWrite}
                isPublishedVersion={detail.status === 'PUBLIEE'}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                tabFooter={
                    effectiveCanWrite ? (
                        <>
                            <span className="pret-sub">
                                {dirty
                                    ? 'Modifications non enregistrées dans cette section.'
                                    : 'Toutes les modifications sont enregistrées.'}
                            </span>
                            <button
                                type="button"
                                className="pret-btn"
                                disabled={saving}
                                onClick={handleSaveAll}
                            >
                                <PretIcon name="check" size={15} />{' '}
                                {saving ? 'Enregistrement…' : 'Enregistrer'}
                            </button>
                        </>
                    ) : undefined
                }
            />

            <PretMemberPreviewModal
                open={previewOpen}
                onClose={() => setPreviewOpen(false)}
                titleFr={config.campaignTitle || detail.label}
                titleAr={config.campaignTitleAr || detail.labelAr}
                badge={`v${detail.versionNumber} · ${detail.templateLabel}`}
                config={config}
            />

            <PretConfirmDialog
                open={Boolean(pendingNavUrl)}
                title="Quitter sans enregistrer ?"
                message="Vous avez des modifications non enregistrées sur cette prestation. Si vous quittez maintenant, vos changements seront perdus."
                confirmLabel="Quitter sans enregistrer"
                kind="warning"
                onCancel={() => setPendingNavUrl(null)}
                onConfirm={() => {
                    const target = pendingNavUrl;
                    setPendingNavUrl(null);
                    setDirty(false);
                    if (target) navigate(target);
                }}
            />

            <PretConfirmDialog
                open={Boolean(statusConfirm)}
                title={
                    statusConfirm === 'PUBLIEE' ? 'Publier cette version ?' : 'Clôturer cette campagne ?'
                }
                message={
                    statusConfirm === 'PUBLIEE'
                        ? `La version v${detail.versionNumber} de « ${detail.label} » sera publiée et active pour les adhérents.`
                        : `La version v${detail.versionNumber} de « ${detail.label} » sera clôturée et ne recevra plus de nouvelles demandes.`
                }
                confirmLabel={statusConfirm === 'PUBLIEE' ? 'Publier maintenant' : 'Clôturer'}
                kind={statusConfirm === 'PUBLIEE' ? 'info' : 'warning'}
                pending={saving}
                onCancel={() => setStatusConfirm(null)}
                onConfirm={handleConfirmStatusChange}
            />

            <PretModal
                open={newVerOpen}
                title={`Nouvelle version — ${detail.label}`}
                subtitle="Créez une version brouillon en clonant une version existante ou en partant d’une configuration vierge."
                size="md"
                onClose={() => !saving && setNewVerOpen(false)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={saving}
                            onClick={() => setNewVerOpen(false)}
                        >
                            Annuler
                        </button>
                        <button type="submit" form="pret-editor-new-ver-form" className="pret-btn" disabled={saving}>
                            <PretIcon name="plus" size={15} /> {saving ? 'Création…' : 'Créer la version'}
                        </button>
                    </>
                }
            >
                <form id="pret-editor-new-ver-form" onSubmit={handleCreateVersion}>
                    <div className="pret-formgrid">
                        <div className="pret-field">
                            <label>Numéro de version *</label>
                            <input
                                value={verNumber}
                                onChange={(e) => setVerNumber(e.target.value)}
                                maxLength={40}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Source de la configuration</label>
                            <select value={verCloneId} onChange={(e) => setVerCloneId(e.target.value)}>
                                <option value="">Configuration par défaut (vierge)</option>
                                {detail.siblingVersions.map((v) => (
                                    <option key={v.id} value={String(v.id)}>
                                        Cloner v{v.versionNumber} ({v.status})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="pret-field">
                            <label>Titre de campagne (FR) *</label>
                            <input
                                value={verTitle}
                                onChange={(e) => setVerTitle(e.target.value)}
                                maxLength={200}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Titre de campagne (AR)</label>
                            <PretArabicInput
                                value={verTitleAr}
                                onChange={(v) => setVerTitleAr(v)}
                                maxLength={200}
                            />
                        </div>
                    </div>
                </form>
            </PretModal>
        </div>
    );
};

export default PretPrestationEditorPage;
