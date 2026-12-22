import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { extractPretError, pretTypeApi } from '../../api/pret/pretApi';
import { PretArabicInput, PretArabicTextArea } from '../../components/pret/PretArabicInput';
import { PretCollapsibleSection } from '../../components/pret/PretCollapsibleSection';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretMemberPreviewModal } from '../../components/pret/PretMemberPreviewModal';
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
    const { id, typeId } = useParams<{ id?: string; typeId?: string }>();
    const resolvedTypeId = id || typeId;
    const navigate = useNavigate();
    const toast = usePretToast();
    const { hasPermission } = usePretAccess();
    const canWrite = hasPermission('configuration:write');

    const [typeData, setTypeData] = useState<PretTypePrestation | null>(null);
    const [meta, setMeta] = useState<TypeMetaForm | null>(null);
    const [config, setConfig] = useState<PretParametricConfig | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [activeTab, setActiveTab] = useState<PretStudioTab>('info');

    const [previewOpen, setPreviewOpen] = useState(false);
    const [pendingNavUrl, setPendingNavUrl] = useState<string | null>(null);

    const load = useCallback(async () => {
        if (!resolvedTypeId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const data = await pretTypeApi.getById(Number(resolvedTypeId));
            setTypeData(data);
            setMeta({
                code: data.code,
                label: data.label,
                labelAr: data.labelAr || '',
                description: data.description || '',
                icon: data.icon || 'wallet',
            });
            setConfig(data.templateConfig);
            setDirty(false);
        } catch (err) {
            toast.error('Type de prestation introuvable', extractPretError(err));
        } finally {
            setLoading(false);
        }
    }, [resolvedTypeId, toast]);

    useEffect(() => {
        load();
    }, [load]);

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
        } else {
            navigate(url);
        }
    };

    const buildNormalizedConfig = (cfg: PretParametricConfig): PretParametricConfig => ({
        ...cfg,
        amountRanges: cfg.amountRanges.map((r, i) => ({ ...r, displayOrder: i + 1 })),
        customParameters: cfg.customParameters.map((p, i) => ({ ...p, displayOrder: i + 1 })),
        eligibilityRules: cfg.eligibilityRules.map((r, i) => ({ ...r, displayOrder: i + 1 })),
        requiredDocuments: cfg.requiredDocuments.map((d, i) => ({ ...d, displayOrder: i + 1 })),
        frontSteps: cfg.frontSteps.map((s, i) => ({ ...s, stepOrder: i + 1 })),
        workflowSteps: cfg.workflowSteps.map((w, i) => ({ ...w, stepOrder: i + 1 })),
    });

    const handleSave = async () => {
        if (!typeData || !meta || !config || saving) return;
        if (!meta.code.trim() || !meta.label.trim()) {
            toast.warning('Champs obligatoires', 'Le code unique et l’intitulé du type (FR) sont obligatoires.');
            return;
        }
        const validation = validateParametricConfig(config, 'type');
        if (validation.totalErrors > 0) {
            if (validation.firstErrorTab) {
                setActiveTab(validation.firstErrorTab);
            }
            const firstMsg = validation.firstErrorTab
                ? validation.byTab[validation.firstErrorTab][0]
                : 'Veuillez corriger les champs invalides.';
            toast.warning('Vérifiez votre paramétrage', firstMsg);
            return;
        }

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
            setConfig(updated.templateConfig);
            setDirty(false);
            toast.success(
                'Modèle enregistré',
                `Le modèle « ${updated.label} » a été sauvegardé. Les prestations déjà créées restent totalement indépendantes.`
            );
        } catch (err) {
            toast.error('Enregistrement impossible', extractPretError(err));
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

    return (
        <div className="pret-stack">
            {/* Top Navy Banner */}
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
                            className="pret-badge"
                            style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}
                        >
                            {meta.code || typeData.code}
                        </span>
                        <span className="pret-badge success">Modèle indépendant</span>
                        {dirty && <span className="pret-badge pink">Modifications non enregistrées</span>}
                    </div>
                    <small>
                        Modèle réutilisable (template) : sa configuration est copiée une seule fois lors de la création
                        d’une nouvelle prestation, sans jamais modifier les prestations existantes.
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
                </div>
            </div>

            <PretParametricStudio
                config={config}
                onChange={(next) => {
                    if (!canWrite) return;
                    setConfig(next);
                    setDirty(true);
                }}
                contextLabel={`Modèle : ${meta.label || typeData.label} (${meta.code || typeData.code})`}
                mode="type"
                canWrite={canWrite}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                tabFooter={
                    canWrite ? (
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
                                onClick={handleSave}
                            >
                                <PretIcon name="check" size={15} />{' '}
                                {saving ? 'Enregistrement…' : 'Enregistrer'}
                            </button>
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
                                        disabled={!canWrite}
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
                                        disabled={!canWrite}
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
                                        disabled={!canWrite}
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
                                        disabled={!canWrite}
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
                                        disabled={!canWrite}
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
                                        disabled={!canWrite}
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
                message="Vous avez des modifications non enregistrées sur ce modèle. Si vous quittez maintenant, vos changements seront perdus."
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
        </div>
    );
};

export default PretTypeEditorPage;
