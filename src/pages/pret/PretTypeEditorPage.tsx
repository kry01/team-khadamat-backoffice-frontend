import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { extractPretError, pretTypeApi } from '../../api/pret/pretApi';
import { PretArabicInput, PretArabicTextArea } from '../../components/pret/PretArabicInput';
import { PretCollapsibleSection } from '../../components/pret/PretCollapsibleSection';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretMemberPreviewModal } from '../../components/pret/PretMemberPreviewModal';
import { PretModal } from '../../components/pret/PretModal';
import { PretParametricStudio, type PretStudioTab } from '../../components/pret/PretParametricStudio';
import { usePretToast } from '../../components/pret/PretToast';
import { validateParametricConfig } from '../../components/pret/pretInputUtils';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type { PretParametricConfig, PretTypePrestation } from '../../model/pret/pretTypes';

const ICON_OPTIONS = [
    { value: 'wallet', label: 'Portefeuille (Prêts)' },
    { value: 'home', label: 'Logement' },
    { value: 'shield', label: 'Social / Solidaire (Dons)' },
    { value: 'layers', label: 'Éducation / Services' },
    { value: 'calendar', label: 'Campagne / Événement' },
];

interface TypeMetaForm {
    code: string;
    label: string;
    labelAr: string;
    description: string;
    icon: string;
}

const PretTypeEditorPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const toast = usePretToast();
    const { hasPermission } = usePretAccess();
    const canWritePermission = hasPermission('configuration:write');

    const [activeTab, setActiveTab] = useState<PretStudioTab>('info');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [dirty, setDirty] = useState(false);

    const [typeData, setTypeData] = useState<PretTypePrestation | null>(null);
    const [meta, setMeta] = useState<TypeMetaForm | null>(null);
    const [config, setConfig] = useState<PretParametricConfig | null>(null);

    // Case 2A confirmation modal (Apply to all existing linked prestations)
    const [applyConfirmOpen, setApplyConfirmOpen] = useState(false);

    // Case 2B confirmation modal (Duplicate type without touching old type or linked prestations)
    const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
    const [dupCode, setDupCode] = useState('');
    const [dupLabel, setDupLabel] = useState('');
    const [dupLabelAr, setDupLabelAr] = useState('');

    // Archive / Restore confirmation dialogs
    const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
    const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [pendingNavUrl, setPendingNavUrl] = useState<string | null>(null);

    const loadType = useCallback(async () => {
        if (!id) return;
        setLoading(true);
        try {
            const loaded = await pretTypeApi.getById(Number(id));
            setTypeData(loaded);
            setMeta({
                code: loaded.code,
                label: loaded.label,
                labelAr: loaded.labelAr || '',
                description: loaded.description || '',
                icon: loaded.icon || 'wallet',
            });
            setConfig(loaded.templateConfig);
            setDirty(false);
        } catch (err) {
            setTypeData(null);
            toast.error('Chargement impossible', extractPretError(err));
        } finally {
            setLoading(false);
        }
    }, [id, toast]);

    useEffect(() => {
        loadType();
    }, [loadType]);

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

    const buildNormalizedConfig = (cfg: PretParametricConfig): PretParametricConfig => ({
        ...cfg,
        frontSteps: cfg.frontSteps.map((s, i) => ({ ...s, stepOrder: i + 1 })),
        workflowSteps: cfg.workflowSteps.map((w, i) => ({ ...w, stepOrder: i + 1 })),
        amountRanges: cfg.amountRanges.map((r, i) => ({ ...r, displayOrder: i + 1 })),
        customParameters: cfg.customParameters.map((p, i) => ({ ...p, displayOrder: i + 1 })),
        eligibilityRules: cfg.eligibilityRules.map((r, i) => ({ ...r, displayOrder: i + 1 })),
        requiredDocuments: cfg.requiredDocuments.map((d, i) => ({ ...d, displayOrder: i + 1 })),
    });

    const validateMeta = (): boolean => {
        if (!meta || !meta.code.trim() || !meta.label.trim()) {
            toast.warning('Champs obligatoires', 'Veuillez renseigner le code et l’intitulé du type de prestation.');
            setActiveTab('info');
            return false;
        }
        if (config) {
            const validation = validateParametricConfig(config, 'type');
            if (validation.totalErrors > 0 && validation.firstErrorTab) {
                setActiveTab(validation.firstErrorTab);
                toast.warning(
                    'Paramétrage à corriger',
                    `${validation.totalErrors} point(s) à corriger avant l’enregistrement (voir le détail en rouge).`
                );
                return false;
            }
        }
        return true;
    };

    /** Cas 1 : Sauvegarde directe d'un type sans prestation liée */
    const handleSaveUnlinked = async () => {
        if (!typeData || !meta || !config || saving || !validateMeta()) return;
        setSaving(true);
        try {
            const updated = await pretTypeApi.update(typeData.id, {
                code: meta.code.trim().toUpperCase(),
                label: meta.label.trim(),
                labelAr: meta.labelAr.trim() || undefined,
                description: meta.description.trim() || undefined,
                icon: meta.icon || 'wallet',
                templateConfig: buildNormalizedConfig(config),
            });
            setTypeData(updated);
            setMeta({
                code: updated.code,
                label: updated.label,
                labelAr: updated.labelAr || '',
                description: updated.description || '',
                icon: updated.icon || 'wallet',
            });
            setConfig(updated.templateConfig);
            setDirty(false);
            toast.success(
                'Type de prestation sauvegardé',
                `Toutes les configurations du modèle « ${updated.label} » ont été enregistrées.`
            );
        } catch (err) {
            toast.error('Sauvegarde refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    /** Cas 2A : Enregistrer le type et appliquer sur toutes les prestations déjà liées */
    const handleConfirmApplyToLinked = async () => {
        if (!typeData || !meta || !config || saving || !validateMeta()) return;
        setSaving(true);
        try {
            const updated = await pretTypeApi.updateAndApplyToLinked(typeData.id, {
                code: meta.code.trim().toUpperCase(),
                label: meta.label.trim(),
                labelAr: meta.labelAr.trim() || undefined,
                description: meta.description.trim() || undefined,
                icon: meta.icon || 'wallet',
                templateConfig: buildNormalizedConfig(config),
            });
            setTypeData(updated);
            setMeta({
                code: updated.code,
                label: updated.label,
                labelAr: updated.labelAr || '',
                description: updated.description || '',
                icon: updated.icon || 'wallet',
            });
            setConfig(updated.templateConfig);
            setDirty(false);
            setApplyConfirmOpen(false);
            toast.success(
                'Modifications enregistrées et appliquées',
                `Le type « ${updated.label} » et ses ${updated.linkedPrestationsCount} prestation(s) liée(s) ont été mis à jour.`
            );
        } catch (err) {
            toast.error('Application impossible', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const openDuplicateModal = () => {
        if (!meta || !validateMeta()) return;
        const baseCode = meta.code.trim().toUpperCase().slice(0, 34);
        setDupCode(`${baseCode}_V2`);
        setDupLabel(`${meta.label.trim()} (Copie)`);
        setDupLabelAr(meta.labelAr ? `${meta.labelAr} (نسخة)` : '');
        setDuplicateModalOpen(true);
    };

    /** Cas 2B : Dupliquer le type avec les nouvelles modifications sans toucher l'ancien type */
    const handleConfirmDuplicate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!typeData || !meta || !config || saving) return;
        if (!dupCode.trim() || !dupLabel.trim()) {
            toast.warning('Champs obligatoires', 'Indiquez un code unique et un intitulé pour le nouveau type.');
            return;
        }
        setSaving(true);
        try {
            const created = await pretTypeApi.duplicateAndSave(typeData.id, {
                code: dupCode.trim().toUpperCase(),
                label: dupLabel.trim(),
                labelAr: dupLabelAr.trim() || undefined,
                description: meta.description.trim() || undefined,
                icon: meta.icon || 'wallet',
                templateConfig: buildNormalizedConfig(config),
            });
            setDuplicateModalOpen(false);
            setDirty(false);
            toast.success(
                'Nouveau type créé par duplication',
                `« ${created.label} » (${created.code}) a été créé. L’ancien type « ${typeData.label} » et ses prestations liées restent inchangés.`
            );
            navigate(`/backoffice/pret/types/${created.id}`);
        } catch (err) {
            toast.error('Duplication refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const handleConfirmArchive = async () => {
        if (!typeData || saving) return;
        setSaving(true);
        try {
            const archived = await pretTypeApi.archive(typeData.id);
            setTypeData(archived);
            setDirty(false);
            setArchiveConfirmOpen(false);
            toast.info('Type archivé', `Le type « ${archived.label} » est désormais archivé en lecture seule.`);
        } catch (err) {
            toast.error('Archivage refusé', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const handleConfirmRestore = async () => {
        if (!typeData || saving) return;
        setSaving(true);
        try {
            const restored = await pretTypeApi.restore(typeData.id);
            setTypeData(restored);
            setRestoreConfirmOpen(false);
            toast.success('Type restauré', `Le type « ${restored.label} » est de nouveau actif et modifiable.`);
        } catch (err) {
            toast.error('Restauration refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <div className="pret-panel">Chargement du modèle de type de prestation…</div>;
    }

    if (!typeData || !meta || !config) {
        return (
            <div className="pret-panel">
                <p>Type de prestation introuvable.</p>
                <Link to="/backoffice/pret/types" className="pret-btn secondary">
                    ← Retour aux types de prestation
                </Link>
            </div>
        );
    }

    const isArchived = typeData.archived;
    const canEdit = canWritePermission && !isArchived;
    const hasLinked = typeData.linkedPrestationsCount > 0;

    return (
        <div className="pret-stack">
            {/* Top Navy Banner with Smart 3-Case Save Actions or Archive Read-Only Actions */}
            <div className="pret-editor-banner">
                <div>
                    <button
                        type="button"
                        className="pret-editor-back"
                        style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer' }}
                        onClick={() => safeNavigate('/backoffice/pret/types')}
                    >
                        <PretIcon name="back" size={14} /> Retour aux types de prestation
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <h2>{meta.label || typeData.label}</h2>
                        <span
                            className="pret-code"
                            style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}
                        >
                            {meta.code || typeData.code}
                        </span>
                        {isArchived ? (
                            <span className="pret-badge danger">Archivé · Lecture seule</span>
                        ) : (
                            <span className={`pret-badge ${hasLinked ? 'warning' : 'success'}`}>
                                {hasLinked
                                    ? `${typeData.linkedPrestationsCount} prestation${
                                          typeData.linkedPrestationsCount > 1 ? 's' : ''
                                      } liée${typeData.linkedPrestationsCount > 1 ? 's' : ''}`
                                    : 'Aucune prestation liée'}
                            </span>
                        )}
                        {dirty && !isArchived && <span className="pret-badge pink">Modifications non enregistrées</span>}
                    </div>
                    <small>
                        {isArchived
                            ? 'Ce type est archivé pour l’historique et n’est plus proposé pour les nouvelles prestations.'
                            : 'Modèle complet de configuration : chaque nouvelle prestation rattachée à ce type héritera automatiquement de l’ensemble de ces réglages.'}
                    </small>
                </div>

                <div className="pret-actions">
                    <button
                        type="button"
                        className="pret-btn secondary"
                        onClick={() => setPreviewOpen(true)}
                    >
                        <PretIcon name="eye" size={15} /> Aperçu Adhérent
                    </button>
                    {canWritePermission && (
                        <>
                            {isArchived ? (
                                <button
                                    type="button"
                                    className="pret-btn"
                                    disabled={saving}
                                    onClick={() => setRestoreConfirmOpen(true)}
                                >
                                    <PretIcon name="restore" size={15} /> Restaurer ce type
                                </button>
                            ) : !hasLinked ? (
                                /* CAS 1 : Aucune prestation liée -> Archiver dans la bannière (Enregistrer en bas de chaque onglet) */
                                <button
                                    type="button"
                                    className="pret-btn secondary"
                                    disabled={saving}
                                    onClick={() => setArchiveConfirmOpen(true)}
                                >
                                    <PretIcon name="archive" size={15} /> Archiver
                                </button>
                            ) : null}
                        </>
                    )}
                </div>
            </div>

            {isArchived ? (
                <div className="pret-note warning">
                    <strong>Type archivé (lecture seule) :</strong> ce modèle n’est plus disponible lors de la création
                    de nouvelles prestations. Cliquez sur <strong>« Restaurer ce type »</strong> si vous souhaitez le
                    rendre à nouveau actif et modifiable.
                </div>
            ) : hasLinked ? (
                <div className="pret-note warning">
                    <strong>Ce type est déjà utilisé par {typeData.linkedPrestationsCount} prestation(s)</strong> (
                    {typeData.linkedPrestations.map((p) => p.label).join(', ')}). Lorsque vous aurez terminé vos
                    modifications, choisissez soit <strong>« Enregistrer et appliquer sur les anciennes prestations »</strong>{' '}
                    (met à jour ce type et ses prestations liées sans créer de doublon), soit{' '}
                    <strong>« Dupliquer et enregistrer »</strong> (crée un nouveau type avec vos modifications en
                    laissant l’ancien type et ses prestations intacts).
                </div>
            ) : (
                <div className="pret-note">
                    Ce type n’est encore lié à aucune prestation : vous pouvez modifier toutes ses sections librement
                    et cliquer sur <strong>« Sauvegarder »</strong>.
                </div>
            )}

            <PretParametricStudio
                config={config}
                onChange={(next) => {
                    if (!canEdit) return;
                    setConfig(next);
                    setDirty(true);
                }}
                contextLabel={`Modèle : ${meta.label || typeData.label} (${meta.code || typeData.code})`}
                mode="type"
                canWrite={canEdit}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                tabFooter={
                    canEdit ? (
                        <>
                            <span className="pret-sub">
                                {dirty
                                    ? 'Modifications non enregistrées dans cette section.'
                                    : 'Toutes les modifications sont enregistrées.'}
                            </span>
                            <div className="pret-actions">
                                {!hasLinked ? (
                                    <button
                                        type="button"
                                        className="pret-btn"
                                        disabled={saving}
                                        onClick={handleSaveUnlinked}
                                    >
                                        <PretIcon name="check" size={15} />{' '}
                                        {saving ? 'Enregistrement…' : 'Enregistrer'}
                                    </button>
                                ) : (
                                    <>
                                        <button
                                            type="button"
                                            className="pret-btn secondary"
                                            disabled={saving}
                                            onClick={openDuplicateModal}
                                        >
                                            <PretIcon name="copy" size={15} /> Dupliquer et enregistrer
                                        </button>
                                        <button
                                            type="button"
                                            className="pret-btn"
                                            disabled={saving}
                                            onClick={() => {
                                                if (validateMeta()) setApplyConfirmOpen(true);
                                            }}
                                        >
                                            <PretIcon name="check" size={15} /> Enregistrer et appliquer sur les
                                            anciennes prestations
                                        </button>
                                    </>
                                )}
                            </div>
                        </>
                    ) : undefined
                }
                extraGeneralSection={
                    <div style={{ marginBottom: 20 }}>
                        <PretCollapsibleSection
                            title="Identité du type de prestation"
                            subtitle={meta.label ? `${meta.label} (${meta.code})` : undefined}
                        >
                            <div className="pret-formgrid">
                                <div className="pret-field">
                                    <label>Code unique *</label>
                                    <input
                                        value={meta.code}
                                        disabled={!canEdit}
                                        maxLength={40}
                                        onChange={(e) => {
                                            setMeta({ ...meta, code: e.target.value.toUpperCase() });
                                            setDirty(true);
                                        }}
                                    />
                                </div>
                                <div className="pret-field">
                                    <label>Icône</label>
                                    <select
                                        value={meta.icon}
                                        disabled={!canEdit}
                                        onChange={(e) => {
                                            setMeta({ ...meta, icon: e.target.value });
                                            setDirty(true);
                                        }}
                                    >
                                        {ICON_OPTIONS.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="pret-field">
                                    <label>Intitulé du type (FR) *</label>
                                    <input
                                        value={meta.label}
                                        disabled={!canEdit}
                                        maxLength={160}
                                        placeholder="ex: Prêt sans validation DAF"
                                        onChange={(e) => {
                                            setMeta({ ...meta, label: e.target.value });
                                            setDirty(true);
                                        }}
                                    />
                                </div>
                                <div className="pret-field">
                                    <label>Intitulé du type (AR)</label>
                                    <PretArabicInput
                                        value={meta.labelAr}
                                        disabled={!canEdit}
                                        maxLength={160}
                                        onChange={(v) => {
                                            setMeta({ ...meta, labelAr: v });
                                            setDirty(true);
                                        }}
                                    />
                                </div>
                                <div className="pret-field">
                                    <label>Description détaillée (FR)</label>
                                    <textarea
                                        value={config.description || ''}
                                        disabled={!canEdit}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setConfig({ ...config, description: val });
                                            setMeta({ ...meta, description: val });
                                            setDirty(true);
                                        }}
                                    />
                                </div>
                                <div className="pret-field">
                                    <label>Description détaillée (AR)</label>
                                    <PretArabicTextArea
                                        value={config.descriptionAr || ''}
                                        disabled={!canEdit}
                                        onChange={(v) => {
                                            setConfig({ ...config, descriptionAr: v });
                                            setDirty(true);
                                        }}
                                    />
                                </div>
                            </div>
                        </PretCollapsibleSection>
                        <div className="pret-divider" />
                    </div>
                }
            />

            {/* CONFIRMATION ALERT — CAS 2A */}
            <PretModal
                open={applyConfirmOpen}
                title="Appliquer les modifications sur les prestations existantes ?"
                subtitle="Aucun doublon ne sera créé : ce type et toutes ses prestations liées seront mis à jour."
                size="md"
                onClose={() => !saving && setApplyConfirmOpen(false)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={saving}
                            onClick={() => setApplyConfirmOpen(false)}
                        >
                            Annuler
                        </button>
                        <button
                            type="button"
                            className="pret-btn"
                            disabled={saving}
                            onClick={handleConfirmApplyToLinked}
                        >
                            <PretIcon name="check" size={15} />{' '}
                            {saving ? 'Application en cours…' : 'Confirmer et appliquer'}
                        </button>
                    </>
                }
            >
                <div className="pret-stack">
                    <div className="pret-note warning">
                        <strong>Attention :</strong> cette action va mettre à jour le type{' '}
                        <strong>« {meta.label} »</strong> et remplacer la configuration (montants, frais, règles,
                        pièces, étapes adhérent, paramètres personnalisés et workflow) sur toutes les prestations déjà
                        liées à ce type :
                    </div>
                    <ul className="pret-linked-list">
                        {typeData.linkedPrestations.map((p) => (
                            <li key={p.id}>
                                <strong>{p.label}</strong> <span className="pret-code">{p.code}</span>
                            </li>
                        ))}
                    </ul>
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
                        Si vous souhaitez conserver l’ancien paramétrage pour ces prestations, annulez et choisissez
                        plutôt <strong>« Dupliquer et enregistrer »</strong>.
                    </p>
                </div>
            </PretModal>

            {/* CONFIRMATION ALERT — CAS 2B */}
            <PretModal
                open={duplicateModalOpen}
                title="Dupliquer ce type et enregistrer les modifications ?"
                subtitle="L’ancien type et ses prestations déjà liées resteront 100 % intacts."
                size="md"
                onClose={() => !saving && setDuplicateModalOpen(false)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={saving}
                            onClick={() => setDuplicateModalOpen(false)}
                        >
                            Annuler
                        </button>
                        <button
                            type="submit"
                            form="pret-duplicate-type-form"
                            className="pret-btn navy"
                            disabled={saving}
                        >
                            <PretIcon name="copy" size={15} />{' '}
                            {saving ? 'Duplication…' : 'Confirmer et créer le nouveau type'}
                        </button>
                    </>
                }
            >
                <form id="pret-duplicate-type-form" onSubmit={handleConfirmDuplicate} className="pret-stack">
                    <div className="pret-note">
                        Un nouveau type indépendant sera créé avec toutes vos nouvelles modifications. Le type
                        d’origine <strong>« {typeData.label} »</strong> et ses{' '}
                        <strong>{typeData.linkedPrestationsCount} prestation(s) liée(s)</strong> ne subiront aucune
                        modification.
                    </div>
                    <div className="pret-formgrid">
                        <div className="pret-field">
                            <label>Code unique du nouveau type *</label>
                            <input
                                value={dupCode}
                                maxLength={40}
                                onChange={(e) => setDupCode(e.target.value.toUpperCase())}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Nouvel intitulé (Français) *</label>
                            <input
                                value={dupLabel}
                                maxLength={160}
                                onChange={(e) => setDupLabel(e.target.value)}
                                required
                            />
                        </div>
                        <div className="pret-field full">
                            <label>Nouvel intitulé (Arabe)</label>
                            <PretArabicInput
                                value={dupLabelAr}
                                maxLength={160}
                                onChange={(v) => setDupLabelAr(v)}
                            />
                        </div>
                    </div>
                </form>
            </PretModal>

            <PretMemberPreviewModal
                open={previewOpen}
                onClose={() => setPreviewOpen(false)}
                titleFr={meta.label || typeData.label}
                titleAr={meta.labelAr || typeData.labelAr}
                badge={`Modèle · ${meta.code || typeData.code}`}
                config={config}
            />

            <PretConfirmDialog
                open={Boolean(pendingNavUrl)}
                title="Quitter sans enregistrer ?"
                message="Vous avez des modifications non enregistrées sur ce type de prestation. Si vous quittez maintenant, vos changements seront perdus."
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
                open={archiveConfirmOpen}
                title="Archiver ce type de prestation ?"
                message={`Le type « ${typeData.label} » sera placé en lecture seule dans les archives et ne sera plus proposé lors de la création de nouvelles prestations.`}
                confirmLabel="Archiver"
                kind="warning"
                pending={saving}
                onCancel={() => setArchiveConfirmOpen(false)}
                onConfirm={handleConfirmArchive}
            />

            <PretConfirmDialog
                open={restoreConfirmOpen}
                title="Restaurer ce type de prestation ?"
                message={`Le type « ${typeData.label} » redeviendra actif, modifiable et disponible pour de nouvelles prestations.`}
                confirmLabel="Restaurer"
                kind="info"
                pending={saving}
                onCancel={() => setRestoreConfirmOpen(false)}
                onConfirm={handleConfirmRestore}
            />
        </div>
    );
};

export default PretTypeEditorPage;
