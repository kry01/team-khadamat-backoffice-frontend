import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { pretReferentielApi } from '../../api/pret/pretApi';
import { PretDateTime24Input } from './PretDateTime24Input';
import type {
    PretAdvantageItem,
    PretChargeItem,
    PretCustomParamItem,
    PretDocumentItem,
    PretParametricConfig,
    PretQuotaAugmentationEntry,
    PretRangeItem,
    PretReferentielCatalog,
    PretReferentielItem,
    PretRepaymentItem,
    PretRuleItem,
    PretRuleTypeReferentiel,
    PretTransitionItem,
    PretWizardStepItem,
    PretWorkflowStepItem,
} from '../../model/pret/pretTypes';
import { PretArabicInput, PretArabicTextArea } from './PretArabicInput';
import { PretCollapsibleSection } from './PretCollapsibleSection';
import { PretConfirmDialog } from './PretConfirmDialog';
import { PretIcon } from './PretIcon';
import { PretModal } from './PretModal';
import { usePretToast } from './PretToast';
import {
    ADHERENT_FIELD_CATALOG,
    BUILTIN_RULE_META,
    formatRuleFormulaPreview,
    getAdherentFieldByKey,
    getDefaultOperatorForRule,
    getOperatorsForRule,
    isDynamicFieldRule,
    isValuelessOperator,
} from './pretEligibilityMeta';
import {
    formatDh,
    formatPercent,
    nextIncrementedCode,
    parseNonNegativeInt,
    preventNegativeKeyDown,
    resolveEffectiveBudgetForRange,
    sanitizeNonNegativeString,
    validateParametricConfig,
} from './pretInputUtils';

export type PretStudioTab =
    | 'info'
    | 'custom-params'
    | 'amounts'
    | 'charges'
    | 'rules'
    | 'documents'
    | 'front-steps'
    | 'workflow';

export const PRET_STUDIO_TABS: { key: PretStudioTab; label: string }[] = [
    { key: 'info', label: '1. Informations & Avantages' },
    { key: 'amounts', label: '2. Montants, Échelles & Durées' },
    { key: 'charges', label: '3. Frais & Assurance' },
    { key: 'rules', label: '4. Conditions d’éligibilité' },
    { key: 'documents', label: '5. Pièces justificatives' },
    { key: 'custom-params', label: '6. Paramètres personnalisés' },
    { key: 'front-steps', label: '7. Étapes Adhérent (Front)' },
    { key: 'workflow', label: '8. Workflow Unifié (Front & Back)' },
];

const FALLBACK_ECHELLES: PretReferentielItem[] = [
    ...Array.from({ length: 11 }, (_, i) => ({
        id: i + 1,
        listCode: 'ECHELLE',
        code: String(i + 1),
        label: `Échelle ${i + 1}`,
        labelAr: `السلم ${i + 1}`,
        displayOrder: i + 1,
        active: true,
    })),
    {
        id: 12,
        listCode: 'ECHELLE',
        code: '12',
        label: 'Hors échelle (HE)',
        labelAr: 'خارج السلم',
        displayOrder: 12,
        active: true,
    },
];

const FALLBACK_CHARGE_TYPES: PretReferentielItem[] = [
    { id: 1, listCode: 'CHARGE_TYPE', code: 'CONTRIBUTION_SOLIDAIRE', label: 'Contribution solidaire', displayOrder: 1, active: true },
    { id: 2, listCode: 'CHARGE_TYPE', code: 'FRAIS_DOSSIER', label: 'Frais de dossier', displayOrder: 2, active: true },
    { id: 3, listCode: 'CHARGE_TYPE', code: 'ASSURANCE', label: 'Assurance Décès-Invalidité', displayOrder: 3, active: true },
    { id: 4, listCode: 'CHARGE_TYPE', code: 'FRAIS_CMR', label: 'Frais CMR', displayOrder: 4, active: true },
];

const STEP_TYPES = [
    { value: 'RIB_VALIDATION', label: 'Validation / Saisie du RIB adhérent' },
    { value: 'CONTACT_VALIDATION', label: 'Validation coordonnées personnelles & échelle' },
    { value: 'NOTARY_VALIDATION', label: 'Notaire (scan RIB / engagement — saisie RIB par gestionnaire)' },
    { value: 'AMOUNT_CHOICE', label: 'Choix du montant (selon paliers / échelle)' },
    { value: 'DURATION_CHOICE', label: 'Choix de la durée / nombre d’échéances' },
    { value: 'AMOUNT_DURATION', label: 'Choix groupé Montant + Durée' },
    { value: 'CUSTOM_FIELDS', label: 'Saisie des paramètres personnalisés' },
    { value: 'DOCUMENT_UPLOAD', label: 'Scan & dépôt des justificatifs' },
    { value: 'SUMMARY_AMORTIZATION', label: 'Récapitulatif & tableau d’amortissement' },
    { value: 'CONSENT_DEDUCTION', label: 'Autorisation de prélèvement' },
    { value: 'CONSENT_INSURANCE', label: 'Autorisation d’assurance & conditions' },
];

const WORKFLOW_ROLES = [
    { value: 'ADHERENT', label: 'Adhérent (Front-Office)' },
    { value: 'CASE_MANAGER', label: 'Gestionnaire métier' },
    { value: 'BUSINESS_SUPERVISOR', label: 'Responsable métier' },
    { value: 'CMR', label: 'Partenaire CMR (Retraités)' },
    { value: 'DAF_VALIDATOR', label: 'Validateur financier DAF' },
];

const TRANSITION_PERMISSIONS = [
    { value: 'requests:review', label: 'Contrôle métier' },
    { value: 'requests:rescan', label: 'Demande de nouveau scan' },
    { value: 'business:approve', label: 'Validation / Décision métier' },
    { value: 'cmr:write', label: 'Traitement CMR' },
    { value: 'finance:approve', label: 'Visa financier DAF' },
    { value: 'finance:return', label: 'Retour DAF vers le métier' },
    { value: 'transfers:write', label: 'Ordre de virement' },
    { value: 'member:access', label: 'Action Adhérent' },
];

const BADGE_KINDS = [
    { value: 'neutral', label: 'Bleu (En cours)' },
    { value: 'success', label: 'Vert (Validé / Viré)' },
    { value: 'warning', label: 'Orange (Action / Attente)' },
    { value: 'danger', label: 'Rouge (Rejeté / Annulé)' },
];

const NATURE_OPTIONS = [
    { value: 'PRET', label: 'Prêt uniquement' },
    { value: 'DON', label: 'Don uniquement (sans remboursement)' },
    { value: 'PRET_DON', label: 'Prêt & Don (hybride selon l’échelle)' },
];

const PROCESSING_MODE_OPTIONS = [
    { value: 'MANUAL', label: 'Avec gestionnaire (vérification pièces & validation)' },
    { value: 'AUTOMATIC', label: 'Automatique (sans intervention gestionnaire)' },
];

const CALC_MODE_OPTIONS = [
    { value: 'RANGE', label: 'Plage Min – Max + Palier' },
    { value: 'FIXED', label: 'Montant fixe (DH)' },
    { value: 'PERCENTAGE', label: 'Pourcentage (%) d’un montant déclaré' },
];

const DON_CALC_MODE_OPTIONS = [
    { value: 'FIXED', label: 'Montant fixe (DH)' },
    { value: 'PERCENTAGE', label: 'Pourcentage (%) d’un montant déclaré' },
];

function getApplicabilityOptions(isHybrid: boolean) {
    const base = [
        { value: 'ALL', label: 'Tous les adhérents' },
        { value: 'ACTIVE', label: 'Actifs uniquement' },
        { value: 'RETIRED', label: 'Retraités uniquement' },
    ];
    if (isHybrid) {
        base.push(
            { value: 'PRET_ONLY', label: 'Partie Prêt uniquement' },
            { value: 'DON_ONLY', label: 'Partie Don uniquement' }
        );
    }
    return base;
}

function permissionLabel(code: string): string {
    return TRANSITION_PERMISSIONS.find((p) => p.value === code)?.label || code;
}

interface SelectOptionsEditorProps {
    options: string[];
    onChange: (next: string[]) => void;
    disabled?: boolean;
}

const SelectOptionsEditor: React.FC<SelectOptionsEditorProps> = ({ options, onChange, disabled }) => {
    const [draftOption, setDraftOption] = useState('');

    const addOption = () => {
        const val = draftOption.trim();
        if (!val) return;
        if (options.includes(val)) {
            setDraftOption('');
            return;
        }
        onChange([...options, val]);
        setDraftOption('');
    };

    return (
        <div
            className="pret-field full"
            style={{ background: '#fff', border: '1px solid var(--line)', borderRadius: 10, padding: 14 }}
        >
            <label style={{ marginBottom: 4 }}>Choix de la liste déroulante ({options.length}) *</label>
            {!disabled && (
                <div style={{ display: 'flex', gap: 8, marginBottom: options.length ? 10 : 0 }}>
                    <input
                        type="text"
                        value={draftOption}
                        placeholder="Saisissez un choix puis cliquez sur Ajouter (ex: Mariage, Études…)"
                        onChange={(e) => setDraftOption(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                addOption();
                            }
                        }}
                    />
                    <button type="button" className="pret-btn small secondary" onClick={addOption}>
                        <PretIcon name="plus" size={14} /> Ajouter
                    </button>
                </div>
            )}
            {options.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {options.map((opt, i) => (
                        <span key={`${opt}-${i}`} className="pret-option-chip">
                            <span>{opt}</span>
                            {!disabled && (
                                <button
                                    type="button"
                                    aria-label={`Retirer ${opt}`}
                                    onClick={() => onChange(options.filter((_, idx) => idx !== i))}
                                >
                                    <PretIcon name="close" size={13} />
                                </button>
                            )}
                        </span>
                    ))}
                </div>
            ) : (
                <small style={{ color: 'var(--warning)' }}>
                    Ajoutez au moins un choix pour cette liste déroulante.
                </small>
            )}
        </div>
    );
};

type AddModalState =
    | { type: 'advantage'; draft: PretAdvantageItem }
    | { type: 'custom-param'; draft: PretCustomParamItem }
    | { type: 'range'; draft: PretRangeItem }
    | { type: 'charge'; draft: PretChargeItem }
    | { type: 'rule'; draft: PretRuleItem }
    | { type: 'document'; draft: PretDocumentItem }
    | { type: 'front-step'; draft: PretWizardStepItem }
    | { type: 'workflow-step'; draft: PretWorkflowStepItem }
    | { type: 'workflow-transition'; wfIndex: number; draft: PretTransitionItem };

interface ConfirmState {
    title: string;
    message: string;
    onConfirm: () => void;
}

interface QuotaFieldWithAugmentationProps {
    kind: 'BUDGET' | 'PLACES';
    label: string;
    value: string | number | null | undefined;
    previousValue?: string | null | undefined;
    augmentation?: string | null | undefined;
    history?: PretQuotaAugmentationEntry[] | null | undefined;
    canWrite: boolean;
    allowAugment: boolean;
    onDirectChange: (nextVal: string | null) => void;
    onApplyAugment: (
        nextTotal: string,
        nextHistory: PretQuotaAugmentationEntry[],
        lastPrev: string,
        lastAdded: string
    ) => void;
    onUndoLastAugment: (
        restoredTotal: string,
        nextHistory: PretQuotaAugmentationEntry[],
        lastPrev: string | null,
        lastAdded: string | null
    ) => void;
}

const QuotaFieldWithAugmentation: React.FC<QuotaFieldWithAugmentationProps> = ({
    kind,
    label,
    value,
    previousValue,
    augmentation,
    history,
    canWrite,
    allowAugment,
    onDirectChange,
    onApplyAugment,
    onUndoLastAugment,
}) => {
    const isBudget = kind === 'BUDGET';
    const formatVal = (v: string | number) =>
        isBudget ? formatDh(String(v)) : `${Number(v || 0)} place${Number(v || 0) > 1 ? 's' : ''}`;

    const entries: PretQuotaAugmentationEntry[] = React.useMemo(() => {
        if (history && history.length > 0) return history;
        if (previousValue && augmentation && Number(augmentation) > 0) {
            const prev = Number(previousValue);
            const added = Number(augmentation);
            return [
                {
                    previousValue: String(prev),
                    addedAmount: String(added),
                    newTotal: String(prev + added),
                    createdAt: null,
                },
            ];
        }
        return [];
    }, [history, previousValue, augmentation]);

    const [augmentOpen, setAugmentOpen] = useState(false);
    const [pendingAdd, setPendingAdd] = useState('');

    const currentNum = Number(value || 0);
    const addedNum = Number(pendingAdd || 0);
    const previewTotal = currentNum + (addedNum > 0 ? addedNum : 0);

    const handleConfirmAugment = () => {
        if (!canWrite || addedNum <= 0) return;
        const nextTotal = String(currentNum + addedNum);
        const nowStr = new Date().toLocaleString('fr-FR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
        const newEntry: PretQuotaAugmentationEntry = {
            previousValue: String(currentNum),
            addedAmount: String(addedNum),
            newTotal,
            createdAt: nowStr,
        };
        const nextHistory = [...entries, newEntry];
        onApplyAugment(nextTotal, nextHistory, newEntry.previousValue, newEntry.addedAmount);
        setPendingAdd('');
        setAugmentOpen(false);
    };

    const handleUndoLast = () => {
        if (!canWrite || entries.length === 0) return;
        const last = entries[entries.length - 1];
        const remaining = entries.slice(0, -1);
        const prevEntry = remaining.length > 0 ? remaining[remaining.length - 1] : null;
        onUndoLastAugment(
            last.previousValue,
            remaining,
            prevEntry ? prevEntry.previousValue : null,
            prevEntry ? prevEntry.addedAmount : null
        );
    };

    return (
        <div className="pret-field full">
            <div className="pret-spread" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
                <label style={{ margin: 0 }}>{label}</label>
                {allowAugment && !augmentOpen && (
                    <button
                        type="button"
                        className="pret-btn small navy"
                        disabled={!canWrite || currentNum <= 0}
                        title={
                            !canWrite
                                ? `Désactivez d’abord la prestation pour ajuster ${isBudget ? 'le budget' : 'les places'}`
                                : currentNum <= 0
                                    ? `Saisissez d’abord ${isBudget ? 'un budget initial supérieur à 0 DH' : 'un nombre initial de places supérieur à 0'}`
                                    : `Augmenter ${isBudget ? 'le budget' : 'le nombre de places'} en conservant l’historique de chaque augmentation`
                        }
                        onClick={() => {
                            setPendingAdd('');
                            setAugmentOpen(true);
                        }}
                    >
                        <PretIcon name="plus" size={14} />{' '}
                        {isBudget ? 'Augmenter le budget' : 'Augmenter les places'}
                    </button>
                )}
            </div>

            <div style={{ maxWidth: 360 }}>
                <input
                    type="number"
                    min={0}
                    step={isBudget ? '1000' : '1'}
                    value={value ?? ''}
                    disabled={!canWrite || augmentOpen}
                    onKeyDown={(e) => preventNegativeKeyDown(e, isBudget)}
                    onChange={(e) => {
                        const v = sanitizeNonNegativeString(e.target.value, isBudget);
                        onDirectChange(v || null);
                    }}
                />
            </div>
            {value !== null && value !== undefined && String(value) !== '' && (
                <span className="pret-format-hint">{formatVal(value)}</span>
            )}

            {augmentOpen && canWrite && (
                <div
                    style={{
                        marginTop: 10,
                        padding: '12px 14px',
                        borderRadius: 10,
                        background: '#f8fbfc',
                        border: '1px solid var(--fos-cyan)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                    }}
                >
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                            gap: 12,
                        }}
                    >
                        <div className="pret-field">
                            <label>{isBudget ? 'Budget actuel (DH)' : 'Places actuelles'}</label>
                            <input value={formatVal(currentNum)} disabled />
                        </div>
                        <div className="pret-field">
                            <label>
                                {isBudget ? 'Montant à ajouter (+ DH)' : 'Places à ajouter (+)'}
                            </label>
                            <input
                                type="number"
                                min={1}
                                step={isBudget ? '1000' : '1'}
                                placeholder={isBudget ? 'Ex. 50000' : 'Ex. 20'}
                                value={pendingAdd}
                                onKeyDown={(e) => preventNegativeKeyDown(e, isBudget)}
                                onChange={(e) =>
                                    setPendingAdd(sanitizeNonNegativeString(e.target.value, isBudget))
                                }
                                autoFocus
                            />
                        </div>
                        <div className="pret-field">
                            <label>{isBudget ? 'Nouveau budget total' : 'Nouveau total places'}</label>
                            <div
                                style={{
                                    padding: '9px 12px',
                                    borderRadius: 9,
                                    background: '#eefaf3',
                                    border: '1px solid #b7e4c7',
                                    color: 'var(--success)',
                                    fontWeight: 750,
                                    fontSize: 14.5,
                                }}
                            >
                                {formatVal(previewTotal)}
                            </div>
                        </div>
                    </div>

                    <div className="pret-actions" style={{ justifyContent: 'flex-end', gap: 8 }}>
                        <button
                            type="button"
                            className="pret-btn small secondary"
                            onClick={() => {
                                setPendingAdd('');
                                setAugmentOpen(false);
                            }}
                        >
                            Annuler
                        </button>
                        <button
                            type="button"
                            className="pret-btn small"
                            disabled={addedNum <= 0}
                            onClick={handleConfirmAugment}
                        >
                            <PretIcon name="check" size={14} /> Appliquer l’augmentation
                        </button>
                    </div>
                </div>
            )}

            {entries.length > 0 && (
                <div
                    style={{
                        marginTop: 10,
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: '#f8fbfc',
                        border: '1px solid var(--line)',
                    }}
                >
                    <div className="pret-spread" style={{ marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
                        <strong style={{ fontSize: 12, color: 'var(--fos-navy)' }}>
                            Historique des augmentations ({entries.length})
                        </strong>
                        {canWrite && (
                            <button
                                type="button"
                                className="pret-btn small ghost"
                                onClick={handleUndoLast}
                                title="Annuler la dernière augmentation"
                            >
                                Annuler la dernière
                            </button>
                        )}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {entries.map((entry, i) => (
                            <div
                                key={`${i}-${entry.newTotal}-${entry.addedAmount}`}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                    flexWrap: 'wrap',
                                    fontSize: 12.5,
                                    padding: '5px 8px',
                                    borderRadius: 7,
                                    background: '#ffffff',
                                    border: '1px solid #e6eef2',
                                }}
                            >
                                <span>
                                    <strong style={{ color: 'var(--fos-navy)' }}>#{i + 1}</strong> ·{' '}
                                    {formatVal(entry.previousValue)}{' '}
                                    <strong style={{ color: 'var(--fos-pink)' }}>
                                        + {formatVal(entry.addedAmount)}
                                    </strong>{' '}
                                    →{' '}
                                    <strong style={{ color: 'var(--success)' }}>
                                        {formatVal(entry.newTotal)}
                                    </strong>
                                </span>
                                {entry.createdAt && (
                                    <small style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                                        {entry.createdAt}
                                    </small>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

interface PretParametricStudioProps {
    config: PretParametricConfig;
    onChange: (next: PretParametricConfig) => void;
    contextLabel: string;
    mode: 'type' | 'prestation';
    canWrite: boolean;
    isPublishedVersion?: boolean;
    activeTab: PretStudioTab;
    onTabChange: (tab: PretStudioTab) => void;
    extraGeneralSection?: React.ReactNode;
    tabFooter?: React.ReactNode;
}

export const PretParametricStudio: React.FC<PretParametricStudioProps> = ({
    config,
    onChange,
    contextLabel,
    mode,
    canWrite,
    activeTab,
    onTabChange,
    extraGeneralSection,
    tabFooter,
}) => {
    const toast = usePretToast();
    const [catalog, setCatalog] = useState<PretReferentielCatalog | null>(null);
    const [addModal, setAddModal] = useState<AddModalState | null>(null);
    const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
    const [durationUnitOverrides, setDurationUnitOverrides] = useState<Record<string, 'YEARS' | 'MONTHS'>>({});
    const [repaymentInstModeOverrides, setRepaymentInstModeOverrides] = useState<Record<string, 'RANGE' | 'FIXED'>>({});
    const [rangeQuotaModeOverrides, setRangeQuotaModeOverrides] = useState<Record<number, 'BUDGET' | 'PLACES'>>({});
    const [modalRangeQuotaMode, setModalRangeQuotaMode] = useState<'BUDGET' | 'PLACES'>('BUDGET');

    useEffect(() => {
        let mounted = true;
        pretReferentielApi
            .getCatalog()
            .then((data) => {
                if (mounted) setCatalog(data);
            })
            .catch(() => {
                // Silent fallback to built-in defaults
            });
        return () => {
            mounted = false;
        };
    }, []);

    const activeRuleTypes: PretRuleTypeReferentiel[] = (catalog?.eligibilityRuleTypes || []).filter((r) => r.active);
    const activeEchelles: PretReferentielItem[] =
        (catalog?.echelles || []).filter((e) => e.active).length > 0
            ? (catalog?.echelles || []).filter((e) => e.active)
            : FALLBACK_ECHELLES;
    const activeChargeTypes: PretReferentielItem[] =
        (catalog?.chargeTypes || []).filter((c) => c.active).length > 0
            ? (catalog?.chargeTypes || []).filter((c) => c.active)
            : FALLBACK_CHARGE_TYPES;
    const activeFrontStepTypes =
        (catalog?.frontStepTypes || []).filter((s) => s.active).length > 0
            ? (catalog?.frontStepTypes || [])
                .filter((s) => s.active)
                .map((s) => ({ value: s.code, label: s.label }))
            : STEP_TYPES;
    const activeWorkflowRoles =
        (catalog?.workflowRoles || []).filter((r) => r.active).length > 0
            ? (catalog?.workflowRoles || [])
                .filter((r) => r.active)
                .map((r) => ({ value: r.code, label: r.label }))
            : WORKFLOW_ROLES;

    const validation = validateParametricConfig(config, mode);

    const getLinkedValuesForRule = (ruleTypeCode: string): PretReferentielItem[] => {
        const found = (catalog?.eligibilityRuleTypes || []).find((r) => r.code === ruleTypeCode);
        return (found?.linkedValues || []).filter((v) => v.active);
    };

    const computeAutoMaxInstalments = (
        ranges: PretRangeItem[],
        beneficiaryType: string,
        mode: string,
        frequency: string,
        linkedRangeIndex?: number | null
    ): number | null => {
        const pop = (beneficiaryType || 'ALL').toUpperCase();
        const freqUpper = (frequency || '').toUpperCase();
        const isMonthly =
            freqUpper === 'MONTHLY'
                ? true
                : freqUpper === 'BIMONTHLY'
                    ? false
                    : (mode || '').toUpperCase() === 'SALAIRE' || (mode || '').toUpperCase() === 'PENSION';

        if (linkedRangeIndex != null && linkedRangeIndex >= 0 && linkedRangeIndex < (ranges || []).length) {
            const linked = ranges[linkedRangeIndex];
            if (linked && (linked.benefitKind || 'PRET').toUpperCase() !== 'DON') {
                if (linked.maxYears != null && linked.maxYears > 0) {
                    return isMonthly ? linked.maxYears * 12 : linked.maxYears * 6;
                }
                if (linked.maxMonths != null && linked.maxMonths > 0) {
                    return isMonthly ? linked.maxMonths : Math.max(1, Math.floor(linked.maxMonths / 2));
                }
            }
            return null;
        }

        const pretRanges = (ranges || []).filter(
            (r) =>
                (r.benefitKind || 'PRET').toUpperCase() !== 'DON' &&
                ((r.maxYears != null && r.maxYears > 0) || (r.maxMonths != null && r.maxMonths > 0))
        );
        if (pretRanges.length === 0) return null;

        const exactMatches = pretRanges.filter((r) => (r.beneficiaryType || 'ALL').toUpperCase() === pop);
        const allMatches = pretRanges.filter((r) => (r.beneficiaryType || 'ALL').toUpperCase() === 'ALL');
        const candidates = exactMatches.length > 0 ? exactMatches : allMatches.length > 0 ? allMatches : pretRanges;

        let best = 0;
        for (const r of candidates) {
            let count = 0;
            if (r.maxYears != null && r.maxYears > 0) {
                count = isMonthly ? r.maxYears * 12 : r.maxYears * 6;
            } else if (r.maxMonths != null && r.maxMonths > 0) {
                count = isMonthly ? r.maxMonths : Math.max(1, Math.floor(r.maxMonths / 2));
            }
            if (count > best) best = count;
        }
        return best > 0 ? best : null;
    };

    const computeRangeCeiling = (
        range: PretRangeItem | null | undefined,
        mode: string,
        frequency: string
    ): number | null => {
        if (!range || (range.benefitKind || 'PRET').toUpperCase() === 'DON') return null;
        const freqUpper = (frequency || '').toUpperCase();
        const isMonthly =
            freqUpper === 'MONTHLY'
                ? true
                : freqUpper === 'BIMONTHLY'
                ? false
                : (mode || '').toUpperCase() === 'SALAIRE' || (mode || '').toUpperCase() === 'PENSION';
        if (range.maxYears != null && range.maxYears > 0) {
            return isMonthly ? range.maxYears * 12 : range.maxYears * 6;
        }
        if (range.maxMonths != null && range.maxMonths > 0) {
            return isMonthly ? range.maxMonths : Math.max(1, Math.floor(range.maxMonths / 2));
        }
        return null;
    };

    const buildDefaultRepaymentsForRange = (
        range: PretRangeItem,
        rangeIndex: number | null
    ): PretRepaymentItem[] => {
        if ((range.benefitKind || 'PRET').toUpperCase() === 'DON') return [];
        const pop = (range.beneficiaryType || 'ALL').toUpperCase();
        const baseMeta = {
            rangeIndex,
            rangeId: range.id ?? null,
            minGrade: range.minGrade ?? null,
            maxGrade: range.maxGrade ?? null,
            amountCap: range.maxAmount ?? null,
        };
        const items: PretRepaymentItem[] = [];
        if (pop === 'ALL' || pop === 'ACTIVE') {
            const maxActive = computeRangeCeiling(range, 'PRIME', 'BIMONTHLY') ?? 18;
            items.push({
                ...baseMeta,
                beneficiaryType: 'ACTIVE',
                mode: 'PRIME',
                frequency: 'BIMONTHLY',
                minInstalments: 1,
                maxInstalments: maxActive,
            });
        }
        if (pop === 'ALL' || pop === 'RETIRED') {
            const maxRetired = computeRangeCeiling(range, 'PENSION', 'MONTHLY') ?? 36;
            items.push({
                ...baseMeta,
                beneficiaryType: 'RETIRED',
                mode: 'PENSION',
                frequency: 'MONTHLY',
                minInstalments: 1,
                maxInstalments: maxRetired,
            });
        }
        return items;
    };

    const syncRepaymentOptionsWithRanges = (
        nextRanges: PretRangeItem[],
        currentOptions: PretRepaymentItem[],
        editedRangePop?: string
    ): PretRepaymentItem[] => {
        const editedPop = (editedRangePop || 'ALL').toUpperCase();
        return currentOptions.map((opt) => {
            const optPop = (opt.beneficiaryType || 'ALL').toUpperCase();
            if (opt.rangeIndex == null && editedPop !== 'ALL' && optPop !== 'ALL' && optPop !== editedPop) {
                return opt;
            }
            const autoMax = computeAutoMaxInstalments(
                nextRanges,
                opt.beneficiaryType,
                opt.mode,
                opt.frequency,
                opt.rangeIndex
            );
            if (autoMax == null) return opt;
            return {
                ...opt,
                minInstalments: 1,
                maxInstalments: autoMax,
            };
        });
    };

    const isCmrChargeType = (ct: { code: string; label?: string }) =>
        ct.code.toUpperCase().includes('CMR') || (ct.label || '').toUpperCase().includes('CMR');

    const getChargeTypesForBeneficiary = (beneficiaryType?: string | null) => {
        const pop = (beneficiaryType || 'ALL').toUpperCase();
        if (pop === 'RETIRED') {
            const cmrOnly = activeChargeTypes.filter(isCmrChargeType);
            return cmrOnly.length > 0 ? cmrOnly : activeChargeTypes;
        }
        if (pop === 'ACTIVE') {
            const nonCmr = activeChargeTypes.filter((ct) => !isCmrChargeType(ct));
            return nonCmr.length > 0 ? nonCmr : activeChargeTypes;
        }
        return activeChargeTypes;
    };

    const resolveChargeTypeForBeneficiary = (beneficiaryType: string, currentChargeType?: string | null): string => {
        const allowed = getChargeTypesForBeneficiary(beneficiaryType);
        if (currentChargeType && allowed.some((ct) => ct.code === currentChargeType)) {
            return currentChargeType;
        }
        return allowed[0]?.code || currentChargeType || 'FRAIS_DOSSIER';
    };

    const CHARGE_CONDITION_FIELDS = [
        { value: 'NONE', label: 'Tous les dossiers (aucune condition)' },
        { value: 'DURATION_YEARS', label: 'Durée de remboursement (années)' },
        { value: 'DURATION_MONTHS', label: 'Durée de remboursement (mois)' },
        { value: 'INSTALMENTS', label: 'Nombre d’échéances choisi' },
        { value: 'AMOUNT', label: 'Montant demandé (DH)' },
        { value: 'GRADE', label: 'Échelle de l’adhérent' },
        { value: 'REPAYMENT_MODE', label: 'Mode de prélèvement' },
    ];

    const CHARGE_NUMERIC_OPS = [
        { value: 'BETWEEN', label: 'Compris entre (inclus)' },
        { value: 'GT', label: 'Supérieur à (>)' },
        { value: 'GTE', label: 'Supérieur ou égal à (≥)' },
        { value: 'LT', label: 'Inférieur à (<)' },
        { value: 'LTE', label: 'Inférieur ou égal à (≤)' },
        { value: 'EQ', label: 'Égal à (=)' },
    ];

    const renderChargeConditionControls = (
        charge: PretChargeItem,
        disabled: boolean,
        onPatch: (patch: Partial<PretChargeItem>) => void
    ) => {
        const field = (charge.conditionField || 'NONE').toUpperCase();
        const op = (charge.conditionOperator || (field === 'REPAYMENT_MODE' ? 'EQ' : 'BETWEEN')).toUpperCase();
        const fieldLabel =
            CHARGE_CONDITION_FIELDS.find((f) => f.value === field)?.label || field;
        const unit =
            field === 'DURATION_YEARS'
                ? 'ans'
                : field === 'DURATION_MONTHS'
                    ? 'mois'
                    : field === 'AMOUNT'
                        ? 'DH'
                        : field === 'INSTALMENTS'
                            ? 'échéances'
                            : '';

        const summary =
            field === 'NONE'
                ? 'Applicable à tous les dossiers'
                : op === 'BETWEEN'
                    ? `Appliquée si ${fieldLabel} compris entre ${charge.conditionValue || '?'} et ${charge.conditionValueMax || '?'} ${unit} inclus`
                    : `Appliquée si ${fieldLabel} ${op === 'GT'
                        ? '>'
                        : op === 'GTE'
                            ? '≥'
                            : op === 'LT'
                                ? '<'
                                : op === 'LTE'
                                    ? '≤'
                                    : op === 'NEQ'
                                        ? '≠'
                                        : '='
                    } ${charge.conditionValue || '?'} ${unit}`;

        return (
            <div
                style={{
                    padding: '10px 14px',
                    borderRadius: 10,
                    background: '#f8fafc',
                    border: '1px solid var(--line)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <strong style={{ fontSize: 12.5, color: 'var(--fos-navy)' }}>
                        Condition d’application (optionnelle)
                    </strong>
                </div>
                <div className="pret-formgrid">
                    <div className="pret-field">
                        <label>Critère du dossier</label>
                        <select
                            value={field}
                            disabled={disabled}
                            onChange={(e) => {
                                const nextF = e.target.value;
                                if (nextF === 'NONE') {
                                    onPatch({
                                        conditionField: null,
                                        conditionOperator: null,
                                        conditionValue: null,
                                        conditionValueMax: null,
                                    });
                                } else {
                                    onPatch({
                                        conditionField: nextF,
                                        conditionOperator: nextF === 'REPAYMENT_MODE' ? 'EQ' : 'BETWEEN',
                                        conditionValue: nextF === 'REPAYMENT_MODE' ? 'PRIME' : '',
                                        conditionValueMax: '',
                                    });
                                }
                            }}
                        >
                            {CHARGE_CONDITION_FIELDS.map((f) => (
                                <option key={f.value} value={f.value}>
                                    {f.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {field !== 'NONE' && (
                        <>
                            <div className="pret-field">
                                <label>Opérateur</label>
                                <select
                                    value={op}
                                    disabled={disabled}
                                    onChange={(e) =>
                                        onPatch({
                                            conditionOperator: e.target.value,
                                            conditionValueMax:
                                                e.target.value === 'BETWEEN' ? charge.conditionValueMax || '' : null,
                                        })
                                    }
                                >
                                    {field === 'REPAYMENT_MODE' ? (
                                        <>
                                            <option value="EQ">Égal à (=)</option>
                                            <option value="NEQ">Différent de (≠)</option>
                                        </>
                                    ) : (
                                        CHARGE_NUMERIC_OPS.map((o) => (
                                            <option key={o.value} value={o.value}>
                                                {o.label}
                                            </option>
                                        ))
                                    )}
                                </select>
                            </div>

                            {field === 'REPAYMENT_MODE' ? (
                                <div className="pret-field">
                                    <label>Mode de prélèvement</label>
                                    <select
                                        value={charge.conditionValue || 'PRIME'}
                                        disabled={disabled}
                                        onChange={(e) => onPatch({ conditionValue: e.target.value })}
                                    >
                                        <option value="PRIME">PRIME</option>
                                        <option value="SALAIRE">SALAIRE</option>
                                        <option value="PENSION">PENSION</option>
                                    </select>
                                </div>
                            ) : op === 'BETWEEN' ? (
                                <>
                                    <div className="pret-field">
                                        <label>Valeur min ({unit || 'val'}) *</label>
                                        <input
                                            type="number"
                                            min={0}
                                            step="any"
                                            placeholder="Ex. 5"
                                            disabled={disabled}
                                            onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                            value={charge.conditionValue || ''}
                                            onChange={(e) =>
                                                onPatch({
                                                    conditionValue: sanitizeNonNegativeString(e.target.value, true),
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Valeur max ({unit || 'val'}) *</label>
                                        <input
                                            type="number"
                                            min={0}
                                            step="any"
                                            placeholder="Ex. 10"
                                            disabled={disabled}
                                            onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                            value={charge.conditionValueMax || ''}
                                            onChange={(e) =>
                                                onPatch({
                                                    conditionValueMax: sanitizeNonNegativeString(e.target.value, true),
                                                })
                                            }
                                        />
                                    </div>
                                </>
                            ) : (
                                <div className="pret-field">
                                    <label>Valeur de référence ({unit || 'val'}) *</label>
                                    <input
                                        type="number"
                                        min={0}
                                        step="any"
                                        placeholder="Ex. 10"
                                        disabled={disabled}
                                        onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                        value={charge.conditionValue || ''}
                                        onChange={(e) =>
                                            onPatch({
                                                conditionValue: sanitizeNonNegativeString(e.target.value, true),
                                            })
                                        }
                                    />
                                </div>
                            )}
                        </>
                    )}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--muted)', paddingTop: 2 }}>
                    {summary.trim()}
                </div>
            </div>
        );
    };

    const moveItem = <T,>(arr: T[], index: number, delta: number): T[] => {
        const target = index + delta;
        if (target < 0 || target >= arr.length) return arr;
        const copy = [...arr];
        const [moved] = copy.splice(index, 1);
        copy.splice(target, 0, moved);
        return copy;
    };

    const askDelete = (label: string, onDelete: () => void) => {
        setConfirmState({
            title: 'Confirmer la suppression',
            message: `Voulez-vous vraiment retirer « ${label} » ? N’oubliez pas d’enregistrer vos modifications ensuite.`,
            onConfirm: () => {
                onDelete();
                setConfirmState(null);
                toast.warning('Élément retiré', `« ${label} » a été retiré. Enregistrez pour valider.`);
            },
        });
    };

    const countForTab = (key: PretStudioTab): number => {
        switch (key) {
            case 'info':
                return config.advantages?.length || 0;
            case 'custom-params':
                return config.customParameters?.length || 0;
            case 'amounts':
                return (config.amountRanges?.length || 0) + (config.repaymentOptions?.length || 0);
            case 'charges':
                return config.charges?.length || 0;
            case 'rules':
                return config.eligibilityRules?.length || 0;
            case 'documents':
                return config.requiredDocuments?.length || 0;
            case 'front-steps':
                return config.frontSteps?.length || 0;
            case 'workflow':
                return config.workflowSteps?.length || 0;
        }
    };

    const commitAddModal = (e: React.FormEvent) => {
        e.preventDefault();
        if (!addModal) return;

        switch (addModal.type) {
            case 'advantage':
                onChange({ ...config, advantages: [addModal.draft, ...config.advantages] });
                toast.success('Avantage ajouté', `« ${addModal.draft.titleFr} » ajouté.`);
                break;
            case 'custom-param':
                onChange({
                    ...config,
                    customParameters: [addModal.draft, ...config.customParameters].map((p, i) => ({
                        ...p,
                        displayOrder: i + 1,
                    })),
                });
                toast.success('Paramètre ajouté', `« ${addModal.draft.label} » ajouté.`);
                break;
            case 'range': {
                const isDonRange =
                    (config.nature || 'PRET').toUpperCase() === 'DON' ||
                    (addModal.draft.benefitKind || 'PRET').toUpperCase() === 'DON';
                const rawMode = (addModal.draft.calculationMode || (isDonRange ? 'FIXED' : 'RANGE')).toUpperCase();
                const calcMode = isDonRange && rawMode === 'RANGE' ? 'FIXED' : rawMode;
                const minA = Number(addModal.draft.minAmount || 0);
                const maxA = Number(addModal.draft.maxAmount || 0);
                const stepA = Number(addModal.draft.stepAmount || 0);
                const pct = Number(addModal.draft.percentageRate || 0);
                const effDraftBudget = resolveEffectiveBudgetForRange(config, addModal.draft);
                if (calcMode === 'PERCENTAGE') {
                    if (pct <= 0 || pct > 100) {
                        toast.warning('Pourcentage invalide', 'Le pourcentage doit être compris entre 0 et 100 %.');
                        return;
                    }
                } else if (calcMode === 'FIXED') {
                    if (minA <= 0) {
                        toast.warning('Montant fixe invalide', 'Le montant fixe doit être supérieur à 0 DH.');
                        return;
                    }
                    if (effDraftBudget != null && minA > effDraftBudget) {
                        toast.warning(
                            'Budget dépassé',
                            `Le montant fixe (${formatDh(minA)}) ne peut pas dépasser le budget alloué (${formatDh(effDraftBudget)}).`
                        );
                        return;
                    }
                } else {
                    const spread = maxA - minA;
                    if (minA < 0 || maxA < minA || stepA <= 0) {
                        toast.warning('Plage invalide', 'Vérifiez que Montant max ≥ Montant min ≥ 0 et Palier > 0.');
                        return;
                    }
                    if (spread > 0 && stepA > spread) {
                        toast.warning(
                            'Palier invalide',
                            `Le palier (${formatDh(stepA)}) ne peut pas dépasser l’écart entre montant max et min (${formatDh(spread)}).`
                        );
                        return;
                    }
                    if (spread > 0 && Math.abs(spread % stepA) > 0.001 && Math.abs((spread % stepA) - stepA) > 0.001) {
                        toast.warning(
                            'Palier invalide',
                            `Le palier (${formatDh(stepA)}) doit diviser exactement l’écart entre min et max (${formatDh(spread)}).`
                        );
                        return;
                    }
                    if (effDraftBudget != null && maxA > effDraftBudget) {
                        toast.warning(
                            'Budget dépassé',
                            `Le montant maximal (${formatDh(maxA)}) ne peut pas dépasser le budget alloué (${formatDh(effDraftBudget)}).`
                        );
                        return;
                    }
                }
                if (
                    addModal.draft.minGrade != null &&
                    addModal.draft.maxGrade != null &&
                    addModal.draft.maxGrade < addModal.draft.minGrade
                ) {
                    toast.warning('Échelles invalides', 'L’échelle maximale doit être supérieure ou égale à l’échelle minimale.');
                    return;
                }
                const normalizedDraft = {
                    ...addModal.draft,
                    maxAmount: calcMode === 'FIXED' ? addModal.draft.minAmount : addModal.draft.maxAmount,
                    stepAmount: calcMode === 'RANGE' ? addModal.draft.stepAmount : '0',
                    displayOrder: 1,
                };
                const nextRanges = [normalizedDraft, ...config.amountRanges].map((r, i) => ({
                    ...r,
                    displayOrder: i + 1,
                }));
                const shiftedExistingRepayments = config.repaymentOptions.map((o) =>
                    o.rangeIndex != null ? { ...o, rangeIndex: o.rangeIndex + 1 } : o
                );
                const newFormulaRepayments: PretRepaymentItem[] = isDonRange
                    ? []
                    : buildDefaultRepaymentsForRange(normalizedDraft, 0);
                onChange({
                    ...config,
                    amountRanges: nextRanges,
                    repaymentOptions: isDonRange
                        ? shiftedExistingRepayments
                        : [...newFormulaRepayments, ...shiftedExistingRepayments],
                });
                toast.success('Formule ajoutée', `« ${addModal.draft.label} » ajoutée.`);
                break;
            }
            case 'charge':
                onChange({ ...config, charges: [addModal.draft, ...config.charges] });
                toast.success('Charge ajoutée', `« ${addModal.draft.description || addModal.draft.chargeType} » ajoutée.`);
                break;
            case 'rule':
                onChange({
                    ...config,
                    eligibilityRules: [addModal.draft, ...config.eligibilityRules].map((r, i) => ({
                        ...r,
                        displayOrder: i + 1,
                    })),
                });
                toast.success('Condition ajoutée', `« ${addModal.draft.label} » ajoutée.`);
                break;
            case 'document':
                onChange({
                    ...config,
                    requiredDocuments: [addModal.draft, ...config.requiredDocuments].map((d, i) => ({
                        ...d,
                        displayOrder: i + 1,
                    })),
                });
                toast.success('Pièce justificative ajoutée', `« ${addModal.draft.label} » ajoutée.`);
                break;
            case 'front-step':
                onChange({
                    ...config,
                    frontSteps: [addModal.draft, ...config.frontSteps].map((s, i) => ({
                        ...s,
                        stepOrder: i + 1,
                    })),
                });
                toast.success('Étape adhérent ajoutée', `« ${addModal.draft.label} » ajoutée au parcours.`);
                break;
            case 'workflow-step':
                onChange({
                    ...config,
                    workflowSteps: [addModal.draft, ...config.workflowSteps].map((w, i) => ({
                        ...w,
                        stepOrder: i + 1,
                    })),
                });
                toast.success('Étape workflow ajoutée', `« ${addModal.draft.backofficeLabel} » ajoutée.`);
                break;
            case 'workflow-transition': {
                const next = [...config.workflowSteps];
                const target = next[addModal.wfIndex];
                if (target) {
                    next[addModal.wfIndex] = {
                        ...target,
                        transitions: [addModal.draft, ...(target.transitions || [])],
                    };
                    onChange({ ...config, workflowSteps: next });
                    toast.success('Décision ajoutée', `Bouton « ${addModal.draft.actionLabel} » ajouté.`);
                }
                break;
            }
        }
        setAddModal(null);
    };

    const modalTitle = (() => {
        if (!addModal) return '';
        switch (addModal.type) {
            case 'advantage':
                return 'Ajouter un avantage';
            case 'custom-param':
                return 'Créer un paramètre personnalisé';
            case 'range':
                return 'Ajouter une plage de montant';
            case 'charge':
                return 'Ajouter une charge / frais';
            case 'rule':
                return 'Ajouter une condition d’éligibilité';
            case 'document':
                return 'Ajouter une pièce justificative';
            case 'front-step':
                return 'Ajouter une étape Adhérent (Front)';
            case 'workflow-step':
                return 'Ajouter un statut au Workflow Unifié';
            case 'workflow-transition':
                return 'Ajouter un bouton de décision / transition';
        }
    })();

    const wfStepCodes = config.workflowSteps.map((w) => ({
        value: w.code,
        label: `${w.backofficeLabel} (${w.code})`,
    }));

    const renderThresholdSelect = (
        ruleTypeCode: string,
        currentVal: string,
        disabled: boolean,
        onSelectChange: (nextVal: string) => void
    ) => {
        const linked = getLinkedValuesForRule(ruleTypeCode);
        if (ruleTypeCode === 'FINANCIAL_SITUATION_REGULAR') {
            const defaultImpayeItems = [
                { code: 'impayes_cotisation', label: 'Impayés cotisation (= 0)' },
                { code: 'impayes_prets_sur_prime', label: 'Impayés prêts sur prime (= 0)' },
                { code: 'impayes_pret_sur_salaire', label: 'Impayés prêt sur salaire (= 0)' },
                { code: 'releve', label: 'Relevé (= 0)' },
                { code: 'reste_karia', label: 'Reste Karia (= 0)' },
            ];
            const impayeItems =
                linked.filter((v) => v.code.toUpperCase() !== 'ALL').length > 0
                    ? linked.filter((v) => v.code.toUpperCase() !== 'ALL').map((v) => ({ code: v.code, label: v.label }))
                    : defaultImpayeItems;
            const allCodes = impayeItems.map((i) => i.code);
            const raw = (currentVal || '').trim();
            const isAll = raw.toUpperCase() === 'ALL';
            const selectedSet = new Set(
                isAll
                    ? allCodes
                    : raw
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
            );
            const allChecked = allCodes.length > 0 && allCodes.every((c) => selectedSet.has(c));

            const toggleCode = (code: string, checked: boolean) => {
                const next = new Set(selectedSet);
                if (checked) next.add(code);
                else next.delete(code);
                const ordered = allCodes.filter((c) => next.has(c));
                if (ordered.length === allCodes.length) {
                    onSelectChange('ALL');
                } else {
                    onSelectChange(ordered.join(','));
                }
            };

            return (
                <div
                    style={{
                        border: '1px solid var(--line)',
                        borderRadius: 10,
                        padding: '10px 12px',
                        background: '#fff',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                    }}
                >
                    <label
                        className="pret-check"
                        style={{
                            paddingBottom: 6,
                            borderBottom: '1px solid var(--line)',
                            color: 'var(--fos-navy)',
                            fontWeight: 700,
                        }}
                    >
                        <input
                            type="checkbox"
                            checked={allChecked}
                            disabled={disabled}
                            onChange={(e) => onSelectChange(e.target.checked ? 'ALL' : '')}
                        />
                        <span>Tous les impayés (= 0)</span>
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px' }}>
                        {impayeItems.map((item) => (
                            <label key={item.code} className="pret-check">
                                <input
                                    type="checkbox"
                                    checked={selectedSet.has(item.code)}
                                    disabled={disabled}
                                    onChange={(e) => toggleCode(item.code, e.target.checked)}
                                />
                                <span>{item.label}</span>
                            </label>
                        ))}
                    </div>
                </div>
            );
        }
        const hasCurrent = linked.some((v) => v.code === currentVal);
        if (linked.length === 0) {
            return (
                <input
                    value={currentVal}
                    disabled={disabled}
                    placeholder="Définissez des valeurs dans Paramètres…"
                    onChange={(e) => onSelectChange(e.target.value)}
                />
            );
        }
        return (
            <select
                value={currentVal}
                disabled={disabled}
                onChange={(e) => onSelectChange(e.target.value)}
            >
                {!hasCurrent && currentVal && <option value={currentVal}>{currentVal}</option>}
                {linked.map((v) => (
                    <option key={v.id} value={v.code}>
                        {v.label}
                    </option>
                ))}
            </select>
        );
    };

    const renderRuleComparisonControls = (
        rule: PretRuleItem,
        disabled: boolean,
        onPatch: (patch: Partial<PretRuleItem>) => void,
        autoFillLabel = false
    ) => {
        const dynamic = isDynamicFieldRule(rule.ruleType);
        const selectedField = getAdherentFieldByKey(rule.adherentField);
        const operators = getOperatorsForRule(rule.ruleType, rule.adherentField);
        const normalizedOp =
            operators.some((o) => o.code === (rule.operator || '').toUpperCase())
                ? (rule.operator || '').toUpperCase()
                : operators[0]?.code || 'EQ';
        const hideRefVal = dynamic && isValuelessOperator(normalizedOp);
        const builtInMeta = BUILTIN_RULE_META[(rule.ruleType || '').toUpperCase()];
        const hasCustomRuleInList = activeRuleTypes.some((rt) => rt.code === 'CUSTOM_ADHERENT_FIELD');
        const formulaPreview = formatRuleFormulaPreview({ ...rule, operator: normalizedOp });

        const profilFields = ADHERENT_FIELD_CATALOG.filter((f) => f.group === 'Profil Adhérent');
        const situationFields = ADHERENT_FIELD_CATALOG.filter((f) => f.group === 'Situation familiale & financière');

        return (
            <>
                <div className="pret-field">
                    <label>Type de règle de contrôle *</label>
                    <select
                        value={rule.ruleType}
                        disabled={disabled}
                        onChange={(e) => {
                            const nextType = e.target.value;
                            const nextDynamic = isDynamicFieldRule(nextType);
                            const found = activeRuleTypes.find((rt) => rt.code === nextType);
                            const nextFieldKey = nextDynamic
                                ? rule.adherentField || ADHERENT_FIELD_CATALOG[0].key
                                : null;
                            const nextOp = getDefaultOperatorForRule(nextType, nextFieldKey);
                            const linked = getLinkedValuesForRule(nextType);
                            let nextRefVal = linked[0]?.code || '';
                            if (nextDynamic) {
                                const fObj = getAdherentFieldByKey(nextFieldKey);
                                nextRefVal = fObj?.enumOptions?.[0]?.value || '';
                            }
                            const patch: Partial<PretRuleItem> = {
                                ruleType: nextType,
                                adherentField: nextFieldKey,
                                operator: nextOp,
                                referenceValue: nextRefVal,
                            };
                            if (autoFillLabel) {
                                patch.label = nextDynamic
                                    ? getAdherentFieldByKey(nextFieldKey)?.label || ''
                                    : found?.label || rule.label;
                                patch.labelAr = nextDynamic ? '' : found?.labelAr || rule.labelAr;
                            }
                            onPatch(patch);
                        }}
                    >
                        {!hasCustomRuleInList && (
                            <option value="CUSTOM_ADHERENT_FIELD">
                                Condition personnalisée sur un champ Adhérent
                            </option>
                        )}
                        {!activeRuleTypes.some((rt) => rt.code === rule.ruleType) &&
                            rule.ruleType &&
                            rule.ruleType !== 'CUSTOM_ADHERENT_FIELD' && (
                                <option value={rule.ruleType}>{rule.ruleType}</option>
                            )}
                        {activeRuleTypes.map((rt) => (
                            <option key={rt.id} value={rt.code}>
                                {rt.label}
                            </option>
                        ))}
                    </select>
                </div>

                {dynamic ? (
                    <div className="pret-field">
                        <label>Champ Adhérent à comparer *</label>
                        <select
                            value={rule.adherentField || ''}
                            disabled={disabled}
                            onChange={(e) => {
                                const nextFieldKey = e.target.value;
                                const fObj = getAdherentFieldByKey(nextFieldKey);
                                const nextOps = getOperatorsForRule(rule.ruleType, nextFieldKey);
                                const nextOp = nextOps.some((o) => o.code === normalizedOp)
                                    ? normalizedOp
                                    : getDefaultOperatorForRule(rule.ruleType, nextFieldKey);
                                const nextRefVal = fObj?.enumOptions?.[0]?.value || '';
                                const patch: Partial<PretRuleItem> = {
                                    adherentField: nextFieldKey,
                                    operator: nextOp,
                                    referenceValue: nextRefVal,
                                };
                                if (autoFillLabel && fObj) {
                                    patch.label = fObj.label;
                                }
                                onPatch(patch);
                            }}
                        >
                            <option value="">— Sélectionner un champ Adhérent —</option>
                            <optgroup label="Profil Adhérent">
                                {profilFields.map((f) => (
                                    <option key={f.key} value={f.key}>
                                        {f.label}
                                    </option>
                                ))}
                            </optgroup>
                            <optgroup label="Situation familiale & financière">
                                {situationFields.map((f) => (
                                    <option key={f.key} value={f.key}>
                                        {f.label}
                                    </option>
                                ))}
                            </optgroup>
                        </select>
                    </div>
                ) : (
                    <div className="pret-field">
                        <label>Donnée Adhérent évaluée</label>
                        <input
                            value={builtInMeta?.adherentSourceLabel || 'Profil Adhérent'}
                            disabled
                        />
                    </div>
                )}

                <div className="pret-field">
                    <label>Opérateur de comparaison *</label>
                    <select
                        value={normalizedOp}
                        disabled={disabled || operators.length <= 1}
                        onChange={(e) => {
                            const nextOp = e.target.value;
                            onPatch({
                                operator: nextOp,
                                referenceValue: isValuelessOperator(nextOp) ? '' : rule.referenceValue || '',
                            });
                        }}
                    >
                        {operators.map((op) => (
                            <option key={op.code} value={op.code}>
                                {op.label}
                            </option>
                        ))}
                    </select>
                </div>

                {!hideRefVal && (
                    <div
                        className={
                            rule.ruleType === 'FINANCIAL_SITUATION_REGULAR'
                                ? 'pret-field full'
                                : 'pret-field'
                        }
                    >
                        <label>
                            {rule.ruleType === 'FINANCIAL_SITUATION_REGULAR'
                                ? 'Impayés à contrôler (= 0) *'
                                : normalizedOp === 'IN' || normalizedOp === 'NOT_IN'
                                    ? 'Valeurs attendues (séparées par virgule) *'
                                    : 'Seuil / Valeur de référence *'}
                        </label>
                        {dynamic ? (
                            selectedField?.enumOptions &&
                                normalizedOp !== 'IN' &&
                                normalizedOp !== 'NOT_IN' ? (
                                <select
                                    value={rule.referenceValue || selectedField.enumOptions[0]?.value || ''}
                                    disabled={disabled}
                                    onChange={(e) => onPatch({ referenceValue: e.target.value })}
                                >
                                    {selectedField.enumOptions.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            ) : selectedField?.valueType === 'NUMBER' &&
                                normalizedOp !== 'IN' &&
                                normalizedOp !== 'NOT_IN' ? (
                                <input
                                    type="number"
                                    step="any"
                                    value={rule.referenceValue || ''}
                                    disabled={disabled}
                                    placeholder={selectedField.placeholder || 'Ex. 0'}
                                    onChange={(e) => onPatch({ referenceValue: e.target.value })}
                                />
                            ) : (
                                <input
                                    type="text"
                                    value={rule.referenceValue || ''}
                                    disabled={disabled}
                                    placeholder={
                                        normalizedOp === 'IN' || normalizedOp === 'NOT_IN'
                                            ? 'Ex. DGI, TGR, MEF'
                                            : selectedField?.placeholder || 'Saisissez la valeur attendue…'
                                    }
                                    onChange={(e) => onPatch({ referenceValue: e.target.value })}
                                />
                            )
                        ) : (
                            renderThresholdSelect(
                                rule.ruleType,
                                rule.referenceValue || '',
                                disabled,
                                (nextVal) => onPatch({ referenceValue: nextVal })
                            )
                        )}
                    </div>
                )}

                {formulaPreview && (
                    <div className="pret-field full">
                        <div
                            style={{
                                padding: '8px 12px',
                                borderRadius: 9,
                                background: '#eef6f9',
                                border: '1px solid #cce3ec',
                                fontSize: 12.5,
                                color: 'var(--fos-navy)',
                            }}
                        >
                            <strong>Condition évaluée :</strong> {formulaPreview}
                        </div>
                    </div>
                )}
            </>
        );
    };

    return (
        <>
            <div className="pret-config-layout">
                <aside className="pret-config-menu" aria-label="Sections de paramétrage">
                    {PRET_STUDIO_TABS.map((tab) => {
                        const errCount = validation.byTab[tab.key].length;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                className={`pret-config-btn${activeTab === tab.key ? ' active' : ''}`}
                                onClick={() => onTabChange(tab.key)}
                            >
                                <span>{tab.label}</span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                    {errCount > 0 && (
                                        <span
                                            className="pret-config-err-dot"
                                            title={`${errCount} point(s) à corriger dans cette section`}
                                        >
                                            !
                                        </span>
                                    )}
                                    <span className="pret-config-count">{countForTab(tab.key)}</span>
                                </span>
                            </button>
                        );
                    })}
                </aside>

                <div className="pret-stack">
                    {validation.byTab[activeTab].length > 0 && (
                        <div className="pret-validation-box" role="alert">
                            <strong>Points à vérifier dans cette section :</strong>
                            <ul>
                                {validation.byTab[activeTab].map((msg, i) => (
                                    <li key={i}>{msg}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* TAB 1: INFORMATIONS & AVANTAGES */}
                    {activeTab === 'info' && (
                        <div className="pret-panel">
                            {extraGeneralSection}

                            <PretCollapsibleSection
                                title={
                                    mode === 'type'
                                        ? 'Paramètres par défaut & Avantages hérités'
                                        : '1. Informations générales & Avantages'
                                }
                            >
                                <div className="pret-formgrid">
                                    {mode === 'prestation' && (
                                        <>
                                            <div className="pret-field">
                                                <label>Titre de la campagne (FR) *</label>
                                                <input
                                                    value={config.campaignTitle || ''}
                                                    disabled={!canWrite}
                                                    onChange={(e) => onChange({ ...config, campaignTitle: e.target.value })}
                                                />
                                            </div>
                                            <div className="pret-field">
                                                <label>Titre de la campagne (AR)</label>
                                                <PretArabicInput
                                                    value={config.campaignTitleAr || ''}
                                                    disabled={!canWrite}
                                                    onChange={(v) => onChange({ ...config, campaignTitleAr: v })}
                                                />
                                            </div>
                                        </>
                                    )}
                                    <div className="pret-field">
                                        <label>
                                            Date et heure d’ouverture {mode === 'type' ? '(par défaut)' : ''}
                                        </label>
                                        <PretDateTime24Input
                                            date={config.startDate}
                                            time={config.startTime}
                                            defaultTime="00:00"
                                            disabled={!canWrite}
                                            onChange={(nextDate, nextTime) =>
                                                onChange({
                                                    ...config,
                                                    startDate: nextDate,
                                                    startTime: nextTime,
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>
                                            Date et heure de clôture {mode === 'type' ? '(par défaut)' : ''}
                                        </label>
                                        <PretDateTime24Input
                                            date={config.endDate}
                                            time={config.endTime}
                                            minDate={config.startDate}
                                            defaultTime="23:59"
                                            disabled={!canWrite}
                                            invalid={Boolean(
                                                config.startDate &&
                                                    config.endDate &&
                                                    (config.endDate < config.startDate ||
                                                        (config.endDate === config.startDate &&
                                                            (config.endTime || '23:59') <=
                                                                (config.startTime || '00:00')))
                                            )}
                                            onChange={(nextDate, nextTime) =>
                                                onChange({
                                                    ...config,
                                                    endDate: nextDate,
                                                    endTime: nextTime,
                                                })
                                            }
                                        />
                                        {config.startDate &&
                                            config.endDate &&
                                            (config.endDate < config.startDate ? (
                                                <span className="pret-field-error">
                                                    La date de clôture ne peut pas être antérieure à la date d’ouverture.
                                                </span>
                                            ) : config.endDate === config.startDate &&
                                              (config.endTime || '23:59') <= (config.startTime || '00:00') ? (
                                                <span className="pret-field-error">
                                                    L’heure de clôture doit être strictement postérieure à l’heure
                                                    d’ouverture.
                                                </span>
                                            ) : null)}
                                    </div>
                                    <div className="pret-field">
                                        <label>Nature de la prestation *</label>
                                        <select
                                            value={(config.nature || 'PRET').toUpperCase()}
                                            disabled={!canWrite}
                                            onChange={(e) => {
                                                const nextNature = e.target.value;
                                                const updatedRanges =
                                                    nextNature === 'DON'
                                                        ? config.amountRanges.map((r) => {
                                                            const curMode = (r.calculationMode || 'RANGE').toUpperCase();
                                                            const nextMode = curMode === 'PERCENTAGE' ? 'PERCENTAGE' : 'FIXED';
                                                            return {
                                                                ...r,
                                                                benefitKind: 'DON',
                                                                calculationMode: nextMode,
                                                                maxAmount: nextMode === 'FIXED' ? r.minAmount : r.maxAmount,
                                                                stepAmount: '0',
                                                                maxYears: null,
                                                                maxMonths: null,
                                                            };
                                                        })
                                                        : config.amountRanges;
                                                onChange({
                                                    ...config,
                                                    nature: nextNature,
                                                    processingMode:
                                                        nextNature === 'DON'
                                                            ? 'AUTOMATIC'
                                                            : config.processingMode || 'MANUAL',
                                                    annualRate: nextNature === 'DON' ? '0' : config.annualRate,
                                                    amountRanges: updatedRanges,
                                                });
                                            }}
                                        >
                                            {NATURE_OPTIONS.map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="pret-field">
                                        <label>Mode de traitement</label>
                                        <select
                                            value={(config.processingMode || 'MANUAL').toUpperCase()}
                                            disabled={!canWrite}
                                            onChange={(e) => {
                                                const nextMode = e.target.value;
                                                onChange({
                                                    ...config,
                                                    processingMode: nextMode,
                                                    primeFirstDueShift:
                                                        nextMode === 'AUTOMATIC' ? 0 : config.primeFirstDueShift ?? 0,
                                                });
                                            }}
                                        >
                                            {PROCESSING_MODE_OPTIONS.map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    {(config.nature || 'PRET').toUpperCase() !== 'DON' &&
                                        (config.processingMode || 'MANUAL').toUpperCase() !== 'AUTOMATIC' && (
                                            <div className="pret-field">
                                                <label>Décalage 1ère échéance sur prime (n échéances)</label>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    step={1}
                                                    disabled={!canWrite}
                                                    onKeyDown={preventNegativeKeyDown}
                                                    value={config.primeFirstDueShift ?? 0}
                                                    onChange={(e) => {
                                                        const n = parseNonNegativeInt(e.target.value);
                                                        onChange({
                                                            ...config,
                                                            primeFirstDueShift: n ?? 0,
                                                        });
                                                    }}
                                                />
                                                <span className="pret-format-hint">
                                                    Nombre d’échéances bimestrielles de décalage après la date calculée par
                                                    la règle du 21 du mois (0 = aucun décalage).
                                                </span>
                                            </div>
                                        )}
                                    <div className="pret-field">
                                        <label>Saisie du RIB du notaire (Gestionnaire métier)</label>
                                        <select
                                            value={(config.notaryRibPhase || 'NONE').toUpperCase()}
                                            disabled={!canWrite}
                                            onChange={(e) =>
                                                onChange({ ...config, notaryRibPhase: e.target.value })
                                            }
                                        >
                                            <option value="NONE">Non requis (sans notaire)</option>
                                            <option value="CREATION">
                                                Dès la création de la demande (scan RIB / engagement joint)
                                            </option>
                                            <option value="COMPLEMENT">
                                                Lors de la phase de complément du dossier (documents physiques)
                                            </option>
                                        </select>
                                        <span className="pret-format-hint">
                                            L’adhérent ne saisit jamais le RIB du notaire : il joint uniquement le scan ou
                                            les pièces physiques ; le gestionnaire métier saisit le RIB à l’étape choisie.
                                        </span>
                                    </div>
                                    {(config.nature || 'PRET').toUpperCase() !== 'DON' && (
                                        <div className="pret-field">
                                            <label>Taux d’intérêt annuel (%)</label>
                                            <input
                                                type="number"
                                                min={0}
                                                step="0.01"
                                                value={config.annualRate ?? '0'}
                                                disabled={!canWrite}
                                                onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                onChange={(e) =>
                                                    onChange({
                                                        ...config,
                                                        annualRate: sanitizeNonNegativeString(e.target.value, true),
                                                    })
                                                }
                                            />
                                            {config.annualRate && (
                                                <span className="pret-format-hint">{formatPercent(config.annualRate)}</span>
                                            )}
                                        </div>
                                    )}
                                    {/* Plafond de la campagne (Commun vs Séparé + Budget vs Places) */}
                                    <div className="pret-field full">
                                        <div className="pret-soft-block" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                            <div className="pret-spread" style={{ flexWrap: 'wrap', gap: 8 }}>
                                                <strong style={{ color: 'var(--fos-navy)', fontSize: 13.5 }}>
                                                    Plafond de la campagne (Budget / Nombre de places)
                                                </strong>
                                            </div>

                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18 }}>
                                                <label className="pret-check">
                                                    <input
                                                        type="radio"
                                                        name="pret-shared-quota"
                                                        checked={config.sharedQuota !== false}
                                                        disabled={!canWrite}
                                                        onChange={() => onChange({ ...config, sharedQuota: true })}
                                                    />
                                                    <span>Commun (Actifs &amp; Retraités ensemble)</span>
                                                </label>
                                                <label className="pret-check">
                                                    <input
                                                        type="radio"
                                                        name="pret-shared-quota"
                                                        checked={config.sharedQuota === false}
                                                        disabled={!canWrite}
                                                        onChange={() =>
                                                            onChange({
                                                                ...config,
                                                                sharedQuota: false,
                                                                budget: null,
                                                                maxPlaces: null,
                                                                budgetPret: null,
                                                                budgetDon: null,
                                                                placesPret: null,
                                                                placesDon: null,
                                                            })
                                                        }
                                                    />
                                                    <span>Séparé par formule / population (onglet 2)</span>
                                                </label>
                                            </div>

                                            {config.sharedQuota === false ? (
                                                <div className="pret-alert info" style={{ margin: 0, fontSize: 12.5 }}>
                                                    Le budget ou le nombre de places sera renseigné séparément sur chaque
                                                    formule dans l’onglet <strong>2. Montants, Échelles &amp; Durées</strong>.
                                                </div>
                                            ) : (
                                                <>
                                                    <div
                                                        style={{
                                                            display: 'flex',
                                                            flexWrap: 'wrap',
                                                            gap: 18,
                                                            paddingTop: 8,
                                                            borderTop: '1px solid var(--line)',
                                                        }}
                                                    >
                                                        <label className="pret-check">
                                                            <input
                                                                type="radio"
                                                                name="pret-quota-mode"
                                                                checked={(config.quotaMode || 'BUDGET').toUpperCase() === 'BUDGET'}
                                                                disabled={!canWrite}
                                                                onChange={() =>
                                                                    onChange({
                                                                        ...config,
                                                                        quotaMode: 'BUDGET',
                                                                        maxPlaces: null,
                                                                        placesPret: null,
                                                                        placesDon: null,
                                                                    })
                                                                }
                                                            />
                                                            <span>Plafonner par Budget (DH)</span>
                                                        </label>
                                                        <label className="pret-check">
                                                            <input
                                                                type="radio"
                                                                name="pret-quota-mode"
                                                                checked={(config.quotaMode || 'BUDGET').toUpperCase() === 'PLACES'}
                                                                disabled={!canWrite}
                                                                onChange={() =>
                                                                    onChange({
                                                                        ...config,
                                                                        quotaMode: 'PLACES',
                                                                        budget: null,
                                                                        budgetPret: null,
                                                                        budgetDon: null,
                                                                    })
                                                                }
                                                            />
                                                            <span>Plafonner par Nombre de places</span>
                                                        </label>
                                                    </div>

                                                    <div className="pret-formgrid">
                                                        {(config.nature || 'PRET').toUpperCase() !== 'PRET_DON' ? (
                                                            (config.quotaMode || 'BUDGET').toUpperCase() === 'BUDGET' ? (
                                                                <QuotaFieldWithAugmentation
                                                                    kind="BUDGET"
                                                                    label="Budget de la campagne (DH)"
                                                                    value={config.budget}
                                                                    previousValue={config.previousBudget}
                                                                    augmentation={config.budgetAugmentation}
                                                                    history={config.budgetAugmentations}
                                                                    canWrite={canWrite}
                                                                    allowAugment={mode === 'prestation'}
                                                                    onDirectChange={(v) =>
                                                                        onChange({
                                                                            ...config,
                                                                            budget: v,
                                                                            previousBudget: null,
                                                                            budgetAugmentation: null,
                                                                            budgetAugmentations: [],
                                                                        })
                                                                    }
                                                                    onApplyAugment={(nextTotal, nextHistory, lastPrev, lastAdded) =>
                                                                        onChange({
                                                                            ...config,
                                                                            budget: nextTotal,
                                                                            previousBudget: lastPrev,
                                                                            budgetAugmentation: lastAdded,
                                                                            budgetAugmentations: nextHistory,
                                                                        })
                                                                    }
                                                                    onUndoLastAugment={(restoredVal, nextHistory, lastPrev, lastAdded) =>
                                                                        onChange({
                                                                            ...config,
                                                                            budget: restoredVal,
                                                                            previousBudget: lastPrev,
                                                                            budgetAugmentation: lastAdded,
                                                                            budgetAugmentations: nextHistory,
                                                                        })
                                                                    }
                                                                />
                                                            ) : (
                                                                <QuotaFieldWithAugmentation
                                                                    kind="PLACES"
                                                                    label="Nombre de places"
                                                                    value={config.maxPlaces}
                                                                    history={config.placesAugmentations}
                                                                    canWrite={canWrite}
                                                                    allowAugment={mode === 'prestation'}
                                                                    onDirectChange={(v) =>
                                                                        onChange({
                                                                            ...config,
                                                                            maxPlaces: v !== null ? parseNonNegativeInt(v, 0) : null,
                                                                            placesAugmentations: [],
                                                                        })
                                                                    }
                                                                    onApplyAugment={(nextTotal, nextHistory) =>
                                                                        onChange({
                                                                            ...config,
                                                                            maxPlaces: parseNonNegativeInt(nextTotal, 0),
                                                                            placesAugmentations: nextHistory,
                                                                        })
                                                                    }
                                                                    onUndoLastAugment={(restoredVal, nextHistory) =>
                                                                        onChange({
                                                                            ...config,
                                                                            maxPlaces: parseNonNegativeInt(restoredVal, 0),
                                                                            placesAugmentations: nextHistory,
                                                                        })
                                                                    }
                                                                />
                                                            )
                                                        ) : (config.quotaMode || 'BUDGET').toUpperCase() === 'BUDGET' ? (
                                                            <>
                                                                <div className="pret-field">
                                                                    <label>Budget partie Prêt (DH)</label>
                                                                    <input
                                                                        type="number"
                                                                        min={0}
                                                                        step="1000"
                                                                        value={config.budgetPret || ''}
                                                                        disabled={!canWrite}
                                                                        onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                                        onChange={(e) => {
                                                                            const v = sanitizeNonNegativeString(e.target.value, true);
                                                                            onChange({ ...config, budgetPret: v || null });
                                                                        }}
                                                                    />
                                                                    {config.budgetPret && (
                                                                        <span className="pret-format-hint">
                                                                            {formatDh(config.budgetPret)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="pret-field">
                                                                    <label>Budget partie Don (DH)</label>
                                                                    <input
                                                                        type="number"
                                                                        min={0}
                                                                        step="1000"
                                                                        value={config.budgetDon || ''}
                                                                        disabled={!canWrite}
                                                                        onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                                        onChange={(e) => {
                                                                            const v = sanitizeNonNegativeString(e.target.value, true);
                                                                            onChange({ ...config, budgetDon: v || null });
                                                                        }}
                                                                    />
                                                                    {config.budgetDon && (
                                                                        <span className="pret-format-hint">
                                                                            {formatDh(config.budgetDon)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <div className="pret-field">
                                                                    <label>Nombre de places — Partie Prêt</label>
                                                                    <input
                                                                        type="number"
                                                                        min={0}
                                                                        value={config.placesPret ?? ''}
                                                                        disabled={!canWrite}
                                                                        onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                                                        onChange={(e) =>
                                                                            onChange({
                                                                                ...config,
                                                                                placesPret: parseNonNegativeInt(e.target.value, 0),
                                                                            })
                                                                        }
                                                                    />
                                                                </div>
                                                                <div className="pret-field">
                                                                    <label>Nombre de places — Partie Don</label>
                                                                    <input
                                                                        type="number"
                                                                        min={0}
                                                                        value={config.placesDon ?? ''}
                                                                        disabled={!canWrite}
                                                                        onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                                                        onChange={(e) =>
                                                                            onChange({
                                                                                ...config,
                                                                                placesDon: parseNonNegativeInt(e.target.value, 0),
                                                                            })
                                                                        }
                                                                    />
                                                                </div>
                                                            </>
                                                        )}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* Désistement en ligne — regroupé dans une seule carte visuelle */}
                                    <div className="pret-field full">
                                        <div className="pret-soft-block" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                            <div className="pret-spread" style={{ flexWrap: 'wrap', gap: 8 }}>
                                                <label className="pret-check" style={{ fontWeight: 700, color: 'var(--fos-navy)' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(config.allowWithdrawal)}
                                                        disabled={!canWrite}
                                                        onChange={(e) =>
                                                            onChange({ ...config, allowWithdrawal: e.target.checked })
                                                        }
                                                    />
                                                    <span>Autoriser le désistement en ligne par l’adhérent</span>
                                                </label>

                                            </div>

                                            {config.allowWithdrawal && (
                                                <div style={{ paddingTop: 10, borderTop: '1px solid var(--line)' }}>
                                                    <label style={{ display: 'block', marginBottom: 8, fontSize: 13, fontWeight: 600, color: 'var(--fos-navy)' }}>
                                                        Statuts autorisant le désistement adhérent
                                                    </label>
                                                    {config.workflowSteps.length === 0 ? (
                                                        <span className="pret-sub">
                                                            Définissez d’abord les statuts dans l’onglet 8 (Workflow Unifié).
                                                        </span>
                                                    ) : (
                                                        <div className="pret-withdrawal-grid">
                                                            {config.workflowSteps.map((ws) => {
                                                                const checked = (config.withdrawalStatuses || []).includes(ws.code);
                                                                return (
                                                                    <label
                                                                        key={ws.code}
                                                                        className={`pret-role-check-card`}
                                                                    >
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={checked}
                                                                            disabled={!canWrite}
                                                                            onChange={(e) => {
                                                                                const current = config.withdrawalStatuses || [];
                                                                                const next = e.target.checked
                                                                                    ? Array.from(new Set([...current, ws.code]))
                                                                                    : current.filter((c) => c !== ws.code);
                                                                                onChange({ ...config, withdrawalStatuses: next });
                                                                            }}
                                                                        />
                                                                        <div>
                                                                            <strong>{ws.backofficeLabel}</strong>
                                                                            <small>{ws.frontofficeLabel}</small>
                                                                        </div>
                                                                    </label>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    {mode !== 'type' && (
                                        <>
                                            <div className="pret-field">
                                                <label>Description détaillée (FR)</label>
                                                <textarea
                                                    value={config.description || ''}
                                                    disabled={!canWrite}
                                                    onChange={(e) => onChange({ ...config, description: e.target.value })}
                                                />
                                            </div>
                                            <div className="pret-field">
                                                <label>Description détaillée (AR)</label>
                                                <PretArabicTextArea
                                                    value={config.descriptionAr || ''}
                                                    disabled={!canWrite}
                                                    onChange={(v) => onChange({ ...config, descriptionAr: v })}
                                                />
                                            </div>
                                        </>
                                    )}
                                </div>
                            </PretCollapsibleSection>

                            <div className="pret-divider" />
                            <PretCollapsibleSection
                                title={`Avantages mis en avant (${config.advantages.length})`}
                                actions={
                                    canWrite ? (
                                        <button
                                            type="button"
                                            className="pret-btn small"
                                            onClick={() =>
                                                setAddModal({
                                                    type: 'advantage',
                                                    draft: {
                                                        icon: 'check',
                                                        titleFr: '',
                                                        titleAr: '',
                                                        descFr: '',
                                                        descAr: '',
                                                    },
                                                })
                                            }
                                        >
                                            <PretIcon name="plus" size={14} /> Ajouter un avantage
                                        </button>
                                    ) : undefined
                                }
                            >

                                {config.advantages.length === 0 ? (
                                    <div className="pret-empty" style={{ padding: '24px 16px' }}>
                                        <strong>Aucun avantage ajouté</strong>
                                        Ajoutez des points forts qui seront affichés sur la fiche de la prestation.
                                    </div>
                                ) : (
                                    <div className="pret-stack">
                                        {config.advantages.map((adv, idx) => (
                                            <div key={idx} className="pret-soft-block">
                                                <div className="pret-formgrid">
                                                    <div className="pret-field">
                                                        <label>Titre (FR)</label>
                                                        <input
                                                            value={adv.titleFr || ''}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.advantages];
                                                                next[idx] = { ...adv, titleFr: e.target.value };
                                                                onChange({ ...config, advantages: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Titre (AR)</label>
                                                        <PretArabicInput
                                                            value={adv.titleAr || ''}
                                                            disabled={!canWrite}
                                                            onChange={(v) => {
                                                                const next = [...config.advantages];
                                                                next[idx] = { ...adv, titleAr: v };
                                                                onChange({ ...config, advantages: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Description (FR)</label>
                                                        <input
                                                            value={adv.descFr || ''}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.advantages];
                                                                next[idx] = { ...adv, descFr: e.target.value };
                                                                onChange({ ...config, advantages: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Description (AR)</label>
                                                        <PretArabicInput
                                                            value={adv.descAr || ''}
                                                            disabled={!canWrite}
                                                            onChange={(v) => {
                                                                const next = [...config.advantages];
                                                                next[idx] = { ...adv, descAr: v };
                                                                onChange({ ...config, advantages: next });
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                                {canWrite && (
                                                    <div style={{ marginTop: 10, textAlign: 'right' }}>
                                                        <button
                                                            type="button"
                                                            className="pret-btn small danger"
                                                            onClick={() =>
                                                                askDelete(adv.titleFr || 'cet avantage', () =>
                                                                    onChange({
                                                                        ...config,
                                                                        advantages: config.advantages.filter(
                                                                            (_, i) => i !== idx
                                                                        ),
                                                                    })
                                                                )
                                                            }
                                                        >
                                                            <PretIcon name="trash" size={13} /> Supprimer
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </PretCollapsibleSection>
                        </div>
                    )}

                    {/* TAB 2: CUSTOM PARAMETERS */}
                    {activeTab === 'custom-params' && (
                        <div className="pret-panel">
                            <PretCollapsibleSection
                                title={`6. Paramètres personnalisés sur mesure (${config.customParameters.length})`}
                                actions={
                                    canWrite ? (
                                        <button
                                            type="button"
                                            className="pret-btn small"
                                            onClick={() =>
                                                setAddModal({
                                                    type: 'custom-param',
                                                    draft: {
                                                        code: nextIncrementedCode(
                                                            'PARAM',
                                                            config.customParameters.map((p) => p.code)
                                                        ),
                                                        label: '',
                                                        labelAr: '',
                                                        category: 'SAISIE',
                                                        valueType: 'TEXT',
                                                        defaultValue: '',
                                                        unit: '',
                                                        options: [],
                                                        required: false,
                                                        helpText: '',
                                                        helpTextAr: '',
                                                        stepCode: config.frontSteps[0]?.code || 'CONTACT_VALIDATION',
                                                        visibleFront: true,
                                                        active: true,
                                                    },
                                                })
                                            }
                                        >
                                            <PretIcon name="plus" size={14} /> Créer un paramètre
                                        </button>
                                    ) : undefined
                                }
                            >
                                <div className="pret-note" style={{ marginBottom: 16 }}>
                                    Définissez librement tout champ ou paramètre supplémentaire : information affichée sur
                                    la fiche (<strong>Information</strong>), question remplie par l’adhérent (
                                    <strong>Saisie adhérent</strong>) ou paramètre réservé aux gestionnaires (
                                    <strong>Interne Back-Office</strong>).
                                </div>

                                {config.customParameters.length === 0 ? (
                                    <div className="pret-empty">
                                        <strong>Aucun paramètre personnalisé</strong>
                                        Cliquez sur « Créer un paramètre » pour ajouter des champs propres à cette offre.
                                    </div>
                                ) : (
                                    <div className="pret-stack">
                                        {config.customParameters.map((param, idx) => (
                                            <div key={idx} className="pret-soft-block">
                                                <div className="pret-formgrid">
                                                    <div className="pret-field">
                                                        <label>Code du paramètre (auto)</label>
                                                        <input value={param.code || ''} disabled />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Usage du paramètre *</label>
                                                        <select
                                                            value={param.category || 'INFO'}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.customParameters];
                                                                next[idx] = { ...param, category: e.target.value };
                                                                onChange({ ...config, customParameters: next });
                                                            }}
                                                        >
                                                            <option value="INFO">Information — Affiché sur la fiche</option>
                                                            <option value="SAISIE">Saisie — Demandé à l’adhérent</option>
                                                            <option value="INTERNE">Interne — Réservé au Back-Office</option>
                                                        </select>
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Libellé (FR) *</label>
                                                        <input
                                                            value={param.label || ''}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.customParameters];
                                                                next[idx] = { ...param, label: e.target.value };
                                                                onChange({ ...config, customParameters: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Libellé (AR)</label>
                                                        <PretArabicInput
                                                            value={param.labelAr || ''}
                                                            disabled={!canWrite}
                                                            onChange={(v) => {
                                                                const next = [...config.customParameters];
                                                                next[idx] = { ...param, labelAr: v };
                                                                onChange({ ...config, customParameters: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Type de champ</label>
                                                        <select
                                                            value={param.valueType || 'TEXT'}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.customParameters];
                                                                next[idx] = { ...param, valueType: e.target.value };
                                                                onChange({ ...config, customParameters: next });
                                                            }}
                                                        >
                                                            <option value="TEXT">Texte court</option>
                                                            <option value="TEXTAREA">Texte multiligne</option>
                                                            <option value="NUMBER">Nombre</option>
                                                            <option value="CURRENCY">Montant (DH)</option>
                                                            <option value="PERCENT">Pourcentage (%)</option>
                                                            <option value="DATE">Date</option>
                                                            <option value="BOOLEAN">Case à cocher (Oui/Non)</option>
                                                            <option value="SELECT">Liste déroulante de choix</option>
                                                        </select>
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>
                                                            {param.category === 'INFO'
                                                                ? 'Valeur affichée'
                                                                : 'Valeur par défaut'}
                                                        </label>
                                                        <input
                                                            value={param.defaultValue || ''}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.customParameters];
                                                                next[idx] = { ...param, defaultValue: e.target.value };
                                                                onChange({ ...config, customParameters: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Unité (optionnel)</label>
                                                        <input
                                                            value={param.unit || ''}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.customParameters];
                                                                next[idx] = { ...param, unit: e.target.value };
                                                                onChange({ ...config, customParameters: next });
                                                            }}
                                                        />
                                                    </div>
                                                    {param.category === 'SAISIE' && (
                                                        <div className="pret-field">
                                                            <label>Étape Front-Office associée</label>
                                                            <select
                                                                value={
                                                                    param.stepCode ||
                                                                    config.frontSteps[0]?.code ||
                                                                    'CONTACT_VALIDATION'
                                                                }
                                                                disabled={!canWrite}
                                                                onChange={(e) => {
                                                                    const next = [...config.customParameters];
                                                                    next[idx] = { ...param, stepCode: e.target.value };
                                                                    onChange({ ...config, customParameters: next });
                                                                }}
                                                            >
                                                                {config.frontSteps.map((s) => (
                                                                    <option key={s.code} value={s.code}>
                                                                        {s.label}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    )}
                                                    {param.valueType === 'SELECT' && (
                                                        <SelectOptionsEditor
                                                            options={param.options || []}
                                                            disabled={!canWrite}
                                                            onChange={(newOpts) => {
                                                                const next = [...config.customParameters];
                                                                next[idx] = { ...param, options: newOpts };
                                                                onChange({ ...config, customParameters: next });
                                                            }}
                                                        />
                                                    )}
                                                </div>
                                                <div className="pret-spread" style={{ marginTop: 12 }}>
                                                    <label className="pret-check">
                                                        <input
                                                            type="checkbox"
                                                            checked={Boolean(param.required)}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.customParameters];
                                                                next[idx] = { ...param, required: e.target.checked };
                                                                onChange({ ...config, customParameters: next });
                                                            }}
                                                        />
                                                        <span>Champ obligatoire</span>
                                                    </label>
                                                    {canWrite && (
                                                        <button
                                                            type="button"
                                                            className="pret-btn small danger"
                                                            onClick={() =>
                                                                askDelete(param.label || param.code, () =>
                                                                    onChange({
                                                                        ...config,
                                                                        customParameters: config.customParameters.filter(
                                                                            (_, i) => i !== idx
                                                                        ),
                                                                    })
                                                                )
                                                            }
                                                        >
                                                            <PretIcon name="trash" size={13} /> Supprimer
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </PretCollapsibleSection>
                        </div>
                    )}

                    {/* TAB 3: AMOUNTS & REPAYMENT */}
                    {activeTab === 'amounts' && (() => {
                        const currentNature = (config.nature || 'PRET').toUpperCase();
                        const indexedRanges = config.amountRanges.map((r, idx) => ({ r, idx }));
                        const pretRanges = indexedRanges.filter(
                            ({ r }) => (r.benefitKind || 'PRET').toUpperCase() !== 'DON'
                        );
                        const donRanges = indexedRanges.filter(
                            ({ r }) => (r.benefitKind || 'PRET').toUpperCase() === 'DON'
                        );

                        const openAddFormulaModal = (kind: 'PRET' | 'DON') => {
                            setAddModal({
                                type: 'range',
                                draft: {
                                    label: '',
                                    labelAr: '',
                                    minGrade: null,
                                    maxGrade: null,
                                    minAmount: kind === 'DON' ? '1500' : '10000',
                                    maxAmount: kind === 'DON' ? '1500' : '50000',
                                    stepAmount: kind === 'DON' ? '0' : '5000',
                                    maxYears: kind === 'DON' ? null : 3,
                                    maxMonths: null,
                                    benefitKind: kind,
                                    beneficiaryType: 'ALL',
                                    calculationMode: kind === 'DON' ? 'FIXED' : 'RANGE',
                                    percentageRate: '',
                                    allocatedPlaces: null,
                                    allocatedBudget: '',
                                },
                            });
                        };

                        const renderFormulaCard = (r: PretRangeItem, idx: number, effKind: 'PRET' | 'DON') => {
                            const rawCalcMode = (
                                r.calculationMode || (effKind === 'DON' ? 'FIXED' : 'RANGE')
                            ).toUpperCase();
                            const calcMode = effKind === 'DON' && rawCalcMode === 'RANGE' ? 'FIXED' : rawCalcMode;
                            const modeOptions = effKind === 'DON' ? DON_CALC_MODE_OPTIONS : CALC_MODE_OPTIONS;
                            const isSeparateQuota = config.sharedQuota === false;
                            const rangeQuotaMode: 'BUDGET' | 'PLACES' =
                                rangeQuotaModeOverrides[idx] ??
                                (r.allocatedPlaces != null && !r.allocatedBudget ? 'PLACES' : 'BUDGET');

                            return (
                                <div key={idx} className="pret-soft-block" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                                    {/* Groupe 1 : Identification */}
                                    <div className="pret-formgrid">
                                        <div className="pret-field">
                                            <label>Libellé de la formule (FR)</label>
                                            <input
                                                value={r.label || ''}
                                                disabled={!canWrite}
                                                onChange={(e) => {
                                                    const next = [...config.amountRanges];
                                                    next[idx] = { ...r, label: e.target.value };
                                                    onChange({ ...config, amountRanges: next });
                                                }}
                                            />
                                        </div>
                                        <div className="pret-field">
                                            <label>Libellé de la formule (AR)</label>
                                            <PretArabicInput
                                                value={r.labelAr || ''}
                                                disabled={!canWrite}
                                                onChange={(v) => {
                                                    const next = [...config.amountRanges];
                                                    next[idx] = { ...r, labelAr: v };
                                                    onChange({ ...config, amountRanges: next });
                                                }}
                                            />
                                        </div>
                                    </div>

                                    {/* Groupe 2 : Bénéficiaires, Échelles & Plafond (si séparé) */}
                                    <div style={{ padding: '12px 14px', borderRadius: 10, background: '#fff', border: '1px solid var(--line)' }}>
                                        <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--fos-navy)', marginBottom: 10 }}>
                                            Population, Échelles{isSeparateQuota ? ' & Plafond dédié' : ''}
                                        </div>
                                        <div className="pret-formgrid">
                                            <div className="pret-field">
                                                <label>
                                                    {effKind === 'DON'
                                                        ? 'Adhérents bénéficiaires du Don'
                                                        : 'Population ciblée'}
                                                </label>
                                                <select
                                                    value={(r.beneficiaryType || 'ALL').toUpperCase()}
                                                    disabled={!canWrite}
                                                    onChange={(e) => {
                                                        const next = [...config.amountRanges];
                                                        next[idx] = { ...r, beneficiaryType: e.target.value };
                                                        onChange({ ...config, amountRanges: next });
                                                    }}
                                                >
                                                    <option value="ALL">Actifs &amp; Retraités</option>
                                                    <option value="ACTIVE">Actifs uniquement</option>
                                                    <option value="RETIRED">Retraités uniquement</option>
                                                </select>
                                            </div>
                                            <div className="pret-field">
                                                <label>Échelle min</label>
                                                <select
                                                    value={r.minGrade ?? ''}
                                                    disabled={!canWrite}
                                                    onChange={(e) => {
                                                        const nextMin = e.target.value ? Number(e.target.value) : null;
                                                        const nextMax =
                                                            nextMin != null &&
                                                                r.maxGrade != null &&
                                                                r.maxGrade < nextMin
                                                                ? nextMin
                                                                : r.maxGrade;
                                                        const next = [...config.amountRanges];
                                                        next[idx] = { ...r, minGrade: nextMin, maxGrade: nextMax };
                                                        onChange({ ...config, amountRanges: next });
                                                    }}
                                                >
                                                    <option value="">Toutes les échelles</option>
                                                    {activeEchelles.map((ech) => (
                                                        <option key={ech.id} value={ech.code}>
                                                            {ech.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="pret-field">
                                                <label>Échelle max</label>
                                                <select
                                                    value={r.maxGrade ?? ''}
                                                    disabled={!canWrite}
                                                    onChange={(e) => {
                                                        const nextMax = e.target.value ? Number(e.target.value) : null;
                                                        const next = [...config.amountRanges];
                                                        next[idx] = { ...r, maxGrade: nextMax };
                                                        onChange({ ...config, amountRanges: next });
                                                    }}
                                                >
                                                    <option value="">Toutes les échelles</option>
                                                    {activeEchelles
                                                        .filter(
                                                            (ech) =>
                                                                r.minGrade == null ||
                                                                Number(ech.code) >= r.minGrade
                                                        )
                                                        .map((ech) => (
                                                            <option key={ech.id} value={ech.code}>
                                                                {ech.label}
                                                            </option>
                                                        ))}
                                                </select>
                                            </div>
                                        </div>

                                        {isSeparateQuota && (
                                            <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px dashed var(--line)' }}>
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginBottom: 10 }}>
                                                    <label className="pret-check">
                                                        <input
                                                            type="radio"
                                                            name={`range-quota-${idx}`}
                                                            checked={rangeQuotaMode === 'BUDGET'}
                                                            disabled={!canWrite}
                                                            onChange={() => {
                                                                setRangeQuotaModeOverrides((prev) => ({ ...prev, [idx]: 'BUDGET' }));
                                                                const next = [...config.amountRanges];
                                                                next[idx] = {
                                                                    ...r,
                                                                    allocatedPlaces: null,
                                                                    allocatedPlacesAugmentations: [],
                                                                };
                                                                onChange({ ...config, amountRanges: next });
                                                            }}
                                                        />
                                                        <span>Plafonner par Budget (DH)</span>
                                                    </label>
                                                    <label className="pret-check">
                                                        <input
                                                            type="radio"
                                                            name={`range-quota-${idx}`}
                                                            checked={rangeQuotaMode === 'PLACES'}
                                                            disabled={!canWrite}
                                                            onChange={() => {
                                                                setRangeQuotaModeOverrides((prev) => ({ ...prev, [idx]: 'PLACES' }));
                                                                const next = [...config.amountRanges];
                                                                next[idx] = {
                                                                    ...r,
                                                                    allocatedBudget: null,
                                                                    previousAllocatedBudget: null,
                                                                    allocatedBudgetAugmentation: null,
                                                                    allocatedBudgetAugmentations: [],
                                                                    allocatedPlaces: r.allocatedPlaces ?? null,
                                                                };
                                                                onChange({ ...config, amountRanges: next });
                                                            }}
                                                        />
                                                        <span>Plafonner par Nombre de places</span>
                                                    </label>
                                                </div>
                                                <div className="pret-formgrid">
                                                    {rangeQuotaMode === 'BUDGET' ? (
                                                        <QuotaFieldWithAugmentation
                                                            kind="BUDGET"
                                                            label="Budget alloué (DH)"
                                                            value={r.allocatedBudget}
                                                            previousValue={r.previousAllocatedBudget}
                                                            augmentation={r.allocatedBudgetAugmentation}
                                                            history={r.allocatedBudgetAugmentations}
                                                            canWrite={canWrite}
                                                            allowAugment={mode === 'prestation'}
                                                            onDirectChange={(v) => {
                                                                const next = [...config.amountRanges];
                                                                next[idx] = {
                                                                    ...r,
                                                                    allocatedBudget: v,
                                                                    previousAllocatedBudget: null,
                                                                    allocatedBudgetAugmentation: null,
                                                                    allocatedBudgetAugmentations: [],
                                                                };
                                                                onChange({ ...config, amountRanges: next });
                                                            }}
                                                            onApplyAugment={(nextTotal, nextHistory, lastPrev, lastAdded) => {
                                                                const next = [...config.amountRanges];
                                                                next[idx] = {
                                                                    ...r,
                                                                    allocatedBudget: nextTotal,
                                                                    previousAllocatedBudget: lastPrev,
                                                                    allocatedBudgetAugmentation: lastAdded,
                                                                    allocatedBudgetAugmentations: nextHistory,
                                                                };
                                                                onChange({ ...config, amountRanges: next });
                                                            }}
                                                            onUndoLastAugment={(restoredVal, nextHistory, lastPrev, lastAdded) => {
                                                                const next = [...config.amountRanges];
                                                                next[idx] = {
                                                                    ...r,
                                                                    allocatedBudget: restoredVal,
                                                                    previousAllocatedBudget: lastPrev,
                                                                    allocatedBudgetAugmentation: lastAdded,
                                                                    allocatedBudgetAugmentations: nextHistory,
                                                                };
                                                                onChange({ ...config, amountRanges: next });
                                                            }}
                                                        />
                                                    ) : (
                                                        <QuotaFieldWithAugmentation
                                                            kind="PLACES"
                                                            label="Places allouées"
                                                            value={r.allocatedPlaces}
                                                            history={r.allocatedPlacesAugmentations}
                                                            canWrite={canWrite}
                                                            allowAugment={mode === 'prestation'}
                                                            onDirectChange={(v) => {
                                                                const next = [...config.amountRanges];
                                                                next[idx] = {
                                                                    ...r,
                                                                    allocatedPlaces: v !== null ? parseNonNegativeInt(v, 0) : null,
                                                                    allocatedPlacesAugmentations: [],
                                                                };
                                                                onChange({ ...config, amountRanges: next });
                                                            }}
                                                            onApplyAugment={(nextTotal, nextHistory) => {
                                                                const next = [...config.amountRanges];
                                                                next[idx] = {
                                                                    ...r,
                                                                    allocatedPlaces: parseNonNegativeInt(nextTotal, 0),
                                                                    allocatedPlacesAugmentations: nextHistory,
                                                                };
                                                                onChange({ ...config, amountRanges: next });
                                                            }}
                                                            onUndoLastAugment={(restoredVal, nextHistory) => {
                                                                const next = [...config.amountRanges];
                                                                next[idx] = {
                                                                    ...r,
                                                                    allocatedPlaces: parseNonNegativeInt(restoredVal, 0),
                                                                    allocatedPlacesAugmentations: nextHistory,
                                                                };
                                                                onChange({ ...config, amountRanges: next });
                                                            }}
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Groupe 3 : Montant & Durée */}
                                    <div style={{ padding: '12px 14px', borderRadius: 10, background: '#fff', border: '1px solid var(--line)' }}>
                                        <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--fos-navy)', marginBottom: 10 }}>
                                            {effKind === 'DON' ? 'Montant du Don' : 'Montant & Durée maximale'}
                                        </div>
                                        <div className="pret-formgrid">
                                            <div className="pret-field">
                                                <label>Mode de calcul du montant</label>
                                                <select
                                                    value={calcMode}
                                                    disabled={!canWrite}
                                                    onChange={(e) => {
                                                        const nextMode = e.target.value;
                                                        const next = [...config.amountRanges];
                                                        next[idx] = {
                                                            ...r,
                                                            calculationMode: nextMode,
                                                            maxAmount: nextMode === 'FIXED' ? r.minAmount : r.maxAmount,
                                                            stepAmount: nextMode === 'RANGE' ? r.stepAmount || '5000' : '0',
                                                        };
                                                        onChange({ ...config, amountRanges: next });
                                                    }}
                                                >
                                                    {modeOptions.map((opt) => (
                                                        <option key={opt.value} value={opt.value}>
                                                            {opt.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            {calcMode === 'PERCENTAGE' ? (
                                                <div className="pret-field">
                                                    <label>Pourcentage pris en charge (%) *</label>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={100}
                                                        step="0.5"
                                                        value={r.percentageRate || ''}
                                                        disabled={!canWrite}
                                                        onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                        onChange={(e) => {
                                                            const next = [...config.amountRanges];
                                                            next[idx] = {
                                                                ...r,
                                                                percentageRate: sanitizeNonNegativeString(e.target.value, true),
                                                            };
                                                            onChange({ ...config, amountRanges: next });
                                                        }}
                                                    />
                                                    {r.percentageRate && (
                                                        <span className="pret-format-hint">
                                                            {formatPercent(r.percentageRate)}
                                                        </span>
                                                    )}
                                                </div>
                                            ) : calcMode === 'FIXED' ? (
                                                <div className="pret-field">
                                                    <label>
                                                        {effKind === 'DON' ? 'Montant du don (DH) *' : 'Montant fixe (DH) *'}
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        value={r.minAmount || ''}
                                                        disabled={!canWrite}
                                                        onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                        onChange={(e) => {
                                                            const val = sanitizeNonNegativeString(e.target.value, true);
                                                            const next = [...config.amountRanges];
                                                            next[idx] = {
                                                                ...r,
                                                                minAmount: val,
                                                                maxAmount: val,
                                                                stepAmount: '0',
                                                            };
                                                            onChange({ ...config, amountRanges: next });
                                                        }}
                                                    />
                                                    {r.minAmount && (
                                                        <span className="pret-format-hint">{formatDh(r.minAmount)}</span>
                                                    )}
                                                    {(() => {
                                                        const effB = resolveEffectiveBudgetForRange(config, r);
                                                        if (effB != null && Number(r.minAmount || 0) > effB) {
                                                            return (
                                                                <span style={{ color: 'var(--danger)', fontSize: 12, fontWeight: 500 }}>
                                                                    Ne peut pas dépasser le budget alloué ({formatDh(effB)}).
                                                                </span>
                                                            );
                                                        }
                                                        return null;
                                                    })()}
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="pret-field">
                                                        <label>Montant min (DH) *</label>
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            value={r.minAmount || ''}
                                                            disabled={!canWrite}
                                                            onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                            onChange={(e) => {
                                                                const next = [...config.amountRanges];
                                                                next[idx] = {
                                                                    ...r,
                                                                    minAmount: sanitizeNonNegativeString(e.target.value, true),
                                                                };
                                                                onChange({ ...config, amountRanges: next });
                                                            }}
                                                        />
                                                        {r.minAmount && (
                                                            <span className="pret-format-hint">{formatDh(r.minAmount)}</span>
                                                        )}
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Montant max (DH) *</label>
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            value={r.maxAmount || ''}
                                                            disabled={!canWrite}
                                                            onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                            onChange={(e) => {
                                                                const next = [...config.amountRanges];
                                                                next[idx] = {
                                                                    ...r,
                                                                    maxAmount: sanitizeNonNegativeString(e.target.value, true),
                                                                };
                                                                onChange({ ...config, amountRanges: next });
                                                            }}
                                                        />
                                                        {r.maxAmount && (
                                                            <span className="pret-format-hint">{formatDh(r.maxAmount)}</span>
                                                        )}
                                                        {(() => {
                                                            const effB = resolveEffectiveBudgetForRange(config, r);
                                                            if (effB != null && Number(r.maxAmount || 0) > effB) {
                                                                return (
                                                                    <span style={{ color: 'var(--danger)', fontSize: 12, fontWeight: 500 }}>
                                                                        Ne peut pas dépasser le budget alloué ({formatDh(effB)}).
                                                                    </span>
                                                                );
                                                            }
                                                            return null;
                                                        })()}
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Palier (DH) *</label>
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            value={r.stepAmount || ''}
                                                            disabled={!canWrite}
                                                            onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                            onChange={(e) => {
                                                                const next = [...config.amountRanges];
                                                                next[idx] = {
                                                                    ...r,
                                                                    stepAmount: sanitizeNonNegativeString(e.target.value, true),
                                                                };
                                                                onChange({ ...config, amountRanges: next });
                                                            }}
                                                        />
                                                        {r.stepAmount && (
                                                            <span className="pret-format-hint">{formatDh(r.stepAmount)}</span>
                                                        )}
                                                        {(() => {
                                                            const minN = Number(r.minAmount || 0);
                                                            const maxN = Number(r.maxAmount || 0);
                                                            const stepN = Number(r.stepAmount || 0);
                                                            const spread = maxN - minN;
                                                            if (stepN > 0 && spread > 0 && stepN > spread) {
                                                                return (
                                                                    <span style={{ color: 'var(--danger)', fontSize: 12, fontWeight: 500 }}>
                                                                        Ne peut pas dépasser l’écart max − min ({formatDh(spread)}).
                                                                    </span>
                                                                );
                                                            }
                                                            if (
                                                                stepN > 0 &&
                                                                spread > 0 &&
                                                                Math.abs(spread % stepN) > 0.001 &&
                                                                Math.abs((spread % stepN) - stepN) > 0.001
                                                            ) {
                                                                return (
                                                                    <span style={{ color: 'var(--danger)', fontSize: 12, fontWeight: 500 }}>
                                                                        Doit diviser exactement l’écart ({formatDh(spread)}).
                                                                    </span>
                                                                );
                                                            }
                                                            return null;
                                                        })()}
                                                    </div>
                                                </>
                                            )}

                                            {effKind !== 'DON' && (() => {
                                                const durKey = `range_${idx}`;
                                                const durationUnit: 'YEARS' | 'MONTHS' =
                                                    durationUnitOverrides[durKey] ??
                                                    (r.maxMonths != null && r.maxYears == null ? 'MONTHS' : 'YEARS');
                                                return (
                                                    <div className="pret-field full">
                                                        <label>Durée maximale</label>
                                                        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 6 }}>
                                                            <label className="pret-check">
                                                                <input
                                                                    type="radio"
                                                                    name={`range_duration_unit_${idx}`}
                                                                    checked={durationUnit === 'YEARS'}
                                                                    disabled={!canWrite}
                                                                    onChange={() => {
                                                                        setDurationUnitOverrides((prev) => ({ ...prev, [durKey]: 'YEARS' }));
                                                                        const next = [...config.amountRanges];
                                                                        next[idx] = {
                                                                            ...r,
                                                                            maxMonths: null,
                                                                            maxYears: r.maxYears ?? 2,
                                                                        };
                                                                        onChange({
                                                                            ...config,
                                                                            amountRanges: next,
                                                                            repaymentOptions: syncRepaymentOptionsWithRanges(
                                                                                next,
                                                                                config.repaymentOptions,
                                                                                r.beneficiaryType
                                                                            ),
                                                                        });
                                                                    }}
                                                                />
                                                                <span>Par années</span>
                                                            </label>
                                                            <label className="pret-check">
                                                                <input
                                                                    type="radio"
                                                                    name={`range_duration_unit_${idx}`}
                                                                    checked={durationUnit === 'MONTHS'}
                                                                    disabled={!canWrite}
                                                                    onChange={() => {
                                                                        setDurationUnitOverrides((prev) => ({ ...prev, [durKey]: 'MONTHS' }));
                                                                        const next = [...config.amountRanges];
                                                                        next[idx] = {
                                                                            ...r,
                                                                            maxYears: null,
                                                                            maxMonths: r.maxMonths ?? 10,
                                                                        };
                                                                        onChange({
                                                                            ...config,
                                                                            amountRanges: next,
                                                                            repaymentOptions: syncRepaymentOptionsWithRanges(
                                                                                next,
                                                                                config.repaymentOptions,
                                                                                r.beneficiaryType
                                                                            ),
                                                                        });
                                                                    }}
                                                                />
                                                                <span>Par mois</span>
                                                            </label>
                                                        </div>
                                                        <div style={{ maxWidth: 320 }}>
                                                            {durationUnit === 'YEARS' ? (
                                                                <input
                                                                    type="number"
                                                                    min={1}
                                                                    placeholder="Ex. 2 ou 3 ans"
                                                                    value={r.maxYears ?? ''}
                                                                    disabled={!canWrite}
                                                                    onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                                                    onChange={(e) => {
                                                                        const next = [...config.amountRanges];
                                                                        next[idx] = {
                                                                            ...r,
                                                                            maxYears: parseNonNegativeInt(e.target.value, 1),
                                                                            maxMonths: null,
                                                                        };
                                                                        onChange({
                                                                            ...config,
                                                                            amountRanges: next,
                                                                            repaymentOptions: syncRepaymentOptionsWithRanges(
                                                                                next,
                                                                                config.repaymentOptions,
                                                                                r.beneficiaryType
                                                                            ),
                                                                        });
                                                                    }}
                                                                />
                                                            ) : (
                                                                <input
                                                                    type="number"
                                                                    min={1}
                                                                    placeholder="Ex. 8 ou 10 mois"
                                                                    value={r.maxMonths ?? ''}
                                                                    disabled={!canWrite}
                                                                    onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                                                    onChange={(e) => {
                                                                        const next = [...config.amountRanges];
                                                                        next[idx] = {
                                                                            ...r,
                                                                            maxMonths: parseNonNegativeInt(e.target.value, 1),
                                                                            maxYears: null,
                                                                        };
                                                                        onChange({
                                                                            ...config,
                                                                            amountRanges: next,
                                                                            repaymentOptions: syncRepaymentOptionsWithRanges(
                                                                                next,
                                                                                config.repaymentOptions,
                                                                                r.beneficiaryType
                                                                            ),
                                                                        });
                                                                    }}
                                                                />
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    </div>

                                    {/* Groupe 4 : Options de remboursement liées à cette formule (Prêt uniquement) */}
                                    {effKind !== 'DON' && (() => {
                                        const isOptionLinkedToRange = (o: PretRepaymentItem, rangeItem: PretRangeItem, rangeIdx: number) =>
                                            o.rangeIndex === rangeIdx ||
                                            (rangeItem.id != null && o.rangeId === rangeItem.id);
                                        const explicitOptions = config.repaymentOptions.filter((o) =>
                                            isOptionLinkedToRange(o, r, idx)
                                        );
                                        const rPop = (r.beneficiaryType || 'ALL').toUpperCase();
                                        const globalOptions = config.repaymentOptions.filter((o) => {
                                            if (o.rangeIndex != null || o.rangeId != null) return false;
                                            if (rPop === 'ALL') return true;
                                            const oPop = (o.beneficiaryType || 'ALL').toUpperCase();
                                            return oPop === 'ALL' || oPop === rPop;
                                        });
                                        const isInheritingGlobal =
                                            explicitOptions.length === 0 && globalOptions.length > 0;
                                        const displayedOptions = isInheritingGlobal
                                            ? globalOptions
                                            : explicitOptions;

                                        const commitFormulaRepayments = (
                                            updater: (currentList: PretRepaymentItem[]) => PretRepaymentItem[]
                                        ) => {
                                            const baseList = (isInheritingGlobal ? globalOptions : explicitOptions).map(
                                                (opt) => ({
                                                    ...opt,
                                                    id: isInheritingGlobal ? null : opt.id,
                                                    rangeIndex: idx,
                                                    rangeId: r.id ?? null,
                                                    minGrade: r.minGrade ?? null,
                                                    maxGrade: r.maxGrade ?? null,
                                                    amountCap: r.maxAmount ?? null,
                                                })
                                            );
                                            const updatedForFormula = updater(baseList).map((opt) => ({
                                                ...opt,
                                                rangeIndex: idx,
                                                rangeId: r.id ?? null,
                                                minGrade: r.minGrade ?? null,
                                                maxGrade: r.maxGrade ?? null,
                                                amountCap: r.maxAmount ?? null,
                                            }));
                                            const otherExplicit = config.repaymentOptions.filter(
                                                (o) =>
                                                    (o.rangeIndex != null || o.rangeId != null) &&
                                                    !isOptionLinkedToRange(o, r, idx)
                                            );
                                            const otherPretNeedsGlobals = config.amountRanges.some((otherR, otherIdx) => {
                                                if (otherIdx === idx) return false;
                                                if ((otherR.benefitKind || 'PRET').toUpperCase() === 'DON') return false;
                                                return !otherExplicit.some((o) =>
                                                    isOptionLinkedToRange(o, otherR, otherIdx)
                                                );
                                            });
                                            const keptGlobals = otherPretNeedsGlobals
                                                ? config.repaymentOptions.filter(
                                                      (o) => o.rangeIndex == null && o.rangeId == null
                                                  )
                                                : [];
                                            onChange({
                                                ...config,
                                                repaymentOptions: [
                                                    ...otherExplicit,
                                                    ...updatedForFormula,
                                                    ...keptGlobals,
                                                ],
                                            });
                                        };

                                        const handleAddInlineRepayment = () => {
                                            const hasActive = displayedOptions.some(
                                                (o) => o.beneficiaryType === 'ACTIVE'
                                            );
                                            const defaultPop =
                                                rPop === 'RETIRED'
                                                    ? 'RETIRED'
                                                    : rPop === 'ACTIVE'
                                                    ? 'ACTIVE'
                                                    : hasActive
                                                    ? 'RETIRED'
                                                    : 'ACTIVE';
                                            const defaultMode = defaultPop === 'RETIRED' ? 'PENSION' : 'PRIME';
                                            const defaultFreq = defaultPop === 'RETIRED' ? 'MONTHLY' : 'BIMONTHLY';
                                            const autoMax =
                                                computeRangeCeiling(r, defaultMode, defaultFreq) ??
                                                (defaultPop === 'RETIRED' ? 36 : 18);
                                            commitFormulaRepayments((list) => [
                                                ...list,
                                                {
                                                    beneficiaryType: defaultPop,
                                                    mode: defaultMode,
                                                    frequency: defaultFreq,
                                                    minInstalments: 1,
                                                    maxInstalments: autoMax,
                                                    rangeIndex: idx,
                                                    rangeId: r.id ?? null,
                                                    minGrade: r.minGrade ?? null,
                                                    maxGrade: r.maxGrade ?? null,
                                                    amountCap: r.maxAmount ?? null,
                                                },
                                            ]);
                                        };

                                        return (
                                            <div style={{ padding: '12px 14px', borderRadius: 10, background: '#fff', border: '1px solid var(--line)' }}>
                                                <div className="pret-spread" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                        <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--fos-navy)' }}>
                                                            Options de remboursement ({displayedOptions.length})
                                                        </span>
                                                        {isInheritingGlobal && (
                                                            <span className="pret-badge" style={{ fontSize: 11 }}>
                                                                Héritées (globales)
                                                            </span>
                                                        )}
                                                    </div>
                                                    {canWrite && (
                                                        <button
                                                            type="button"
                                                            className="pret-btn small"
                                                            onClick={handleAddInlineRepayment}
                                                        >
                                                            <PretIcon name="plus" size={13} /> Ajouter une modalité
                                                        </button>
                                                    )}
                                                </div>

                                                {displayedOptions.length === 0 ? (
                                                    <div style={{ fontSize: 12.5, color: 'var(--muted)', padding: '8px 4px' }}>
                                                        Aucune modalité de remboursement définie pour cette formule. Cliquez sur « Ajouter une modalité » pour configurer les échéances Actifs / Retraités.
                                                    </div>
                                                ) : (
                                                    <div className="pret-stack" style={{ gap: 10 }}>
                                                        {displayedOptions.map((o, oLocalIdx) => {
                                                            const repModeKey = `r${idx}_${o.id != null ? `id_${o.id}` : `loc_${oLocalIdx}`}`;
                                                            const instMode: 'RANGE' | 'FIXED' =
                                                                repaymentInstModeOverrides[repModeKey] ??
                                                                (o.minInstalments === o.maxInstalments ? 'FIXED' : 'RANGE');
                                                            const isFixedInst = instMode === 'FIXED';
                                                            const isRetiredPop = o.beneficiaryType === 'RETIRED';
                                                            const isActivePop = o.beneficiaryType === 'ACTIVE';
                                                            const durationCeiling = computeRangeCeiling(
                                                                r,
                                                                o.mode,
                                                                o.frequency
                                                            );
                                                            const rangeInstError = !isFixedInst
                                                                ? o.maxInstalments < 1
                                                                    ? 'Veuillez saisir un nombre maximal d’échéances.'
                                                                    : o.minInstalments < 1
                                                                    ? 'Veuillez saisir un nombre minimal d’échéances (≥ 1).'
                                                                    : o.maxInstalments <= o.minInstalments
                                                                    ? `L’échéance maximale (${o.maxInstalments}) doit être supérieure à l’échéance minimale (${o.minInstalments}).`
                                                                    : durationCeiling != null && o.maxInstalments > durationCeiling
                                                                    ? `L’échéance maximale (${o.maxInstalments}) ne peut pas dépasser le plafond issu de la durée maximale (${durationCeiling} échéances).`
                                                                    : null
                                                                : o.maxInstalments < 1
                                                                ? 'Veuillez saisir un nombre d’échéances fixe (≥ 1).'
                                                                : durationCeiling != null && o.maxInstalments > durationCeiling
                                                                ? `Le nombre d’échéances fixe (${o.maxInstalments}) ne peut pas dépasser le plafond issu de la durée maximale (${durationCeiling} échéances).`
                                                                : null;

                                                            const updateThisRep = (patch: Partial<PretRepaymentItem>) =>
                                                                commitFormulaRepayments((list) =>
                                                                    list.map((item, i) =>
                                                                        i === oLocalIdx ? { ...item, ...patch } : item
                                                                    )
                                                                );

                                                            return (
                                                                <div
                                                                    key={oLocalIdx}
                                                                    style={{
                                                                        padding: '10px 12px',
                                                                        borderRadius: 8,
                                                                        background: '#f8fafc',
                                                                        border: '1px solid var(--line)',
                                                                        display: 'flex',
                                                                        flexDirection: 'column',
                                                                        gap: 10,
                                                                    }}
                                                                >
                                                                    <div className="pret-formgrid">
                                                                        <div className="pret-field">
                                                                            <label>Population</label>
                                                                            <select
                                                                                value={o.beneficiaryType}
                                                                                disabled={!canWrite}
                                                                                onChange={(e) => {
                                                                                    const pop = e.target.value;
                                                                                    let nextMode = o.mode;
                                                                                    let nextFreq = o.frequency;
                                                                                    if (pop === 'RETIRED') {
                                                                                        nextMode = 'PENSION';
                                                                                        nextFreq = 'MONTHLY';
                                                                                    } else if (pop === 'ACTIVE' && nextMode === 'PENSION') {
                                                                                        nextMode = 'PRIME';
                                                                                        nextFreq = 'BIMONTHLY';
                                                                                    }
                                                                                    const autoMax = computeRangeCeiling(r, nextMode, nextFreq);
                                                                                    updateThisRep({
                                                                                        beneficiaryType: pop,
                                                                                        mode: nextMode,
                                                                                        frequency: nextFreq,
                                                                                        ...(autoMax != null
                                                                                            ? { minInstalments: 1, maxInstalments: autoMax }
                                                                                            : {}),
                                                                                    });
                                                                                }}
                                                                            >
                                                                                <option value="ACTIVE">Actifs</option>
                                                                                <option value="RETIRED">Retraités</option>
                                                                                <option value="ALL">Tous</option>
                                                                            </select>
                                                                        </div>
                                                                        <div className="pret-field">
                                                                            <label>Mode de prélèvement</label>
                                                                            <select
                                                                                value={isRetiredPop ? 'PENSION' : o.mode}
                                                                                disabled={!canWrite || isRetiredPop}
                                                                                onChange={(e) => {
                                                                                    const m = e.target.value;
                                                                                    const nextFreq =
                                                                                        m === 'SALAIRE' || m === 'PENSION'
                                                                                            ? 'MONTHLY'
                                                                                            : 'BIMONTHLY';
                                                                                    const autoMax = computeRangeCeiling(r, m, nextFreq);
                                                                                    updateThisRep({
                                                                                        mode: m,
                                                                                        frequency: nextFreq,
                                                                                        ...(autoMax != null
                                                                                            ? { minInstalments: 1, maxInstalments: autoMax }
                                                                                            : {}),
                                                                                    });
                                                                                }}
                                                                            >
                                                                                {isRetiredPop ? (
                                                                                    <option value="PENSION">PENSION (Retraités)</option>
                                                                                ) : isActivePop ? (
                                                                                    <>
                                                                                        <option value="PRIME">PRIME (Actifs)</option>
                                                                                        <option value="SALAIRE">SALAIRE (Actifs)</option>
                                                                                    </>
                                                                                ) : (
                                                                                    <>
                                                                                        <option value="PRIME">PRIME (Actifs)</option>
                                                                                        <option value="SALAIRE">SALAIRE (Actifs)</option>
                                                                                        <option value="PENSION">PENSION (Retraités)</option>
                                                                                    </>
                                                                                )}
                                                                            </select>
                                                                        </div>
                                                                        <div className="pret-field">
                                                                            <label>Périodicité</label>
                                                                            <select
                                                                                value={o.frequency}
                                                                                disabled={!canWrite}
                                                                                onChange={(e) => {
                                                                                    const nextFreq = e.target.value;
                                                                                    const autoMax = computeRangeCeiling(r, o.mode, nextFreq);
                                                                                    updateThisRep({
                                                                                        frequency: nextFreq,
                                                                                        ...(autoMax != null
                                                                                            ? { minInstalments: 1, maxInstalments: autoMax }
                                                                                            : {}),
                                                                                    });
                                                                                }}
                                                                            >
                                                                                <option value="BIMONTHLY">Bimestrielle (6 / an)</option>
                                                                                <option value="MONTHLY">Mensuelle (12 / an)</option>
                                                                            </select>
                                                                        </div>
                                                                    </div>

                                                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18 }}>
                                                                        <label className="pret-check">
                                                                            <input
                                                                                type="radio"
                                                                                name={`rep-inst-mode-${idx}-${oLocalIdx}`}
                                                                                checked={!isFixedInst}
                                                                                disabled={!canWrite}
                                                                                onChange={() => {
                                                                                    setRepaymentInstModeOverrides((prev) => ({
                                                                                        ...prev,
                                                                                        [repModeKey]: 'RANGE',
                                                                                    }));
                                                                                    updateThisRep({
                                                                                        minInstalments: 1,
                                                                                        maxInstalments: Math.max(2, o.maxInstalments),
                                                                                    });
                                                                                }}
                                                                            />
                                                                            <span>Choix libre (Min – Max)</span>
                                                                        </label>
                                                                        <label className="pret-check">
                                                                            <input
                                                                                type="radio"
                                                                                name={`rep-inst-mode-${idx}-${oLocalIdx}`}
                                                                                checked={isFixedInst}
                                                                                disabled={!canWrite}
                                                                                onChange={() => {
                                                                                    setRepaymentInstModeOverrides((prev) => ({
                                                                                        ...prev,
                                                                                        [repModeKey]: 'FIXED',
                                                                                    }));
                                                                                    const fixed = Math.max(1, o.maxInstalments);
                                                                                    updateThisRep({
                                                                                        minInstalments: fixed,
                                                                                        maxInstalments: fixed,
                                                                                    });
                                                                                }}
                                                                            />
                                                                            <span>Nombre d’échéances fixe</span>
                                                                        </label>
                                                                    </div>

                                                                    <div className="pret-formgrid">
                                                                        {isFixedInst ? (
                                                                            <div className="pret-field">
                                                                                <label>Nombre d’échéances fixe *</label>
                                                                                <input
                                                                                    type="number"
                                                                                    min={1}
                                                                                    value={o.maxInstalments > 0 ? o.maxInstalments : ''}
                                                                                    disabled={!canWrite}
                                                                                    onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                                                                    onChange={(e) => {
                                                                                        setRepaymentInstModeOverrides((prev) => ({
                                                                                            ...prev,
                                                                                            [repModeKey]: 'FIXED',
                                                                                        }));
                                                                                        const v = parseNonNegativeInt(e.target.value, 0) ?? 0;
                                                                                        updateThisRep({
                                                                                            minInstalments: v,
                                                                                            maxInstalments: v,
                                                                                        });
                                                                                    }}
                                                                                />
                                                                            </div>
                                                                        ) : (
                                                                            <>
                                                                                <div className="pret-field">
                                                                                    <label>Échéances min</label>
                                                                                    <input
                                                                                        type="number"
                                                                                        min={1}
                                                                                        value={o.minInstalments > 0 ? o.minInstalments : ''}
                                                                                        disabled={!canWrite}
                                                                                        onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                                                                        onChange={(e) => {
                                                                                            setRepaymentInstModeOverrides((prev) => ({
                                                                                                ...prev,
                                                                                                [repModeKey]: 'RANGE',
                                                                                            }));
                                                                                            updateThisRep({
                                                                                                minInstalments:
                                                                                                    parseNonNegativeInt(e.target.value, 0) ?? 0,
                                                                                            });
                                                                                        }}
                                                                                    />
                                                                                </div>
                                                                                <div className="pret-field">
                                                                                    <label>Échéances max</label>
                                                                                    <input
                                                                                        type="number"
                                                                                        min={1}
                                                                                        max={durationCeiling ?? undefined}
                                                                                        value={o.maxInstalments > 0 ? o.maxInstalments : ''}
                                                                                        disabled={!canWrite}
                                                                                        onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                                                                        onChange={(e) => {
                                                                                            setRepaymentInstModeOverrides((prev) => ({
                                                                                                ...prev,
                                                                                                [repModeKey]: 'RANGE',
                                                                                            }));
                                                                                            updateThisRep({
                                                                                                maxInstalments:
                                                                                                    parseNonNegativeInt(e.target.value, 0) ?? 0,
                                                                                            });
                                                                                        }}
                                                                                    />
                                                                                    {durationCeiling != null && (
                                                                                        <span className="pret-format-hint">
                                                                                            Plafond selon durée max : {durationCeiling} échéances
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                    {rangeInstError && (
                                                                        <div style={{ fontSize: 12.5, color: 'var(--danger)', fontWeight: 500 }}>
                                                                            {rangeInstError}
                                                                        </div>
                                                                    )}
                                                                    {canWrite && (
                                                                        <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                                                                            <button
                                                                                type="button"
                                                                                className="pret-btn small danger"
                                                                                onClick={() => {
                                                                                    const popLabel =
                                                                                        o.beneficiaryType === 'ACTIVE'
                                                                                            ? 'Actifs'
                                                                                            : o.beneficiaryType === 'RETIRED'
                                                                                            ? 'Retraités'
                                                                                            : 'Tous';
                                                                                    askDelete(
                                                                                        `la modalité de remboursement ${popLabel} (${o.mode})`,
                                                                                        () =>
                                                                                            commitFormulaRepayments((list) =>
                                                                                                list.filter((_, i) => i !== oLocalIdx)
                                                                                            )
                                                                                    );
                                                                                }}
                                                                            >
                                                                                <PretIcon name="trash" size={13} /> Retirer
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })()}

                                    {canWrite && (
                                        <div style={{ textAlign: 'right' }}>
                                            <button
                                                type="button"
                                                className="pret-btn small danger"
                                                onClick={() =>
                                                    askDelete(r.label || 'cette formule', () => {
                                                        const nextRanges = config.amountRanges.filter(
                                                            (_, i) => i !== idx
                                                        );
                                                        const nextRepayments = config.repaymentOptions
                                                            .filter(
                                                                (o) =>
                                                                    o.rangeIndex !== idx &&
                                                                    !(r.id != null && o.rangeId === r.id)
                                                            )
                                                            .map((o) =>
                                                                o.rangeIndex != null && o.rangeIndex > idx
                                                                    ? { ...o, rangeIndex: o.rangeIndex - 1 }
                                                                    : o
                                                            );
                                                        onChange({
                                                            ...config,
                                                            amountRanges: nextRanges,
                                                            repaymentOptions: nextRepayments,
                                                        });
                                                    })
                                                }
                                            >
                                                <PretIcon name="trash" size={13} /> Supprimer
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        };

                        return (
                            <div className="pret-panel">
                                <div className="pret-panel-head">
                                    <h3 className="pret-panel-title">2. Montants par échelle &amp; Options de remboursement</h3>
                                    <Link to="/backoffice/pret/parametres" className="pret-btn small ghost">
                                        <PretIcon name="settings" size={13} /> Gérer les échelles
                                    </Link>
                                </div>

                                {currentNature === 'PRET_DON' ? (
                                    <>
                                        {/* SECTION 1: PARTIE PRÊT */}
                                        <PretCollapsibleSection
                                            title={`Partie Prêt — Plages de montant & formules (${pretRanges.length})`}
                                            badge={<span className="pret-badge navy">Prêt remboursable</span>}
                                            actions={
                                                canWrite ? (
                                                    <button
                                                        type="button"
                                                        className="pret-btn small"
                                                        onClick={() => openAddFormulaModal('PRET')}
                                                    >
                                                        <PretIcon name="plus" size={14} /> Ajouter une formule Prêt
                                                    </button>
                                                ) : undefined
                                            }
                                        >
                                            {pretRanges.length === 0 ? (
                                                <div className="pret-empty" style={{ padding: '20px 16px' }}>
                                                    <strong>Aucune formule Prêt définie</strong>
                                                    Ajoutez une formule Prêt (ex. montant fixe 4 000 DH ou plage min–max pour les échelles ≥ 9).
                                                </div>
                                            ) : (
                                                <div className="pret-stack">
                                                    {pretRanges.map(({ r, idx }) => renderFormulaCard(r, idx, 'PRET'))}
                                                </div>
                                            )}
                                        </PretCollapsibleSection>

                                        <div className="pret-divider" />

                                        {/* SECTION 2: PARTIE DON */}
                                        <PretCollapsibleSection
                                            title={`Partie Don — Montant & adhérents bénéficiaires (${donRanges.length})`}
                                            badge={<span className="pret-badge success">Don non remboursable</span>}
                                            actions={
                                                canWrite ? (
                                                    <button
                                                        type="button"
                                                        className="pret-btn small"
                                                        onClick={() => openAddFormulaModal('DON')}
                                                    >
                                                        <PretIcon name="plus" size={14} /> Ajouter une formule Don
                                                    </button>
                                                ) : undefined
                                            }
                                        >
                                            {donRanges.length === 0 ? (
                                                <div className="pret-empty" style={{ padding: '20px 16px' }}>
                                                    <strong>Aucune formule Don définie</strong>
                                                    Ajoutez une formule Don en précisant le montant (ex. 1 500 DH) et les échelles / bénéficiaires éligibles (ex. échelle ≤ 8).
                                                </div>
                                            ) : (
                                                <div className="pret-stack">
                                                    {donRanges.map(({ r, idx }) => renderFormulaCard(r, idx, 'DON'))}
                                                </div>
                                            )}
                                        </PretCollapsibleSection>
                                    </>
                                ) : (
                                    <PretCollapsibleSection
                                        title={
                                            currentNature === 'DON'
                                                ? `Formules de Don & bénéficiaires (${config.amountRanges.length})`
                                                : `Plages de montant & formules (${config.amountRanges.length})`
                                        }
                                        actions={
                                            canWrite ? (
                                                <button
                                                    type="button"
                                                    className="pret-btn small"
                                                    onClick={() =>
                                                        openAddFormulaModal(currentNature === 'DON' ? 'DON' : 'PRET')
                                                    }
                                                >
                                                    <PretIcon name="plus" size={14} />{' '}
                                                    {currentNature === 'DON'
                                                        ? 'Ajouter une formule Don'
                                                        : 'Ajouter une formule'}
                                                </button>
                                            ) : undefined
                                        }
                                    >
                                        {config.amountRanges.length === 0 ? (
                                            <div className="pret-empty" style={{ padding: '20px 16px' }}>
                                                <strong>Aucune formule de montant définie</strong>
                                                Ajoutez au moins une formule pour permettre la simulation.
                                            </div>
                                        ) : (
                                            <div className="pret-stack">
                                                {indexedRanges.map(({ r, idx }) =>
                                                    renderFormulaCard(r, idx, currentNature === 'DON' ? 'DON' : 'PRET')
                                                )}
                                            </div>
                                        )}
                                    </PretCollapsibleSection>
                                )}
                        </div>
                        );
                    })()}

                    {/* TAB 4: CHARGES & INSURANCE */}
                    {activeTab === 'charges' && (
                        <div className="pret-panel">
                            <PretCollapsibleSection
                                title={`3. Frais, Contribution solidaire & Assurance (${config.charges.length})`}
                                actions={
                                    <>
                                        <Link to="/backoffice/pret/parametres" className="pret-btn small ghost">
                                            <PretIcon name="settings" size={13} /> Types de frais
                                        </Link>
                                        {canWrite && (
                                            <button
                                                type="button"
                                                className="pret-btn small"
                                                onClick={() =>
                                                    setAddModal({
                                                        type: 'charge',
                                                        draft: {
                                                            code: nextIncrementedCode(
                                                                'CHARGE',
                                                                config.charges.map((c) => c.code)
                                                            ),
                                                            chargeType: activeChargeTypes[0]?.code || 'CONTRIBUTION_SOLIDAIRE',
                                                            ratePercent: '2.75',
                                                            fixedAmount: '',
                                                            minCapital: '',
                                                            maxCapital: '',
                                                            beneficiaryType: 'ALL',
                                                            description: '',
                                                            descriptionAr: '',
                                                            toConfirm: false,
                                                        },
                                                    })
                                                }
                                            >
                                                <PretIcon name="plus" size={14} /> Ajouter une charge
                                            </button>
                                        )}
                                    </>
                                }
                            >

                                {config.charges.length === 0 ? (
                                    <div className="pret-empty">
                                        <strong>Aucun frais ou assurance configuré</strong>
                                        Ajoutez des frais de dossier, une contribution solidaire ou une assurance si applicable.
                                    </div>
                                ) : (
                                    <div className="pret-stack">
                                        {config.charges.map((c, idx) => {
                                            const isFixedCharge = Boolean(c.fixedAmount && !c.ratePercent);
                                            const filteredChargeTypes = getChargeTypesForBeneficiary(c.beneficiaryType);
                                            return (
                                                <div key={idx} className="pret-soft-block" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                                    <div className="pret-formgrid">
                                                        <div className="pret-field">
                                                            <label>Code charge (auto)</label>
                                                            <input value={c.code || `CHARGE_${idx + 1}`} disabled />
                                                        </div>
                                                        <div className="pret-field">
                                                            <label>Applicabilité</label>
                                                            <select
                                                                value={c.beneficiaryType || 'ALL'}
                                                                disabled={!canWrite}
                                                                onChange={(e) => {
                                                                    const nextPop = e.target.value;
                                                                    const nextChargeType = resolveChargeTypeForBeneficiary(
                                                                        nextPop,
                                                                        c.chargeType
                                                                    );
                                                                    const next = [...config.charges];
                                                                    next[idx] = {
                                                                        ...c,
                                                                        beneficiaryType: nextPop,
                                                                        chargeType: nextChargeType,
                                                                    };
                                                                    onChange({ ...config, charges: next });
                                                                }}
                                                            >
                                                                {getApplicabilityOptions((config.nature || 'PRET').toUpperCase() === 'PRET_DON').map((opt) => (
                                                                    <option key={opt.value} value={opt.value}>
                                                                        {opt.label}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                        <div className="pret-field">
                                                            <label>Type de charge</label>
                                                            <select
                                                                value={c.chargeType || filteredChargeTypes[0]?.code || 'FRAIS_DOSSIER'}
                                                                disabled={!canWrite || (c.beneficiaryType || '').toUpperCase() === 'RETIRED'}
                                                                onChange={(e) => {
                                                                    const next = [...config.charges];
                                                                    next[idx] = { ...c, chargeType: e.target.value };
                                                                    onChange({ ...config, charges: next });
                                                                }}
                                                            >
                                                                {!filteredChargeTypes.some((ct) => ct.code === c.chargeType) &&
                                                                    c.chargeType && (
                                                                        <option value={c.chargeType}>{c.chargeType}</option>
                                                                    )}
                                                                {filteredChargeTypes.map((ct) => (
                                                                    <option key={ct.id} value={ct.code}>
                                                                        {ct.label}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                        <div className="pret-field">
                                                            <label>Libellé affiché (FR)</label>
                                                            <input
                                                                value={c.description || ''}
                                                                disabled={!canWrite}
                                                                onChange={(e) => {
                                                                    const next = [...config.charges];
                                                                    next[idx] = { ...c, description: e.target.value };
                                                                    onChange({ ...config, charges: next });
                                                                }}
                                                            />
                                                        </div>
                                                        <div className="pret-field">
                                                            <label>Libellé affiché (AR)</label>
                                                            <PretArabicInput
                                                                value={c.descriptionAr || ''}
                                                                disabled={!canWrite}
                                                                onChange={(v) => {
                                                                    const next = [...config.charges];
                                                                    next[idx] = { ...c, descriptionAr: v };
                                                                    onChange({ ...config, charges: next });
                                                                }}
                                                            />
                                                        </div>
                                                    </div>

                                                    <div style={{ padding: '10px 14px', borderRadius: 10, background: '#fff', border: '1px solid var(--line)' }}>
                                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, marginBottom: 10 }}>
                                                            <label className="pret-check">
                                                                <input
                                                                    type="radio"
                                                                    name={`charge-mode-${idx}`}
                                                                    checked={!isFixedCharge}
                                                                    disabled={!canWrite}
                                                                    onChange={() => {
                                                                        const next = [...config.charges];
                                                                        next[idx] = {
                                                                            ...c,
                                                                            fixedAmount: '',
                                                                            ratePercent: c.ratePercent || '0',
                                                                        };
                                                                        onChange({ ...config, charges: next });
                                                                    }}
                                                                />
                                                                <span>Pourcentage — Taux (%)</span>
                                                            </label>
                                                            <label className="pret-check">
                                                                <input
                                                                    type="radio"
                                                                    name={`charge-mode-${idx}`}
                                                                    checked={isFixedCharge}
                                                                    disabled={!canWrite}
                                                                    onChange={() => {
                                                                        const next = [...config.charges];
                                                                        next[idx] = {
                                                                            ...c,
                                                                            ratePercent: '',
                                                                            fixedAmount: c.fixedAmount || '0',
                                                                        };
                                                                        onChange({ ...config, charges: next });
                                                                    }}
                                                                />
                                                                <span>Montant fixe (DH)</span>
                                                            </label>
                                                        </div>
                                                        <div className="pret-formgrid">
                                                            {!isFixedCharge ? (
                                                                <div className="pret-field">
                                                                    <label>Taux (%)</label>
                                                                    <input
                                                                        type="number"
                                                                        min={0}
                                                                        step="0.01"
                                                                        value={c.ratePercent || ''}
                                                                        disabled={!canWrite}
                                                                        onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                                        onChange={(e) => {
                                                                            const next = [...config.charges];
                                                                            next[idx] = {
                                                                                ...c,
                                                                                ratePercent: sanitizeNonNegativeString(e.target.value, true),
                                                                                fixedAmount: '',
                                                                            };
                                                                            onChange({ ...config, charges: next });
                                                                        }}
                                                                    />
                                                                    {c.ratePercent && (
                                                                        <span className="pret-format-hint">
                                                                            {formatPercent(c.ratePercent)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <div className="pret-field">
                                                                    <label>Montant fixe (DH)</label>
                                                                    <input
                                                                        type="number"
                                                                        min={0}
                                                                        value={c.fixedAmount || ''}
                                                                        disabled={!canWrite}
                                                                        onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                                        onChange={(e) => {
                                                                            const next = [...config.charges];
                                                                            next[idx] = {
                                                                                ...c,
                                                                                fixedAmount: sanitizeNonNegativeString(e.target.value, true),
                                                                                ratePercent: '',
                                                                            };
                                                                            onChange({ ...config, charges: next });
                                                                        }}
                                                                    />
                                                                    {c.fixedAmount && (
                                                                        <span className="pret-format-hint">
                                                                            {formatDh(c.fixedAmount)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {renderChargeConditionControls(c, !canWrite, (patch) => {
                                                        const next = [...config.charges];
                                                        next[idx] = { ...c, ...patch };
                                                        onChange({ ...config, charges: next });
                                                    })}
                                                    {canWrite && (
                                                        <div style={{ textAlign: 'right' }}>
                                                            <button
                                                                type="button"
                                                                className="pret-btn small danger"
                                                                onClick={() =>
                                                                    askDelete(c.description || c.code, () =>
                                                                        onChange({
                                                                            ...config,
                                                                            charges: config.charges.filter((_, i) => i !== idx),
                                                                        })
                                                                    )
                                                                }
                                                            >
                                                                <PretIcon name="trash" size={13} /> Supprimer
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </PretCollapsibleSection>
                        </div>
                    )}

                    {/* TAB 5: ELIGIBILITY RULES (CASCADING CONFIGURABLE SELECTS) */}
                    {activeTab === 'rules' && (
                        <div className="pret-panel">
                            <PretCollapsibleSection
                                title={`4. Conditions d’éligibilité (${config.eligibilityRules.length})`}
                                actions={
                                    <>
                                        <Link to="/backoffice/pret/parametres" className="pret-btn small ghost">
                                            <PretIcon name="settings" size={13} /> Gérer les règles & seuils
                                        </Link>
                                        {canWrite && (
                                            <button
                                                type="button"
                                                className="pret-btn small"
                                                onClick={() => {
                                                    const firstRt = activeRuleTypes[0];
                                                    const firstCode = firstRt?.code || 'SENIORITY_MIN_YEARS';
                                                    const firstVal =
                                                        firstRt?.linkedValues.find((v) => v.active)?.code || '';
                                                    setAddModal({
                                                        type: 'rule',
                                                        draft: {
                                                            code: nextIncrementedCode(
                                                                'REGLE',
                                                                config.eligibilityRules.map((r) => r.code)
                                                            ),
                                                            ruleType: firstCode,
                                                            adherentField: isDynamicFieldRule(firstCode)
                                                                ? ADHERENT_FIELD_CATALOG[0].key
                                                                : null,
                                                            label: firstRt?.label || '',
                                                            labelAr: firstRt?.labelAr || '',
                                                            targetPopulation: 'ALL',
                                                            operator: getDefaultOperatorForRule(firstCode),
                                                            referenceValue: firstVal,
                                                            effect: 'BLOQUANT',
                                                            failureMessage: '',
                                                            failureMessageAr: '',
                                                            active: true,
                                                        },
                                                    });
                                                }}
                                            >
                                                <PretIcon name="plus" size={14} /> Ajouter une condition
                                            </button>
                                        )}
                                    </>
                                }
                            >

                                {config.eligibilityRules.length === 0 ? (
                                    <div className="pret-empty">
                                        <strong>Aucune condition d’éligibilité</strong>
                                        Ajoutez des règles de contrôle (ancienneté, RIB, quotité cessible, âge limite…).
                                    </div>
                                ) : (
                                    <div className="pret-stack">
                                        {config.eligibilityRules.map((rule, idx) => (
                                            <div key={idx} className="pret-soft-block">
                                                <div className="pret-formgrid">
                                                    {renderRuleComparisonControls(rule, !canWrite, (patch) => {
                                                        const next = [...config.eligibilityRules];
                                                        next[idx] = { ...rule, ...patch };
                                                        onChange({ ...config, eligibilityRules: next });
                                                    })}
                                                    <div className="pret-field">
                                                        <label>Intitulé (FR) *</label>
                                                        <input
                                                            value={rule.label || ''}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.eligibilityRules];
                                                                next[idx] = { ...rule, label: e.target.value };
                                                                onChange({ ...config, eligibilityRules: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Intitulé (AR)</label>
                                                        <PretArabicInput
                                                            value={rule.labelAr || ''}
                                                            disabled={!canWrite}
                                                            onChange={(v) => {
                                                                const next = [...config.eligibilityRules];
                                                                next[idx] = { ...rule, labelAr: v };
                                                                onChange({ ...config, eligibilityRules: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Message en cas de refus (FR)</label>
                                                        <input
                                                            value={rule.failureMessage || ''}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.eligibilityRules];
                                                                next[idx] = { ...rule, failureMessage: e.target.value };
                                                                onChange({ ...config, eligibilityRules: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Message en cas de refus (AR)</label>
                                                        <PretArabicInput
                                                            value={rule.failureMessageAr || ''}
                                                            disabled={!canWrite}
                                                            onChange={(v) => {
                                                                const next = [...config.eligibilityRules];
                                                                next[idx] = { ...rule, failureMessageAr: v };
                                                                onChange({ ...config, eligibilityRules: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Applicabilité</label>
                                                        <select
                                                            value={rule.targetPopulation || 'ALL'}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.eligibilityRules];
                                                                next[idx] = { ...rule, targetPopulation: e.target.value };
                                                                onChange({ ...config, eligibilityRules: next });
                                                            }}
                                                        >
                                                            {getApplicabilityOptions((config.nature || 'PRET').toUpperCase() === 'PRET_DON').map((opt) => (
                                                                <option key={opt.value} value={opt.value}>
                                                                    {opt.label}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                </div>
                                                <div className="pret-spread" style={{ marginTop: 10 }}>
                                                    <label className="pret-check">
                                                        <input
                                                            type="checkbox"
                                                            checked={Boolean(rule.active)}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.eligibilityRules];
                                                                next[idx] = { ...rule, active: e.target.checked };
                                                                onChange({ ...config, eligibilityRules: next });
                                                            }}
                                                        />
                                                        <span>Règle active</span>
                                                    </label>
                                                    {canWrite && (
                                                        <button
                                                            type="button"
                                                            className="pret-btn small danger"
                                                            onClick={() =>
                                                                askDelete(rule.label || rule.code, () =>
                                                                    onChange({
                                                                        ...config,
                                                                        eligibilityRules: config.eligibilityRules.filter(
                                                                            (_, i) => i !== idx
                                                                        ),
                                                                    })
                                                                )
                                                            }
                                                        >
                                                            <PretIcon name="trash" size={13} /> Supprimer
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </PretCollapsibleSection>
                        </div>
                    )}

                    {/* TAB 6: REQUIRED DOCUMENTS */}
                    {activeTab === 'documents' && (
                        <div className="pret-panel">
                            <PretCollapsibleSection
                                title={`5. Pièces justificatives (${config.requiredDocuments.length})`}
                                actions={
                                    canWrite ? (
                                        <button
                                            type="button"
                                            className="pret-btn small"
                                            onClick={() =>
                                                setAddModal({
                                                    type: 'document',
                                                    draft: {
                                                        code: nextIncrementedCode(
                                                            'PIECE',
                                                            config.requiredDocuments.map((d) => d.code)
                                                        ),
                                                        label: '',
                                                        labelAr: '',
                                                        description: '',
                                                        descriptionAr: '',
                                                        mandatory: true,
                                                        documentPhase: 'PHASE_1',
                                                        extensions: 'pdf',
                                                        maxSizeBytes: 10485760,
                                                        condition: 'ALL',
                                                    },
                                                })
                                            }
                                        >
                                            <PretIcon name="plus" size={14} /> Ajouter une pièce
                                        </button>
                                    ) : undefined
                                }
                            >

                                {config.requiredDocuments.length === 0 ? (
                                    <div className="pret-empty">
                                        <strong>Aucune pièce justificative configurée</strong>
                                        Ajoutez les documents que l’adhérent devra joindre à sa demande.
                                    </div>
                                ) : (
                                    <div className="pret-stack">
                                        {config.requiredDocuments.map((doc, idx) => (
                                            <div key={idx} className="pret-soft-block">
                                                <div className="pret-formgrid">
                                                    <div className="pret-field">
                                                        <label>Code pièce (auto)</label>
                                                        <input value={doc.code || ''} disabled />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Phase de collecte</label>
                                                        <select
                                                            value={doc.documentPhase || 'PHASE_1'}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.requiredDocuments];
                                                                next[idx] = { ...doc, documentPhase: e.target.value };
                                                                onChange({ ...config, requiredDocuments: next });
                                                            }}
                                                        >
                                                            <option value="PHASE_1">Phase 1 — Dépôt initial en ligne</option>
                                                            <option value="PHASE_2">
                                                                Phase 2 — Complément après accord préliminaire
                                                            </option>
                                                        </select>
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Intitulé (FR) *</label>
                                                        <input
                                                            value={doc.label || ''}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.requiredDocuments];
                                                                next[idx] = { ...doc, label: e.target.value };
                                                                onChange({ ...config, requiredDocuments: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Intitulé (AR)</label>
                                                        <PretArabicInput
                                                            value={doc.labelAr || ''}
                                                            disabled={!canWrite}
                                                            onChange={(v) => {
                                                                const next = [...config.requiredDocuments];
                                                                next[idx] = { ...doc, labelAr: v };
                                                                onChange({ ...config, requiredDocuments: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Instructions pour l’adhérent (FR)</label>
                                                        <input
                                                            value={doc.description || ''}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.requiredDocuments];
                                                                next[idx] = { ...doc, description: e.target.value };
                                                                onChange({ ...config, requiredDocuments: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Instructions pour l’adhérent (AR)</label>
                                                        <PretArabicInput
                                                            value={doc.descriptionAr || ''}
                                                            disabled={!canWrite}
                                                            onChange={(v) => {
                                                                const next = [...config.requiredDocuments];
                                                                next[idx] = { ...doc, descriptionAr: v };
                                                                onChange({ ...config, requiredDocuments: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Applicabilité</label>
                                                        <select
                                                            value={doc.condition || 'ALL'}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.requiredDocuments];
                                                                next[idx] = { ...doc, condition: e.target.value };
                                                                onChange({ ...config, requiredDocuments: next });
                                                            }}
                                                        >
                                                            {getApplicabilityOptions((config.nature || 'PRET').toUpperCase() === 'PRET_DON').map((opt) => (
                                                                <option key={opt.value} value={opt.value}>
                                                                    {opt.label}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                </div>
                                                <div className="pret-spread" style={{ marginTop: 10 }}>
                                                    <label className="pret-check">
                                                        <input
                                                            type="checkbox"
                                                            checked={Boolean(doc.mandatory)}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.requiredDocuments];
                                                                next[idx] = { ...doc, mandatory: e.target.checked };
                                                                onChange({ ...config, requiredDocuments: next });
                                                            }}
                                                        />
                                                        <span>Pièce obligatoire</span>
                                                    </label>
                                                    {canWrite && (
                                                        <button
                                                            type="button"
                                                            className="pret-btn small danger"
                                                            onClick={() =>
                                                                askDelete(doc.label || doc.code, () =>
                                                                    onChange({
                                                                        ...config,
                                                                        requiredDocuments: config.requiredDocuments.filter(
                                                                            (_, i) => i !== idx
                                                                        ),
                                                                    })
                                                                )
                                                            }
                                                        >
                                                            <PretIcon name="trash" size={13} /> Supprimer
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </PretCollapsibleSection>
                        </div>
                    )}

                    {/* TAB 7: FRONT-OFFICE STEPS */}
                    {activeTab === 'front-steps' && (
                        <div className="pret-panel">
                            <PretCollapsibleSection
                                title={`7. Étapes du parcours Adhérent (${config.frontSteps.length})`}
                                actions={
                                    canWrite ? (
                                        <button
                                            type="button"
                                            className="pret-btn small"
                                            onClick={() =>
                                                setAddModal({
                                                    type: 'front-step',
                                                    draft: {
                                                        code: nextIncrementedCode(
                                                            'ETAPE',
                                                            config.frontSteps.map((s) => s.code)
                                                        ),
                                                        stepType: 'CONTACT_VALIDATION',
                                                        label: '',
                                                        labelAr: '',
                                                        description: '',
                                                        descriptionAr: '',
                                                        consentText: '',
                                                        consentTextAr: '',
                                                        mandatory: true,
                                                        condition: 'ALL',
                                                        active: true,
                                                    },
                                                })
                                            }
                                        >
                                            <PretIcon name="plus" size={14} /> Ajouter une étape
                                        </button>
                                    ) : undefined
                                }
                            >

                                {config.frontSteps.length === 0 ? (
                                    <div className="pret-empty">
                                        <strong>Aucune étape adhérent</strong>
                                        Ajoutez les étapes que l’adhérent suivra lors du dépôt de sa demande.
                                    </div>
                                ) : (
                                    <div className="pret-stack">
                                        {config.frontSteps.map((s, idx) => {
                                            const isLoanNature = (config.nature || 'PRET').toUpperCase() !== 'DON';
                                            const isDeductionStep =
                                                (s.stepType || '').toUpperCase() === 'CONSENT_DEDUCTION';
                                            const deductionCount = config.frontSteps.filter(
                                                (fs) => (fs.stepType || '').toUpperCase() === 'CONSENT_DEDUCTION'
                                            ).length;
                                            const lockDeductionStep =
                                                isLoanNature && isDeductionStep && deductionCount <= 1;

                                            return (
                                                <div key={idx} className="pret-soft-block">
                                                    <div className="pret-spread" style={{ marginBottom: 12 }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                            <strong>
                                                                Étape #{idx + 1} · {s.label || s.code}
                                                            </strong>
                                                            {lockDeductionStep && (
                                                                <span className="pret-badge info">Obligatoire (Prêt)</span>
                                                            )}
                                                        </div>
                                                        {canWrite && (
                                                            <div className="pret-actions">
                                                                <button
                                                                    type="button"
                                                                    className="pret-btn small secondary"
                                                                    disabled={idx === 0}
                                                                    onClick={() =>
                                                                        onChange({
                                                                            ...config,
                                                                            frontSteps: moveItem(config.frontSteps, idx, -1),
                                                                        })
                                                                    }
                                                                >
                                                                    ↑ Monter
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="pret-btn small secondary"
                                                                    disabled={idx === config.frontSteps.length - 1}
                                                                    onClick={() =>
                                                                        onChange({
                                                                            ...config,
                                                                            frontSteps: moveItem(config.frontSteps, idx, 1),
                                                                        })
                                                                    }
                                                                >
                                                                    ↓ Descendre
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="pret-btn small danger"
                                                                    disabled={lockDeductionStep}
                                                                    title={
                                                                        lockDeductionStep
                                                                            ? 'L’autorisation de prélèvement est obligatoire pour un prêt et ne peut pas être supprimée.'
                                                                            : undefined
                                                                    }
                                                                    onClick={() => {
                                                                        if (lockDeductionStep) {
                                                                            toast.error(
                                                                                'Suppression impossible',
                                                                                'L’étape « Autorisation de prélèvement » est obligatoire pour un prêt.'
                                                                            );
                                                                            return;
                                                                        }
                                                                        askDelete(s.label || s.code, () =>
                                                                            onChange({
                                                                                ...config,
                                                                                frontSteps: config.frontSteps.filter(
                                                                                    (_, i) => i !== idx
                                                                                ),
                                                                            })
                                                                        );
                                                                    }}
                                                                >
                                                                    <PretIcon name="trash" size={13} /> Supprimer
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="pret-formgrid">
                                                        <div className="pret-field">
                                                            <label>Code étape (auto)</label>
                                                            <input value={s.code || ''} disabled />
                                                        </div>
                                                        <div className="pret-field">
                                                            <label>Type d’étape *</label>
                                                            <select
                                                                value={s.stepType}
                                                                disabled={!canWrite || lockDeductionStep}
                                                                onChange={(e) => {
                                                                    const next = [...config.frontSteps];
                                                                    next[idx] = { ...s, stepType: e.target.value };
                                                                    onChange({ ...config, frontSteps: next });
                                                                }}
                                                            >
                                                                {!activeFrontStepTypes.some((st) => st.value === s.stepType) &&
                                                                    s.stepType && (
                                                                        <option value={s.stepType}>{s.stepType}</option>
                                                                    )}
                                                                {activeFrontStepTypes.map((st) => (
                                                                    <option key={st.value} value={st.value}>
                                                                        {st.label}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                        <div className="pret-field">
                                                            <label>Titre affiché (FR) *</label>
                                                            <input
                                                                value={s.label || ''}
                                                                disabled={!canWrite}
                                                                onChange={(e) => {
                                                                    const next = [...config.frontSteps];
                                                                    next[idx] = { ...s, label: e.target.value };
                                                                    onChange({ ...config, frontSteps: next });
                                                                }}
                                                            />
                                                        </div>
                                                        <div className="pret-field">
                                                            <label>Titre affiché (AR)</label>
                                                            <PretArabicInput
                                                                value={s.labelAr || ''}
                                                                disabled={!canWrite}
                                                                onChange={(v) => {
                                                                    const next = [...config.frontSteps];
                                                                    next[idx] = { ...s, labelAr: v };
                                                                    onChange({ ...config, frontSteps: next });
                                                                }}
                                                            />
                                                        </div>
                                                        <div className="pret-field">
                                                            <label>Consigne affichée à l’adhérent (FR)</label>
                                                            <input
                                                                value={s.description || ''}
                                                                disabled={!canWrite}
                                                                onChange={(e) => {
                                                                    const next = [...config.frontSteps];
                                                                    next[idx] = { ...s, description: e.target.value };
                                                                    onChange({ ...config, frontSteps: next });
                                                                }}
                                                            />
                                                        </div>
                                                        <div className="pret-field">
                                                            <label>Consigne affichée à l’adhérent (AR)</label>
                                                            <PretArabicInput
                                                                value={s.descriptionAr || ''}
                                                                disabled={!canWrite}
                                                                onChange={(v) => {
                                                                    const next = [...config.frontSteps];
                                                                    next[idx] = { ...s, descriptionAr: v };
                                                                    onChange({ ...config, frontSteps: next });
                                                                }}
                                                            />
                                                        </div>
                                                        <div className="pret-field">
                                                            <label>Applicabilité</label>
                                                            <select
                                                                value={s.condition || 'ALL'}
                                                                disabled={!canWrite}
                                                                onChange={(e) => {
                                                                    const next = [...config.frontSteps];
                                                                    next[idx] = { ...s, condition: e.target.value };
                                                                    onChange({ ...config, frontSteps: next });
                                                                }}
                                                            >
                                                                {getApplicabilityOptions((config.nature || 'PRET').toUpperCase() === 'PRET_DON').map((opt) => (
                                                                    <option key={opt.value} value={opt.value}>
                                                                        {opt.label}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                        {(s.stepType || '').toUpperCase() === 'NOTARY_VALIDATION' && (
                                                            <div
                                                                className="pret-field full"
                                                                style={{
                                                                    padding: '12px 14px',
                                                                    borderRadius: 10,
                                                                    background: '#f8fafc',
                                                                    border: '1px solid var(--line)',
                                                                }}
                                                            >
                                                                <label style={{ fontWeight: 700, color: 'var(--fos-navy)' }}>
                                                                    Moment de saisie du RIB du notaire (par le gestionnaire métier)
                                                                </label>
                                                                <div
                                                                    style={{
                                                                        display: 'flex',
                                                                        flexDirection: 'column',
                                                                        gap: 8,
                                                                        marginTop: 6,
                                                                    }}
                                                                >
                                                                    <label className="pret-check">
                                                                        <input
                                                                            type="radio"
                                                                            name={`notary-phase-step-${idx}`}
                                                                            checked={
                                                                                (config.notaryRibPhase || 'CREATION').toUpperCase() !==
                                                                                'COMPLEMENT'
                                                                            }
                                                                            disabled={!canWrite}
                                                                            onChange={() =>
                                                                                onChange({
                                                                                    ...config,
                                                                                    notaryRibPhase: 'CREATION',
                                                                                })
                                                                            }
                                                                        />
                                                                        <span>
                                                                            <strong>Dès la création de la demande</strong> — l’adhérent
                                                                            joint le scan du RIB / engagement notarié ; le gestionnaire
                                                                            métier saisit le RIB dès la réception.
                                                                        </span>
                                                                    </label>
                                                                    <label className="pret-check">
                                                                        <input
                                                                            type="radio"
                                                                            name={`notary-phase-step-${idx}`}
                                                                            checked={
                                                                                (config.notaryRibPhase || '').toUpperCase() ===
                                                                                'COMPLEMENT'
                                                                            }
                                                                            disabled={!canWrite}
                                                                            onChange={() =>
                                                                                onChange({
                                                                                    ...config,
                                                                                    notaryRibPhase: 'COMPLEMENT',
                                                                                })
                                                                            }
                                                                        />
                                                                        <span>
                                                                            <strong>Lors de la phase de complément du dossier</strong> —
                                                                            l’adhérent fournit les documents physiques en phase de
                                                                            complément ; le gestionnaire métier saisit le RIB à cette
                                                                            étape.
                                                                        </span>
                                                                    </label>
                                                                </div>
                                                            </div>
                                                        )}
                                                        {s.stepType?.startsWith('CONSENT_') && (
                                                            <>
                                                                <div className="pret-field">
                                                                    <label>Texte d’engagement / consentement (FR)</label>
                                                                    <textarea
                                                                        value={s.consentText || ''}
                                                                        disabled={!canWrite}
                                                                        onChange={(e) => {
                                                                            const next = [...config.frontSteps];
                                                                            next[idx] = { ...s, consentText: e.target.value };
                                                                            onChange({ ...config, frontSteps: next });
                                                                        }}
                                                                    />
                                                                </div>
                                                                <div className="pret-field">
                                                                    <label>Texte d’engagement / consentement (AR)</label>
                                                                    <PretArabicTextArea
                                                                        value={s.consentTextAr || ''}
                                                                        disabled={!canWrite}
                                                                        onChange={(v) => {
                                                                            const next = [...config.frontSteps];
                                                                            next[idx] = { ...s, consentTextAr: v };
                                                                            onChange({ ...config, frontSteps: next });
                                                                        }}
                                                                    />
                                                                </div>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </PretCollapsibleSection>
                        </div>
                    )}

                    {/* TAB 8: UNIFIED WORKFLOW */}
                    {activeTab === 'workflow' && (
                        <div className="pret-panel">
                            <PretCollapsibleSection
                                title={`8. Workflow Unifié — Front-Office & Back-Office (${config.workflowSteps.length})`}
                                actions={
                                    canWrite ? (
                                        <button
                                            type="button"
                                            className="pret-btn small"
                                            onClick={() =>
                                                setAddModal({
                                                    type: 'workflow-step',
                                                    draft: {
                                                        code: nextIncrementedCode(
                                                            'STATUT',
                                                            config.workflowSteps.map((w) => w.code)
                                                        ),
                                                        backofficeLabel: '',
                                                        frontofficeLabel: 'En cours de traitement',
                                                        frontofficeLabelAr: 'قيد المعالجة',
                                                        frontDescription: '',
                                                        frontDescriptionAr: '',
                                                        responsibleRole: 'CASE_MANAGER',
                                                        expectedMemberAction: 'WAIT',
                                                        slaDays: 5,
                                                        condition: 'ALL',
                                                        badgeKind: 'neutral',
                                                        initialState: false,
                                                        finalState: false,
                                                        transitions: [],
                                                    },
                                                })
                                            }
                                        >
                                            <PretIcon name="plus" size={14} /> Ajouter un statut workflow
                                        </button>
                                    ) : undefined
                                }
                            >
                                <div className="pret-note" style={{ marginBottom: 16 }}>
                                    Définissez exactement les étapes de traitement de ce circuit (par exemple, retirez les
                                    étapes DAF si ce type de prestation ne nécessite pas de validation DAF).
                                </div>

                                {config.workflowSteps.length === 0 ? (
                                    <div className="pret-empty">
                                        <strong>Aucun statut workflow défini</strong>
                                        Ajoutez les statuts et décisions qui piloteront le cycle de vie des dossiers.
                                    </div>
                                ) : (
                                    <div className="pret-stack">
                                        {config.workflowSteps.map((wf, idx) => (
                                            <div key={idx} className="pret-soft-block">
                                                <div className="pret-spread" style={{ marginBottom: 12 }}>
                                                    <div className="pret-actions">
                                                        <strong>
                                                            #{idx + 1} · <span className="pret-code">{wf.code}</span>
                                                        </strong>
                                                        <span
                                                            className={`pret-badge ${wf.badgeKind === 'success'
                                                                ? 'success'
                                                                : wf.badgeKind === 'warning'
                                                                    ? 'warning'
                                                                    : wf.badgeKind === 'danger'
                                                                        ? 'danger'
                                                                        : ''
                                                                }`}
                                                        >
                                                            BO : {wf.backofficeLabel}
                                                        </span>
                                                        <span className="pret-badge pink">
                                                            Adhérent : {wf.frontofficeLabel}
                                                        </span>
                                                        {wf.initialState && <span className="pret-badge">Départ</span>}
                                                        {wf.finalState && <span className="pret-badge success">Final</span>}
                                                    </div>
                                                    {canWrite && (
                                                        <div className="pret-actions">
                                                            <button
                                                                type="button"
                                                                className="pret-btn small secondary"
                                                                disabled={idx === 0}
                                                                onClick={() =>
                                                                    onChange({
                                                                        ...config,
                                                                        workflowSteps: moveItem(
                                                                            config.workflowSteps,
                                                                            idx,
                                                                            -1
                                                                        ),
                                                                    })
                                                                }
                                                            >
                                                                ↑
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="pret-btn small secondary"
                                                                disabled={idx === config.workflowSteps.length - 1}
                                                                onClick={() =>
                                                                    onChange({
                                                                        ...config,
                                                                        workflowSteps: moveItem(
                                                                            config.workflowSteps,
                                                                            idx,
                                                                            1
                                                                        ),
                                                                    })
                                                                }
                                                            >
                                                                ↓
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="pret-btn small danger"
                                                                onClick={() => {
                                                                    const targetCode = (wf.code || '').trim().toUpperCase();
                                                                    const incomingRefs: string[] = [];
                                                                    config.workflowSteps.forEach((other, otherIdx) => {
                                                                        if (otherIdx === idx) return;
                                                                        (other.transitions || []).forEach((tr) => {
                                                                            if (
                                                                                (tr.targetStateCode || '')
                                                                                    .trim()
                                                                                    .toUpperCase() === targetCode
                                                                            ) {
                                                                                incomingRefs.push(
                                                                                    `« ${tr.actionLabel || tr.actionCode} » (étape « ${other.backofficeLabel || other.code} »)`
                                                                                );
                                                                            }
                                                                        });
                                                                    });
                                                                    if (incomingRefs.length > 0) {
                                                                        toast.error(
                                                                            'Suppression impossible',
                                                                            `Le statut « ${wf.backofficeLabel || wf.code} » est utilisé comme statut d’arrivée par : ${incomingRefs.join(', ')}. Modifiez ou supprimez d’abord ces décisions.`
                                                                        );
                                                                        return;
                                                                    }
                                                                    askDelete(wf.backofficeLabel || wf.code, () =>
                                                                        onChange({
                                                                            ...config,
                                                                            workflowSteps: config.workflowSteps.filter(
                                                                                (_, i) => i !== idx
                                                                            ),
                                                                            withdrawalStatuses: (
                                                                                config.withdrawalStatuses || []
                                                                            ).filter(
                                                                                (s) =>
                                                                                    s.trim().toUpperCase() !== targetCode
                                                                            ),
                                                                        })
                                                                    );
                                                                }}
                                                            >
                                                                <PretIcon name="trash" size={13} /> Supprimer
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="pret-formgrid">
                                                    <div className="pret-field">
                                                        <label>Libellé Back-Office *</label>
                                                        <input
                                                            value={wf.backofficeLabel || ''}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.workflowSteps];
                                                                next[idx] = { ...wf, backofficeLabel: e.target.value };
                                                                onChange({ ...config, workflowSteps: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Responsable de l’étape</label>
                                                        <select
                                                            value={wf.responsibleRole || 'CASE_MANAGER'}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.workflowSteps];
                                                                next[idx] = { ...wf, responsibleRole: e.target.value };
                                                                onChange({ ...config, workflowSteps: next });
                                                            }}
                                                        >
                                                            {!activeWorkflowRoles.some(
                                                                (r) => r.value === wf.responsibleRole
                                                            ) &&
                                                                wf.responsibleRole && (
                                                                    <option value={wf.responsibleRole}>
                                                                        {wf.responsibleRole}
                                                                    </option>
                                                                )}
                                                            {activeWorkflowRoles.map((r) => (
                                                                <option key={r.value} value={r.value}>
                                                                    {r.label}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Statut vu par l’Adhérent (FR) *</label>
                                                        <input
                                                            value={wf.frontofficeLabel || ''}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.workflowSteps];
                                                                next[idx] = { ...wf, frontofficeLabel: e.target.value };
                                                                onChange({ ...config, workflowSteps: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Statut vu par l’Adhérent (AR)</label>
                                                        <PretArabicInput
                                                            value={wf.frontofficeLabelAr || ''}
                                                            disabled={!canWrite}
                                                            onChange={(v) => {
                                                                const next = [...config.workflowSteps];
                                                                next[idx] = { ...wf, frontofficeLabelAr: v };
                                                                onChange({ ...config, workflowSteps: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Message explicatif Adhérent (FR)</label>
                                                        <input
                                                            value={wf.frontDescription || ''}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.workflowSteps];
                                                                next[idx] = { ...wf, frontDescription: e.target.value };
                                                                onChange({ ...config, workflowSteps: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Message explicatif Adhérent (AR)</label>
                                                        <PretArabicInput
                                                            value={wf.frontDescriptionAr || ''}
                                                            disabled={!canWrite}
                                                            onChange={(v) => {
                                                                const next = [...config.workflowSteps];
                                                                next[idx] = { ...wf, frontDescriptionAr: v };
                                                                onChange({ ...config, workflowSteps: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Action attendue côté Adhérent</label>
                                                        <select
                                                            value={wf.expectedMemberAction || 'WAIT'}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.workflowSteps];
                                                                next[idx] = { ...wf, expectedMemberAction: e.target.value };
                                                                onChange({ ...config, workflowSteps: next });
                                                            }}
                                                        >
                                                            <option value="WAIT">Attente de traitement</option>
                                                            <option value="RESCAN_DOC">Nouveau scan requis</option>
                                                            <option value="UPLOAD_PHASE2_DOC">Complément Phase 2 requis</option>
                                                            <option value="NONE">Aucune (état final)</option>
                                                        </select>
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Couleur du badge</label>
                                                        <select
                                                            value={wf.badgeKind || 'neutral'}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.workflowSteps];
                                                                next[idx] = { ...wf, badgeKind: e.target.value };
                                                                onChange({ ...config, workflowSteps: next });
                                                            }}
                                                        >
                                                            {BADGE_KINDS.map((b) => (
                                                                <option key={b.value} value={b.value}>
                                                                    {b.label}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Délai cible (jours ouvrés)</label>
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            value={wf.slaDays ?? ''}
                                                            disabled={!canWrite}
                                                            onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                                            onChange={(e) => {
                                                                const next = [...config.workflowSteps];
                                                                next[idx] = {
                                                                    ...wf,
                                                                    slaDays: parseNonNegativeInt(e.target.value, 0),
                                                                };
                                                                onChange({ ...config, workflowSteps: next });
                                                            }}
                                                        />
                                                    </div>
                                                    <div className="pret-field">
                                                        <label>Applicabilité</label>
                                                        <select
                                                            value={wf.condition || 'ALL'}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.workflowSteps];
                                                                next[idx] = { ...wf, condition: e.target.value };
                                                                onChange({ ...config, workflowSteps: next });
                                                            }}
                                                        >
                                                            {getApplicabilityOptions((config.nature || 'PRET').toUpperCase() === 'PRET_DON').map((opt) => (
                                                                <option key={opt.value} value={opt.value}>
                                                                    {opt.label}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                </div>

                                                <div className="pret-actions" style={{ marginTop: 10 }}>
                                                    <label className="pret-check">
                                                        <input
                                                            type="checkbox"
                                                            checked={Boolean(wf.initialState)}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.workflowSteps];
                                                                next[idx] = { ...wf, initialState: e.target.checked };
                                                                onChange({ ...config, workflowSteps: next });
                                                            }}
                                                        />
                                                        <span>Statut initial</span>
                                                    </label>
                                                    <label className="pret-check" style={{ marginLeft: 14 }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={Boolean(wf.finalState)}
                                                            disabled={!canWrite}
                                                            onChange={(e) => {
                                                                const next = [...config.workflowSteps];
                                                                next[idx] = { ...wf, finalState: e.target.checked };
                                                                onChange({ ...config, workflowSteps: next });
                                                            }}
                                                        />
                                                        <span>Statut final</span>
                                                    </label>
                                                </div>

                                                <div
                                                    style={{
                                                        marginTop: 12,
                                                        paddingTop: 12,
                                                        borderTop: '1px solid var(--line)',
                                                    }}
                                                >
                                                    <div className="pret-spread" style={{ marginBottom: 8 }}>
                                                        <small style={{ fontWeight: 700, color: 'var(--fos-navy)' }}>
                                                            Décisions / Transitions disponibles ({wf.transitions?.length || 0})
                                                        </small>
                                                        {canWrite && (
                                                            <button
                                                                type="button"
                                                                className="pret-btn small secondary"
                                                                onClick={() => {
                                                                    const allActionCodes = config.workflowSteps.flatMap(
                                                                        (step) => (step.transitions || []).map((t) => t.actionCode)
                                                                    );
                                                                    setAddModal({
                                                                        type: 'workflow-transition',
                                                                        wfIndex: idx,
                                                                        draft: {
                                                                            actionCode: nextIncrementedCode(
                                                                                'ACTION',
                                                                                allActionCodes
                                                                            ),
                                                                            actionLabel: '',
                                                                            targetStateCode:
                                                                                config.workflowSteps[idx + 1]?.code ||
                                                                                config.workflowSteps[0]?.code ||
                                                                                'VIRE',
                                                                            requiredPermission: 'business:approve',
                                                                            requiresReason: false,
                                                                            requiresComment: false,
                                                                        },
                                                                    });
                                                                }}
                                                            >
                                                                <PretIcon name="plus" size={13} /> Ajouter une décision
                                                            </button>
                                                        )}
                                                    </div>
                                                    {(wf.transitions || []).length === 0 ? (
                                                        <span className="pret-sub">Aucune transition sortante.</span>
                                                    ) : (
                                                        (wf.transitions || []).map((tr, tIdx) => (
                                                            <div key={tIdx} className="pret-transition-row">
                                                                <span style={{ fontSize: 12.5 }}>
                                                                    <strong>{tr.actionLabel}</strong> →{' '}
                                                                    <span className="pret-code">{tr.targetStateCode}</span>{' '}
                                                                    <span className="pret-badge">
                                                                        {permissionLabel(tr.requiredPermission)}
                                                                    </span>
                                                                </span>
                                                                {canWrite && (
                                                                    <button
                                                                        type="button"
                                                                        className="pret-btn small ghost"
                                                                        onClick={() =>
                                                                            askDelete(tr.actionLabel, () => {
                                                                                const next = [...config.workflowSteps];
                                                                                next[idx] = {
                                                                                    ...wf,
                                                                                    transitions: wf.transitions.filter(
                                                                                        (_, i) => i !== tIdx
                                                                                    ),
                                                                                };
                                                                                onChange({ ...config, workflowSteps: next });
                                                                            })
                                                                        }
                                                                    >
                                                                        <PretIcon name="trash" size={13} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </PretCollapsibleSection>
                        </div>
                    )}

                    {tabFooter && <div className="pret-tab-save-bar">{tabFooter}</div>}
                </div>
            </div>

            {/* UNIFIED ADD POPUP MODAL FOR ALL SUB-ELEMENTS */}
            <PretModal
                open={Boolean(addModal)}
                title={modalTitle}
                subtitle={contextLabel}
                size="md"
                onClose={() => setAddModal(null)}
                footer={
                    <>
                        <button type="button" className="pret-btn secondary" onClick={() => setAddModal(null)}>
                            Annuler
                        </button>
                        <button type="submit" form="pret-studio-add-form" className="pret-btn">
                            <PretIcon name="plus" size={15} /> Ajouter
                        </button>
                    </>
                }
            >
                {addModal && (
                    <form id="pret-studio-add-form" onSubmit={commitAddModal}>
                        <div className="pret-formgrid">
                            {addModal.type === 'advantage' && (
                                <>
                                    <div className="pret-field">
                                        <label>Titre (FR) *</label>
                                        <input
                                            value={addModal.draft.titleFr}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, titleFr: e.target.value },
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Titre (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.titleAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, titleAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field full">
                                        <label>Description (FR) *</label>
                                        <input
                                            value={addModal.draft.descFr}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, descFr: e.target.value },
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="pret-field full">
                                        <label>Description (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.descAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, descAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                </>
                            )}

                            {addModal.type === 'custom-param' && (
                                <>
                                    <div className="pret-field">
                                        <label>Code du paramètre (auto)</label>
                                        <input value={addModal.draft.code} disabled />
                                    </div>
                                    <div className="pret-field">
                                        <label>Usage *</label>
                                        <select
                                            value={addModal.draft.category}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, category: e.target.value },
                                                })
                                            }
                                        >
                                            <option value="SAISIE">Saisie — Question demandée à l’adhérent</option>
                                            <option value="INFO">Information — Affichée sur la fiche</option>
                                            <option value="INTERNE">Interne — Réservé au Back-Office</option>
                                        </select>
                                    </div>
                                    <div className="pret-field">
                                        <label>Libellé (FR) *</label>
                                        <input
                                            value={addModal.draft.label}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, label: e.target.value },
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Libellé (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.labelAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, labelAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Type de champ</label>
                                        <select
                                            value={addModal.draft.valueType}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, valueType: e.target.value },
                                                })
                                            }
                                        >
                                            <option value="TEXT">Texte court</option>
                                            <option value="TEXTAREA">Texte multiligne</option>
                                            <option value="NUMBER">Nombre</option>
                                            <option value="CURRENCY">Montant (DH)</option>
                                            <option value="PERCENT">Pourcentage (%)</option>
                                            <option value="DATE">Date</option>
                                            <option value="BOOLEAN">Case à cocher</option>
                                            <option value="SELECT">Liste de choix</option>
                                        </select>
                                    </div>
                                    <div className="pret-field">
                                        <label>Valeur par défaut / affichée</label>
                                        <input
                                            value={addModal.draft.defaultValue || ''}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, defaultValue: e.target.value },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Unité (optionnel)</label>
                                        <input
                                            value={addModal.draft.unit || ''}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, unit: e.target.value },
                                                })
                                            }
                                        />
                                    </div>
                                    {addModal.draft.category === 'SAISIE' && config.frontSteps.length > 0 && (
                                        <div className="pret-field">
                                            <label>Étape Front-Office</label>
                                            <select
                                                value={addModal.draft.stepCode || config.frontSteps[0].code}
                                                onChange={(e) =>
                                                    setAddModal({
                                                        ...addModal,
                                                        draft: { ...addModal.draft, stepCode: e.target.value },
                                                    })
                                                }
                                            >
                                                {config.frontSteps.map((s) => (
                                                    <option key={s.code} value={s.code}>
                                                        {s.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                    {addModal.draft.valueType === 'SELECT' && (
                                        <SelectOptionsEditor
                                            options={addModal.draft.options || []}
                                            onChange={(newOpts) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, options: newOpts },
                                                })
                                            }
                                        />
                                    )}
                                    <div className="pret-field full">
                                        <label className="pret-check">
                                            <input
                                                type="checkbox"
                                                checked={Boolean(addModal.draft.required)}
                                                onChange={(e) =>
                                                    setAddModal({
                                                        ...addModal,
                                                        draft: { ...addModal.draft, required: e.target.checked },
                                                    })
                                                }
                                            />
                                            <span>Champ obligatoire pour l’adhérent</span>
                                        </label>
                                    </div>
                                </>
                            )}

                            {addModal.type === 'range' && (
                                <>
                                    <div className="pret-field">
                                        <label>Libellé de la formule (FR) *</label>
                                        <input
                                            value={addModal.draft.label}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, label: e.target.value },
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Libellé de la formule (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.labelAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, labelAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                    {(config.nature || 'PRET').toUpperCase() === 'PRET_DON' && (
                                        <div className="pret-field">
                                            <label>Nature de cette formule *</label>
                                            <select
                                                value={(addModal.draft.benefitKind || 'PRET').toUpperCase()}
                                                onChange={(e) => {
                                                    const nextKind = e.target.value;
                                                    const curMode = (addModal.draft.calculationMode || 'RANGE').toUpperCase();
                                                    const nextMode =
                                                        nextKind === 'DON' && curMode === 'RANGE' ? 'FIXED' : curMode;
                                                    setAddModal({
                                                        ...addModal,
                                                        draft: {
                                                            ...addModal.draft,
                                                            benefitKind: nextKind,
                                                            calculationMode: nextMode,
                                                            maxAmount: nextMode === 'FIXED' ? addModal.draft.minAmount : addModal.draft.maxAmount,
                                                            stepAmount: nextMode === 'FIXED' ? '0' : addModal.draft.stepAmount,
                                                            maxYears: nextKind === 'DON' ? null : addModal.draft.maxYears ?? 3,
                                                            maxMonths: nextKind === 'DON' ? null : addModal.draft.maxMonths,
                                                        },
                                                    });
                                                }}
                                            >
                                                <option value="PRET">Prêt (remboursable)</option>
                                                <option value="DON">Don (non remboursable)</option>
                                            </select>
                                        </div>
                                    )}
                                    <div className="pret-field">
                                        <label>Population ciblée</label>
                                        <select
                                            value={(addModal.draft.beneficiaryType || 'ALL').toUpperCase()}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, beneficiaryType: e.target.value },
                                                })
                                            }
                                        >
                                            <option value="ALL">Actifs & Retraités</option>
                                            <option value="ACTIVE">Actifs uniquement</option>
                                            <option value="RETIRED">Retraités uniquement</option>
                                        </select>
                                    </div>
                                    <div className="pret-field">
                                        <label>Mode de calcul du montant</label>
                                        <select
                                            value={(() => {
                                                const isDonDraft =
                                                    (config.nature || 'PRET').toUpperCase() === 'DON' ||
                                                    (addModal.draft.benefitKind || 'PRET').toUpperCase() === 'DON';
                                                const raw = (addModal.draft.calculationMode || (isDonDraft ? 'FIXED' : 'RANGE')).toUpperCase();
                                                return isDonDraft && raw === 'RANGE' ? 'FIXED' : raw;
                                            })()}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, calculationMode: e.target.value },
                                                })
                                            }
                                        >
                                            {((config.nature || 'PRET').toUpperCase() === 'DON' ||
                                                (addModal.draft.benefitKind || 'PRET').toUpperCase() === 'DON'
                                                ? DON_CALC_MODE_OPTIONS
                                                : CALC_MODE_OPTIONS
                                            ).map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="pret-field">
                                        <label>Échelle min</label>
                                        <select
                                            value={addModal.draft.minGrade ?? ''}
                                            onChange={(e) => {
                                                const nextMin = e.target.value ? Number(e.target.value) : null;
                                                const nextMax =
                                                    nextMin != null &&
                                                        addModal.draft.maxGrade != null &&
                                                        addModal.draft.maxGrade < nextMin
                                                        ? nextMin
                                                        : addModal.draft.maxGrade;
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, minGrade: nextMin, maxGrade: nextMax },
                                                });
                                            }}
                                        >
                                            <option value="">Toutes les échelles</option>
                                            {activeEchelles.map((ech) => (
                                                <option key={ech.id} value={ech.code}>
                                                    {ech.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="pret-field">
                                        <label>Échelle max</label>
                                        <select
                                            value={addModal.draft.maxGrade ?? ''}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: {
                                                        ...addModal.draft,
                                                        maxGrade: e.target.value ? Number(e.target.value) : null,
                                                    },
                                                })
                                            }
                                        >
                                            <option value="">Toutes les échelles</option>
                                            {activeEchelles
                                                .filter(
                                                    (ech) =>
                                                        addModal.draft.minGrade == null ||
                                                        Number(ech.code) >= addModal.draft.minGrade
                                                )
                                                .map((ech) => (
                                                    <option key={ech.id} value={ech.code}>
                                                        {ech.label}
                                                    </option>
                                                ))}
                                        </select>
                                    </div>
                                    {(config.nature || 'PRET').toUpperCase() !== 'DON' &&
                                        (addModal.draft.benefitKind || 'PRET').toUpperCase() !== 'DON' && (() => {
                                            const modalDurKey = 'modal_range';
                                            const modalDurUnit: 'YEARS' | 'MONTHS' =
                                                durationUnitOverrides[modalDurKey] ??
                                                (addModal.draft.maxMonths != null && addModal.draft.maxYears == null
                                                    ? 'MONTHS'
                                                    : 'YEARS');
                                            return (
                                                <div className="pret-field full">
                                                    <label>Durée maximale</label>
                                                    <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 6 }}>
                                                        <label className="pret-check">
                                                            <input
                                                                type="radio"
                                                                name="modal_range_duration_unit"
                                                                checked={modalDurUnit === 'YEARS'}
                                                                onChange={() => {
                                                                    setDurationUnitOverrides((prev) => ({
                                                                        ...prev,
                                                                        [modalDurKey]: 'YEARS',
                                                                    }));
                                                                    setAddModal({
                                                                        ...addModal,
                                                                        draft: {
                                                                            ...addModal.draft,
                                                                            maxMonths: null,
                                                                            maxYears: addModal.draft.maxYears ?? 2,
                                                                        },
                                                                    });
                                                                }}
                                                            />
                                                            <span>Par années</span>
                                                        </label>
                                                        <label className="pret-check">
                                                            <input
                                                                type="radio"
                                                                name="modal_range_duration_unit"
                                                                checked={modalDurUnit === 'MONTHS'}
                                                                onChange={() => {
                                                                    setDurationUnitOverrides((prev) => ({
                                                                        ...prev,
                                                                        [modalDurKey]: 'MONTHS',
                                                                    }));
                                                                    setAddModal({
                                                                        ...addModal,
                                                                        draft: {
                                                                            ...addModal.draft,
                                                                            maxYears: null,
                                                                            maxMonths: addModal.draft.maxMonths ?? 10,
                                                                        },
                                                                    });
                                                                }}
                                                            />
                                                            <span>Par mois</span>
                                                        </label>
                                                    </div>
                                                    {modalDurUnit === 'YEARS' ? (
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            placeholder="Ex. 2 ou 3 ans"
                                                            value={addModal.draft.maxYears ?? ''}
                                                            onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                                            onChange={(e) =>
                                                                setAddModal({
                                                                    ...addModal,
                                                                    draft: {
                                                                        ...addModal.draft,
                                                                        maxYears: parseNonNegativeInt(e.target.value, 1),
                                                                        maxMonths: null,
                                                                    },
                                                                })
                                                            }
                                                        />
                                                    ) : (
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            placeholder="Ex. 8 ou 10 mois"
                                                            value={addModal.draft.maxMonths ?? ''}
                                                            onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                                            onChange={(e) =>
                                                                setAddModal({
                                                                    ...addModal,
                                                                    draft: {
                                                                        ...addModal.draft,
                                                                        maxMonths: parseNonNegativeInt(e.target.value, 1),
                                                                        maxYears: null,
                                                                    },
                                                                })
                                                            }
                                                        />
                                                    )}
                                                </div>
                                            );
                                        })()}
                                    {(addModal.draft.calculationMode || 'RANGE').toUpperCase() === 'PERCENTAGE' ? (
                                        <div className="pret-field">
                                            <label>Pourcentage pris en charge (%) *</label>
                                            <input
                                                type="number"
                                                min={0}
                                                max={100}
                                                step="0.5"
                                                value={addModal.draft.percentageRate || ''}
                                                onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                onChange={(e) =>
                                                    setAddModal({
                                                        ...addModal,
                                                        draft: {
                                                            ...addModal.draft,
                                                            percentageRate: sanitizeNonNegativeString(e.target.value, true),
                                                        },
                                                    })
                                                }
                                                required
                                            />
                                        </div>
                                    ) : ((config.nature || 'PRET').toUpperCase() === 'DON' ||
                                        (addModal.draft.benefitKind || 'PRET').toUpperCase() === 'DON' ||
                                        (addModal.draft.calculationMode || 'RANGE').toUpperCase() === 'FIXED') ? (
                                        <div className="pret-field">
                                            <label>
                                                {(config.nature || 'PRET').toUpperCase() === 'DON' ||
                                                    (addModal.draft.benefitKind || 'PRET').toUpperCase() === 'DON'
                                                    ? 'Montant du don (DH) *'
                                                    : 'Montant fixe (DH) *'}
                                            </label>
                                            <input
                                                type="number"
                                                min={0}
                                                value={addModal.draft.minAmount}
                                                onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                onChange={(e) => {
                                                    const v = sanitizeNonNegativeString(e.target.value, true);
                                                    setAddModal({
                                                        ...addModal,
                                                        draft: {
                                                            ...addModal.draft,
                                                            minAmount: v,
                                                            maxAmount: v,
                                                            stepAmount: '0',
                                                        },
                                                    });
                                                }}
                                                required
                                            />
                                        </div>
                                    ) : (
                                        <>
                                            <div className="pret-field">
                                                <label>Montant min (DH) *</label>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={addModal.draft.minAmount}
                                                    onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                    onChange={(e) =>
                                                        setAddModal({
                                                            ...addModal,
                                                            draft: {
                                                                ...addModal.draft,
                                                                minAmount: sanitizeNonNegativeString(e.target.value, true),
                                                            },
                                                        })
                                                    }
                                                    required
                                                />
                                            </div>
                                            <div className="pret-field">
                                                <label>Montant max (DH) *</label>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={addModal.draft.maxAmount}
                                                    onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                    onChange={(e) =>
                                                        setAddModal({
                                                            ...addModal,
                                                            draft: {
                                                                ...addModal.draft,
                                                                maxAmount: sanitizeNonNegativeString(e.target.value, true),
                                                            },
                                                        })
                                                    }
                                                    required
                                                />
                                            </div>
                                            <div className="pret-field">
                                                <label>Palier (DH) *</label>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    value={addModal.draft.stepAmount}
                                                    onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                    onChange={(e) =>
                                                        setAddModal({
                                                            ...addModal,
                                                            draft: {
                                                                ...addModal.draft,
                                                                stepAmount: sanitizeNonNegativeString(e.target.value, true),
                                                            },
                                                        })
                                                    }
                                                    required
                                                />
                                            </div>
                                        </>
                                    )}
                                    {config.sharedQuota === false && (() => {
                                        const draftQuotaMode: 'BUDGET' | 'PLACES' = modalRangeQuotaMode;
                                        return (
                                            <div className="pret-field full" style={{ marginTop: 6 }}>
                                                <label>Plafond alloué à cette formule</label>
                                                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 8 }}>
                                                    <label className="pret-check" style={{ cursor: 'pointer' }}>
                                                        <input
                                                            type="radio"
                                                            name="modal_range_quota_mode"
                                                            checked={draftQuotaMode === 'BUDGET'}
                                                            onChange={() => {
                                                                setModalRangeQuotaMode('BUDGET');
                                                                setAddModal({
                                                                    ...addModal,
                                                                    draft: {
                                                                        ...addModal.draft,
                                                                        allocatedPlaces: null,
                                                                        allocatedBudget: addModal.draft.allocatedBudget || '',
                                                                    },
                                                                });
                                                            }}
                                                        />
                                                        <span>Budget alloué (DH)</span>
                                                    </label>
                                                    <label className="pret-check" style={{ cursor: 'pointer' }}>
                                                        <input
                                                            type="radio"
                                                            name="modal_range_quota_mode"
                                                            checked={draftQuotaMode === 'PLACES'}
                                                            onChange={() => {
                                                                setModalRangeQuotaMode('PLACES');
                                                                setAddModal({
                                                                    ...addModal,
                                                                    draft: {
                                                                        ...addModal.draft,
                                                                        allocatedBudget: '',
                                                                        allocatedPlaces: addModal.draft.allocatedPlaces ?? null,
                                                                    },
                                                                });
                                                            }}
                                                        />
                                                        <span>Nombre de places allouées</span>
                                                    </label>
                                                </div>
                                                {draftQuotaMode === 'BUDGET' ? (
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        placeholder="Ex. 500000"
                                                        value={addModal.draft.allocatedBudget || ''}
                                                        onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                        onChange={(e) =>
                                                            setAddModal({
                                                                ...addModal,
                                                                draft: {
                                                                    ...addModal.draft,
                                                                    allocatedBudget: sanitizeNonNegativeString(e.target.value, true),
                                                                    allocatedPlaces: null,
                                                                },
                                                            })
                                                        }
                                                    />
                                                ) : (
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        placeholder="Ex. 200"
                                                        value={addModal.draft.allocatedPlaces ?? ''}
                                                        onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                                        onChange={(e) =>
                                                            setAddModal({
                                                                ...addModal,
                                                                draft: {
                                                                    ...addModal.draft,
                                                                    allocatedPlaces: parseNonNegativeInt(e.target.value, 0),
                                                                    allocatedBudget: '',
                                                                },
                                                            })
                                                        }
                                                    />
                                                )}
                                            </div>
                                        );
                                    })()}
                                </>
                            )}

                            {addModal.type === 'charge' && (() => {
                                const isFixedChargeDraft = Boolean(addModal.draft.fixedAmount && !addModal.draft.ratePercent);
                                const modalChargeTypes = getChargeTypesForBeneficiary(addModal.draft.beneficiaryType);
                                return (
                                <>
                                    <div className="pret-field">
                                        <label>Code charge (auto)</label>
                                        <input value={addModal.draft.code} disabled />
                                    </div>
                                    <div className="pret-field">
                                        <label>Applicabilité</label>
                                        <select
                                            value={addModal.draft.beneficiaryType || 'ALL'}
                                            onChange={(e) => {
                                                const nextPop = e.target.value;
                                                const nextType = resolveChargeTypeForBeneficiary(
                                                    nextPop,
                                                    addModal.draft.chargeType
                                                );
                                                setAddModal({
                                                    ...addModal,
                                                    draft: {
                                                        ...addModal.draft,
                                                        beneficiaryType: nextPop,
                                                        chargeType: nextType,
                                                    },
                                                });
                                            }}
                                        >
                                            {getApplicabilityOptions((config.nature || 'PRET').toUpperCase() === 'PRET_DON').map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="pret-field">
                                        <label>Type de charge</label>
                                        <select
                                            value={addModal.draft.chargeType}
                                            disabled={(addModal.draft.beneficiaryType || '').toUpperCase() === 'RETIRED'}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, chargeType: e.target.value },
                                                })
                                            }
                                        >
                                            {modalChargeTypes.map((ct) => (
                                                <option key={ct.id} value={ct.code}>
                                                    {ct.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="pret-field">
                                        <label>Libellé affiché (FR) *</label>
                                        <input
                                            value={addModal.draft.description || ''}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, description: e.target.value },
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Libellé affiché (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.descriptionAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, descriptionAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field full">
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                                            <label className="pret-check">
                                                <input
                                                    type="radio"
                                                    name="modal-charge-mode"
                                                    checked={!isFixedChargeDraft}
                                                    onChange={() =>
                                                        setAddModal({
                                                            ...addModal,
                                                            draft: {
                                                                ...addModal.draft,
                                                                fixedAmount: '',
                                                                ratePercent: addModal.draft.ratePercent || '2.75',
                                                            },
                                                        })
                                                    }
                                                />
                                                <span>Pourcentage — Taux (%)</span>
                                            </label>
                                            <label className="pret-check">
                                                <input
                                                    type="radio"
                                                    name="modal-charge-mode"
                                                    checked={isFixedChargeDraft}
                                                    onChange={() =>
                                                        setAddModal({
                                                            ...addModal,
                                                            draft: {
                                                                ...addModal.draft,
                                                                ratePercent: '',
                                                                fixedAmount: addModal.draft.fixedAmount || '100',
                                                            },
                                                        })
                                                    }
                                                />
                                                <span>Montant fixe (DH)</span>
                                            </label>
                                        </div>
                                    </div>
                                    {!isFixedChargeDraft ? (
                                        <div className="pret-field">
                                            <label>Taux (%) *</label>
                                            <input
                                                type="number"
                                                min={0}
                                                step="0.01"
                                                value={addModal.draft.ratePercent || ''}
                                                onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                onChange={(e) =>
                                                    setAddModal({
                                                        ...addModal,
                                                        draft: {
                                                            ...addModal.draft,
                                                            ratePercent: sanitizeNonNegativeString(e.target.value, true),
                                                            fixedAmount: '',
                                                        },
                                                    })
                                                }
                                                required
                                            />
                                        </div>
                                    ) : (
                                        <div className="pret-field">
                                            <label>Montant fixe (DH) *</label>
                                            <input
                                                type="number"
                                                min={0}
                                                value={addModal.draft.fixedAmount || ''}
                                                onKeyDown={(e) => preventNegativeKeyDown(e, true)}
                                                onChange={(e) =>
                                                    setAddModal({
                                                        ...addModal,
                                                        draft: {
                                                            ...addModal.draft,
                                                            fixedAmount: sanitizeNonNegativeString(e.target.value, true),
                                                            ratePercent: '',
                                                        },
                                                    })
                                                }
                                                required
                                            />
                                        </div>
                                    )}
                                    <div className="pret-field full">
                                        {renderChargeConditionControls(addModal.draft, false, (patch) =>
                                            setAddModal({
                                                ...addModal,
                                                draft: { ...addModal.draft, ...patch },
                                            })
                                        )}
                                    </div>
                                </>
                                );
                            })()}

                            {addModal.type === 'rule' && (
                                <>
                                    {renderRuleComparisonControls(
                                        addModal.draft,
                                        false,
                                        (patch) =>
                                            setAddModal({
                                                ...addModal,
                                                draft: { ...addModal.draft, ...patch },
                                            }),
                                        true
                                    )}
                                    <div className="pret-field">
                                        <label>Intitulé de la condition (FR) *</label>
                                        <input
                                            value={addModal.draft.label}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, label: e.target.value },
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Intitulé de la condition (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.labelAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, labelAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Message en cas de refus (FR)</label>
                                        <input
                                            value={addModal.draft.failureMessage || ''}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, failureMessage: e.target.value },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Message en cas de refus (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.failureMessageAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, failureMessageAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                </>
                            )}

                            {addModal.type === 'document' && (
                                <>
                                    <div className="pret-field">
                                        <label>Code pièce (auto)</label>
                                        <input value={addModal.draft.code} disabled />
                                    </div>
                                    <div className="pret-field">
                                        <label>Phase de collecte</label>
                                        <select
                                            value={addModal.draft.documentPhase}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, documentPhase: e.target.value },
                                                })
                                            }
                                        >
                                            <option value="PHASE_1">Phase 1 — Dépôt initial</option>
                                            <option value="PHASE_2">Phase 2 — Complément</option>
                                        </select>
                                    </div>
                                    <div className="pret-field">
                                        <label>Intitulé de la pièce (FR) *</label>
                                        <input
                                            value={addModal.draft.label}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, label: e.target.value },
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Intitulé de la pièce (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.labelAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, labelAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Instructions (FR)</label>
                                        <input
                                            value={addModal.draft.description || ''}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, description: e.target.value },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Instructions (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.descriptionAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, descriptionAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                </>
                            )}

                            {addModal.type === 'front-step' && (
                                <>
                                    <div className="pret-field">
                                        <label>Code étape (auto)</label>
                                        <input value={addModal.draft.code} disabled />
                                    </div>
                                    <div className="pret-field">
                                        <label>Type d’étape *</label>
                                        <select
                                            value={addModal.draft.stepType}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, stepType: e.target.value },
                                                })
                                            }
                                        >
                                            {activeFrontStepTypes.map((st) => (
                                                <option key={st.value} value={st.value}>
                                                    {st.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="pret-field">
                                        <label>Titre de l’étape (FR) *</label>
                                        <input
                                            value={addModal.draft.label}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, label: e.target.value },
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Titre de l’étape (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.labelAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, labelAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Consigne affichée (FR)</label>
                                        <input
                                            value={addModal.draft.description || ''}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, description: e.target.value },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Consigne affichée (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.descriptionAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, descriptionAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                    {addModal.draft.stepType?.startsWith('CONSENT_') && (
                                        <>
                                            <div className="pret-field">
                                                <label>Texte du consentement (FR)</label>
                                                <textarea
                                                    value={addModal.draft.consentText || ''}
                                                    onChange={(e) =>
                                                        setAddModal({
                                                            ...addModal,
                                                            draft: { ...addModal.draft, consentText: e.target.value },
                                                        })
                                                    }
                                                />
                                            </div>
                                            <div className="pret-field">
                                                <label>Texte du consentement (AR)</label>
                                                <PretArabicTextArea
                                                    value={addModal.draft.consentTextAr || ''}
                                                    onChange={(v) =>
                                                        setAddModal({
                                                            ...addModal,
                                                            draft: { ...addModal.draft, consentTextAr: v },
                                                        })
                                                    }
                                                />
                                            </div>
                                        </>
                                    )}
                                </>
                            )}

                            {addModal.type === 'workflow-step' && (
                                <>
                                    <div className="pret-field">
                                        <label>Code statut (auto)</label>
                                        <input value={addModal.draft.code} disabled />
                                    </div>
                                    <div className="pret-field">
                                        <label>Responsable de l’étape</label>
                                        <select
                                            value={addModal.draft.responsibleRole}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, responsibleRole: e.target.value },
                                                })
                                            }
                                        >
                                            {activeWorkflowRoles.map((r) => (
                                                <option key={r.value} value={r.value}>
                                                    {r.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="pret-field full">
                                        <label>Libellé Back-Office *</label>
                                        <input
                                            value={addModal.draft.backofficeLabel}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, backofficeLabel: e.target.value },
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Statut vu par l’Adhérent (FR) *</label>
                                        <input
                                            value={addModal.draft.frontofficeLabel}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, frontofficeLabel: e.target.value },
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Statut vu par l’Adhérent (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.frontofficeLabelAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, frontofficeLabelAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Message explicatif Adhérent (FR)</label>
                                        <input
                                            value={addModal.draft.frontDescription || ''}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, frontDescription: e.target.value },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Message explicatif Adhérent (AR)</label>
                                        <PretArabicInput
                                            value={addModal.draft.frontDescriptionAr || ''}
                                            onChange={(v) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, frontDescriptionAr: v },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="pret-field full">
                                        <label>Action attendue côté Adhérent</label>
                                        <select
                                            value={addModal.draft.expectedMemberAction}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, expectedMemberAction: e.target.value },
                                                })
                                            }
                                        >
                                            <option value="WAIT">Attente de traitement</option>
                                            <option value="RESCAN_DOC">Nouveau scan requis</option>
                                            <option value="UPLOAD_PHASE2_DOC">Complément Phase 2 requis</option>
                                            <option value="NONE">Aucune (état final)</option>
                                        </select>
                                    </div>
                                </>
                            )}

                            {addModal.type === 'workflow-transition' && (
                                <>
                                    <div className="pret-field full">
                                        <label>Libellé du bouton de décision *</label>
                                        <input
                                            value={addModal.draft.actionLabel}
                                            placeholder="ex: Valider le dossier, Transmettre pour virement…"
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: { ...addModal.draft, actionLabel: e.target.value },
                                                })
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="pret-field">
                                        <label>Code action (auto)</label>
                                        <input value={addModal.draft.actionCode} disabled />
                                    </div>
                                    <div className="pret-field">
                                        <label>Statut cible *</label>
                                        {wfStepCodes.length > 0 ? (
                                            <select
                                                value={addModal.draft.targetStateCode}
                                                onChange={(e) =>
                                                    setAddModal({
                                                        ...addModal,
                                                        draft: {
                                                            ...addModal.draft,
                                                            targetStateCode: e.target.value,
                                                        },
                                                    })
                                                }
                                            >
                                                {wfStepCodes.map((opt) => (
                                                    <option key={opt.value} value={opt.value}>
                                                        {opt.label}
                                                    </option>
                                                ))}
                                            </select>
                                        ) : (
                                            <input
                                                value={addModal.draft.targetStateCode}
                                                onChange={(e) =>
                                                    setAddModal({
                                                        ...addModal,
                                                        draft: {
                                                            ...addModal.draft,
                                                            targetStateCode: e.target.value.toUpperCase(),
                                                        },
                                                    })
                                                }
                                                required
                                            />
                                        )}
                                    </div>
                                    <div className="pret-field full">
                                        <label>Habilitation requise</label>
                                        <select
                                            value={addModal.draft.requiredPermission}
                                            onChange={(e) =>
                                                setAddModal({
                                                    ...addModal,
                                                    draft: {
                                                        ...addModal.draft,
                                                        requiredPermission: e.target.value,
                                                    },
                                                })
                                            }
                                        >
                                            {TRANSITION_PERMISSIONS.map((p) => (
                                                <option key={p.value} value={p.value}>
                                                    {p.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="pret-field">
                                        <label className="pret-check">
                                            <input
                                                type="checkbox"
                                                checked={Boolean(addModal.draft.requiresReason)}
                                                onChange={(e) =>
                                                    setAddModal({
                                                        ...addModal,
                                                        draft: {
                                                            ...addModal.draft,
                                                            requiresReason: e.target.checked,
                                                        },
                                                    })
                                                }
                                            />
                                            <span>Motif de rejet obligatoire</span>
                                        </label>
                                    </div>
                                    <div className="pret-field">
                                        <label className="pret-check">
                                            <input
                                                type="checkbox"
                                                checked={Boolean(addModal.draft.requiresComment)}
                                                onChange={(e) =>
                                                    setAddModal({
                                                        ...addModal,
                                                        draft: {
                                                            ...addModal.draft,
                                                            requiresComment: e.target.checked,
                                                        },
                                                    })
                                                }
                                            />
                                            <span>Commentaire obligatoire</span>
                                        </label>
                                    </div>
                                </>
                            )}
                        </div>
                    </form>
                )}
            </PretModal>

            <PretConfirmDialog
                open={Boolean(confirmState)}
                title={confirmState?.title || ''}
                message={confirmState?.message || ''}
                confirmLabel="Supprimer"
                kind="danger"
                onCancel={() => setConfirmState(null)}
                onConfirm={() => confirmState?.onConfirm()}
            />
        </>
    );
};
