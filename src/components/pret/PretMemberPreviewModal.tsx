import React, { useMemo, useState } from 'react';
import type { PretParametricConfig } from '../../model/pret/pretTypes';
import { PretIcon } from './PretIcon';
import { PretModal } from './PretModal';
import { formatDh, formatPercent } from './pretInputUtils';

interface PretMemberPreviewModalProps {
    open: boolean;
    onClose: () => void;
    titleFr: string;
    titleAr?: string | null;
    badge?: string | null;
    config: PretParametricConfig;
}

export const PretMemberPreviewModal: React.FC<PretMemberPreviewModalProps> = ({
    open,
    onClose,
    titleFr,
    titleAr,
    badge,
    config,
}) => {
    const [lang, setLang] = useState<'fr' | 'ar'>('fr');
    // Admin-only simulation controls: in production Front-Office, both population & grade come from the logged-in adherent's session.
    const [simPopulation, setSimPopulation] = useState<'ACTIVE' | 'RETIRED'>('ACTIVE');
    const [simGrade, setSimGrade] = useState<number>(10);
    const [simAmount, setSimAmount] = useState<number | null>(null);
    const [simDeclaredBase, setSimDeclaredBase] = useState<number>(3000);
    const [simInstalments, setSimInstalments] = useState<number | null>(null);
    const [activeStepIdx, setActiveStepIdx] = useState(0);

    const nature = (config.nature || 'PRET').toUpperCase();
    const ranges = config.amountRanges || [];

    // Automatically resolve the matching formula from the logged-in member's population + grade (never typed by the adherent)
    const activeRange = useMemo(() => {
        if (ranges.length === 0) return null;
        const match = ranges.find((r) => {
            const pop = (r.beneficiaryType || 'ALL').toUpperCase();
            const popOk = pop === 'ALL' || pop === simPopulation;
            const minOk = r.minGrade == null || simGrade >= r.minGrade;
            const maxOk = r.maxGrade == null || simGrade <= r.maxGrade;
            return popOk && minOk && maxOk;
        });
        return match || ranges[0];
    }, [ranges, simPopulation, simGrade]);

    const resolvedKind: 'PRET' | 'DON' =
        nature === 'DON'
            ? 'DON'
            : nature === 'PRET'
            ? 'PRET'
            : (activeRange?.benefitKind || 'PRET').toUpperCase() === 'DON'
            ? 'DON'
            : 'PRET';

    const calcMode = (activeRange?.calculationMode || 'RANGE').toUpperCase();
    const minAmount = activeRange ? Math.max(0, Number(activeRange.minAmount || 0)) : 0;
    const maxAmount = activeRange ? Math.max(minAmount, Number(activeRange.maxAmount || minAmount)) : 0;
    const stepAmount = activeRange ? Math.max(1, Number(activeRange.stepAmount || 1000)) : 1000;
    const pctRate = activeRange ? Math.max(0, Number(activeRange.percentageRate || 0)) : 0;

    const effectiveAmount = useMemo(() => {
        if (calcMode === 'FIXED') return minAmount;
        if (calcMode === 'PERCENTAGE') return Math.round((simDeclaredBase * pctRate) / 100);
        if (simAmount === null) return Math.min(maxAmount, minAmount + stepAmount * 2);
        return Math.min(maxAmount, Math.max(minAmount, simAmount));
    }, [calcMode, simDeclaredBase, pctRate, simAmount, minAmount, maxAmount, stepAmount]);

    const matchesApplicability = (cond?: string | null) => {
        const c = (cond || 'ALL').toUpperCase();
        if (c === 'ALL') return true;
        if (c === 'ACTIVE') return simPopulation === 'ACTIVE';
        if (c === 'RETIRED') return simPopulation === 'RETIRED';
        if (c === 'PRET_ONLY') return resolvedKind === 'PRET';
        if (c === 'DON_ONLY') return resolvedKind === 'DON';
        return true;
    };

    const activeRangeIdx = useMemo(() => {
        if (!activeRange) return -1;
        return ranges.indexOf(activeRange);
    }, [ranges, activeRange]);

    const matchingRepayment = useMemo(() => {
        if (resolvedKind === 'DON') return null;
        const list = config.repaymentOptions || [];
        const linked = list.filter(
            (o) =>
                (activeRangeIdx >= 0 && o.rangeIndex === activeRangeIdx) ||
                (activeRange?.id != null && o.rangeId === activeRange.id)
        );
        const globals = list.filter((o) => o.rangeIndex == null && o.rangeId == null);
        const pool = linked.length > 0 ? linked : globals.length > 0 ? globals : list;
        return (
            pool.find((o) => o.beneficiaryType === simPopulation) ||
            pool.find((o) => o.beneficiaryType === 'ALL') ||
            pool[0] ||
            null
        );
    }, [config.repaymentOptions, simPopulation, resolvedKind, activeRange, activeRangeIdx]);

    const minInst = matchingRepayment ? Math.max(1, matchingRepayment.minInstalments) : 1;
    const maxInst = matchingRepayment ? Math.max(minInst, matchingRepayment.maxInstalments) : 12;
    const effectiveInst =
        simInstalments === null
            ? Math.min(maxInst, Math.max(minInst, Math.round((minInst + maxInst) / 2)))
            : Math.min(maxInst, Math.max(minInst, simInstalments));

    // Calculate estimated charges + instalment
    const simulation = useMemo(() => {
        const annualRate = resolvedKind === 'DON' ? 0 : Math.max(0, Number(config.annualRate || 0)) / 100;
        const periodsPerYear = matchingRepayment?.frequency === 'MONTHLY' ? 12 : 6;
        const periodRate = annualRate / periodsPerYear;

        let instalmentAmount = 0;
        if (resolvedKind === 'PRET' && effectiveInst > 0) {
            if (periodRate === 0) {
                instalmentAmount = effectiveAmount / effectiveInst;
            } else {
                const factor = Math.pow(1 + periodRate, effectiveInst);
                instalmentAmount = (effectiveAmount * (periodRate * factor)) / (factor - 1);
            }
        }

        const applicableCharges = (config.charges || []).filter((c) => matchesApplicability(c.beneficiaryType));
        const totalCharges = applicableCharges.reduce((acc, c) => {
            const pct = Math.max(0, Number(c.ratePercent || 0));
            const fixed = Math.max(0, Number(c.fixedAmount || 0));
            return acc + (effectiveAmount * pct) / 100 + fixed;
        }, 0);

        const netDisbursed = Math.max(0, effectiveAmount - totalCharges);
        return {
            instalmentAmount,
            totalCharges,
            netDisbursed,
            periodLabelFr: matchingRepayment?.frequency === 'MONTHLY' ? 'Mensualité estimée' : 'Échéance bimestrielle estimée',
            periodLabelAr: matchingRepayment?.frequency === 'MONTHLY' ? 'القسط الشهري التقديري' : 'القسط نصف الشهري التقديري',
        };
    }, [config.annualRate, config.charges, effectiveAmount, effectiveInst, matchingRepayment, resolvedKind, simPopulation]);

    const isAr = lang === 'ar';
    const activeSteps = (config.frontSteps || []).filter((s) => s.active && matchesApplicability(s.condition));
    const safeStepIdx = Math.min(activeStepIdx, Math.max(0, activeSteps.length - 1));
    const currentStep = activeSteps[safeStepIdx] || null;
    const infoParams = (config.customParameters || []).filter((p) => p.active && p.category === 'INFO');
    const saisieParams = (config.customParameters || []).filter((p) => p.active && p.category === 'SAISIE');
    const activeRules = (config.eligibilityRules || []).filter((r) => r.active && matchesApplicability(r.targetPopulation));
    const docs = (config.requiredDocuments || []).filter((d) => matchesApplicability(d.condition));
    const gradeLabel = simGrade >= 12 ? (isAr ? 'خارج السلم' : 'Hors échelle (HE)') : `${isAr ? 'السلم' : 'Échelle'} ${simGrade}`;

    return (
        <PretModal
            open={open}
            title="Aperçu Adhérent (Simulation en direct)"
            subtitle="Visualisez le rendu côté portail adhérent avant publication — aucune donnée n’est enregistrée."
            size="lg"
            onClose={onClose}
            footer={
                <button type="button" className="pret-btn navy" onClick={onClose}>
                    Fermer l’aperçu
                </button>
            }
        >
            <div className="pret-stack" dir={isAr ? 'rtl' : 'ltr'}>
                {/* Admin Test Bar: simulated logged-in member profile + language */}
                <div className="pret-soft-block" dir="ltr" style={{ padding: '10px 14px', background: '#f8fafc' }}>
                    <div className="pret-spread" style={{ flexWrap: 'wrap', gap: 10 }}>
                        <div className="pret-actions" style={{ gap: 8 }}>
                            <span className="pret-badge">Profil connecté simulé (test admin)</span>
                            <select
                                value={simPopulation}
                                onChange={(e) => {
                                    setSimPopulation(e.target.value as 'ACTIVE' | 'RETIRED');
                                    setSimAmount(null);
                                    setSimInstalments(null);
                                }}
                                style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--line)', fontSize: 12.5 }}
                            >
                                <option value="ACTIVE">Adhérent Actif</option>
                                <option value="RETIRED">Adhérent Retraité</option>
                            </select>
                            <select
                                value={simGrade}
                                onChange={(e) => {
                                    setSimGrade(Number(e.target.value));
                                    setSimAmount(null);
                                }}
                                style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--line)', fontSize: 12.5 }}
                            >
                                {Array.from({ length: 11 }, (_, i) => i + 1).map((g) => (
                                    <option key={g} value={g}>
                                        Échelle {g}
                                    </option>
                                ))}
                                <option value={12}>Hors échelle (HE)</option>
                            </select>
                        </div>
                        <div className="pret-filter-tabs" role="tablist" aria-label="Langue d’aperçu">
                            <button
                                type="button"
                                className={`pret-filter-tab${lang === 'fr' ? ' active' : ''}`}
                                onClick={() => setLang('fr')}
                            >
                                Français (FR)
                            </button>
                            <button
                                type="button"
                                className={`pret-filter-tab${lang === 'ar' ? ' active' : ''}`}
                                onClick={() => setLang('ar')}
                            >
                                العربية (AR)
                            </button>
                        </div>
                    </div>
                </div>

                {/* Offer Card Header */}
                <div className="pret-preview-hero">
                    <div className="pret-spread" style={{ alignItems: 'flex-start' }}>
                        <div>
                            <div className="pret-actions" style={{ marginBottom: 6 }}>
                                {badge && <span className="pret-badge pink">{badge}</span>}
                                <span className={`pret-badge ${resolvedKind === 'DON' ? 'success' : 'navy'}`}>
                                    {nature === 'PRET_DON'
                                        ? resolvedKind === 'DON'
                                            ? isAr
                                                ? 'منحة (حسب سلمك)'
                                                : 'Don (attribué selon votre échelle)'
                                            : isAr
                                            ? 'سلف (حسب سلمك)'
                                            : 'Prêt (attribué selon votre échelle)'
                                        : resolvedKind === 'DON'
                                        ? isAr
                                            ? 'منحة بدون تسديد'
                                            : 'Don (sans remboursement)'
                                        : isAr
                                        ? 'سلف'
                                        : 'Prêt'}
                                </span>
                                {resolvedKind === 'PRET' && (
                                    <span className="pret-badge">
                                        {isAr ? 'نسبة الفائدة:' : 'Taux annuel :'} {formatPercent(config.annualRate || '0')}
                                    </span>
                                )}
                                {config.budget && (
                                    <span className="pret-badge">
                                        {isAr ? 'الميزانية:' : 'Enveloppe :'} {formatDh(config.budget)}
                                    </span>
                                )}
                            </div>
                            <h3 style={{ margin: '4px 0', color: 'var(--fos-navy)', fontSize: 19 }}>
                                {isAr ? titleAr || titleFr : titleFr}
                            </h3>
                            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
                                {isAr
                                    ? config.descriptionAr || config.description || '—'
                                    : config.description || 'Aucune description renseignée.'}
                            </p>
                        </div>
                    </div>

                    {/* Advantages */}
                    {config.advantages.length > 0 && (
                        <div className="pret-preview-adv-grid">
                            {config.advantages.map((adv, i) => (
                                <div key={i} className="pret-preview-adv-card">
                                    <PretIcon name="check" size={14} />
                                    <div>
                                        <strong>{isAr ? adv.titleAr || adv.titleFr : adv.titleFr}</strong>
                                        <small>{isAr ? adv.descAr || adv.descFr : adv.descFr}</small>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* INFO Custom Parameters */}
                    {infoParams.length > 0 && (
                        <div className="pret-actions" style={{ marginTop: 12, gap: 8 }}>
                            {infoParams.map((p, i) => (
                                <span key={i} className="pret-badge">
                                    {isAr ? p.labelAr || p.label : p.label} :{' '}
                                    <strong>
                                        {p.defaultValue || '—'}
                                        {p.unit ? ` ${p.unit}` : ''}
                                    </strong>
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                {/* Interactive Simulator */}
                <div className="pret-soft-block">
                    <div className="pret-spread" style={{ marginBottom: 12 }}>
                        <h4 className="pret-section-title">
                            {resolvedKind === 'DON'
                                ? isAr
                                    ? 'تفاصيل المنحة المستحقة'
                                    : 'Montant du Don (calculé automatiquement)'
                                : isAr
                                ? 'محاكاة القرض والأقساط'
                                : 'Simulateur Montant & Échéances'}
                        </h4>
                        <span className="pret-badge">
                            {isAr ? 'معطيات الحساب المتصل:' : 'Profil connecté (lecture seule) :'}{' '}
                            <strong>
                                {simPopulation === 'ACTIVE' ? (isAr ? 'نشط' : 'Actif') : isAr ? 'متقاعد' : 'Retraité'} ·{' '}
                                {gradeLabel}
                            </strong>
                        </span>
                    </div>

                    {ranges.length === 0 ? (
                        <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
                            Ajoutez au moins une formule de montant dans l’onglet 3 pour activer la simulation.
                        </p>
                    ) : (
                        <div className="pret-stack" style={{ gap: 14 }}>
                            {activeRange && (
                                <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                                    {isAr ? 'الصيغة المطبقة تلقائيا:' : 'Formule appliquée automatiquement selon votre profil :'}{' '}
                                    <strong style={{ color: 'var(--fos-navy)' }}>
                                        {(isAr ? activeRange.labelAr || activeRange.label : activeRange.label) ||
                                            (resolvedKind === 'DON' ? 'Don' : 'Prêt')}
                                    </strong>
                                </div>
                            )}

                            <div className="pret-formgrid">
                                {calcMode === 'FIXED' ? (
                                    <div className="pret-field">
                                        <label>{isAr ? 'المبلغ المحدد' : 'Montant forfaitaire (fixe)'}</label>
                                        <div style={{ padding: '10px 12px', borderRadius: 8, background: '#fff', border: '1px solid var(--line)', fontWeight: 700, color: 'var(--fos-pink)', fontSize: 16 }}>
                                            {formatDh(minAmount)}
                                        </div>
                                    </div>
                                ) : calcMode === 'PERCENTAGE' ? (
                                    <div className="pret-field">
                                        <label>
                                            {isAr
                                                ? `سعر التذكرة / المبلغ المصرح به (${pctRate}%)`
                                                : `Montant déclaré du justificatif (prise en charge ${formatPercent(pctRate)})`}
                                        </label>
                                        <input
                                            type="number"
                                            min={0}
                                            step={100}
                                            value={simDeclaredBase}
                                            onChange={(e) => setSimDeclaredBase(Math.max(0, Number(e.target.value) || 0))}
                                        />
                                        <span className="pret-format-hint">
                                            {isAr ? 'المبلغ المستحق:' : 'Montant pris en charge :'} {formatDh(effectiveAmount)}
                                        </span>
                                    </div>
                                ) : (
                                    <div className="pret-field">
                                        <div className="pret-spread">
                                            <label>{isAr ? 'المبلغ المطلوب' : 'Montant souhaité'}</label>
                                            <strong style={{ color: 'var(--fos-pink)', fontSize: 14 }}>
                                                {formatDh(effectiveAmount)}
                                            </strong>
                                        </div>
                                        <input
                                            type="range"
                                            min={minAmount}
                                            max={maxAmount}
                                            step={stepAmount}
                                            value={effectiveAmount}
                                            onChange={(e) => setSimAmount(Number(e.target.value))}
                                        />
                                        <div className="pret-spread" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                                            <span>{formatDh(minAmount)}</span>
                                            <span>
                                                {isAr ? 'العتبة:' : 'Palier :'} {formatDh(stepAmount)}
                                            </span>
                                            <span>{formatDh(maxAmount)}</span>
                                        </div>
                                    </div>
                                )}

                                {resolvedKind === 'PRET' && (
                                    <div className="pret-field">
                                        <div className="pret-spread">
                                            <label>{isAr ? 'عدد الأقساط' : 'Nombre d’échéances'}</label>
                                            <strong style={{ color: 'var(--fos-navy)', fontSize: 14 }}>
                                                {effectiveInst} {isAr ? 'قسط' : 'échéances'}
                                            </strong>
                                        </div>
                                        <input
                                            type="range"
                                            min={minInst}
                                            max={maxInst}
                                            step={1}
                                            value={effectiveInst}
                                            onChange={(e) => setSimInstalments(Number(e.target.value))}
                                        />
                                        <div className="pret-spread" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                                            <span>{minInst}</span>
                                            <span>
                                                {matchingRepayment?.mode || 'PRIME'} ·{' '}
                                                {matchingRepayment?.frequency === 'MONTHLY'
                                                    ? isAr
                                                        ? 'شهري'
                                                        : 'Mensuel'
                                                    : isAr
                                                    ? 'كل شهرين'
                                                    : 'Bimestriel'}
                                            </span>
                                            <span>{maxInst}</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="pret-preview-kpis">
                                {resolvedKind === 'PRET' ? (
                                    <div>
                                        <small>{isAr ? simulation.periodLabelAr : simulation.periodLabelFr}</small>
                                        <strong>{formatDh(Math.round(simulation.instalmentAmount))}</strong>
                                    </div>
                                ) : (
                                    <div>
                                        <small>{isAr ? 'طبيعة الخدمة' : 'Remboursement'}</small>
                                        <strong>{isAr ? 'منحة (بدون اقتطاع)' : 'Aucun (Don)'}</strong>
                                    </div>
                                )}
                                <div>
                                    <small>{isAr ? 'المصاريف والتأمين' : 'Frais & assurance estimés'}</small>
                                    <strong>{formatDh(Math.round(simulation.totalCharges))}</strong>
                                </div>
                                <div>
                                    <small>{isAr ? 'المبلغ الصافي للتحويل' : 'Montant net estimé'}</small>
                                    <strong style={{ color: 'var(--success)' }}>
                                        {formatDh(Math.round(simulation.netDisbursed))}
                                    </strong>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Front Steps Stepper Preview */}
                {activeSteps.length > 0 && (
                    <div className="pret-soft-block">
                        <h4 className="pret-section-title" style={{ marginBottom: 10 }}>
                            {isAr
                                ? `مراحل تقديم الطلب (${activeSteps.length})`
                                : `Parcours Adhérent configuré (${activeSteps.length} étapes)`}
                        </h4>
                        <div className="pret-preview-stepper">
                            {activeSteps.map((st, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    className={`pret-preview-step${safeStepIdx === idx ? ' active' : ''}`}
                                    onClick={() => setActiveStepIdx(idx)}
                                >
                                    <span className="pret-preview-step-num">{idx + 1}</span>
                                    <span>{isAr ? st.labelAr || st.label : st.label}</span>
                                </button>
                            ))}
                        </div>
                        {currentStep && (
                            <div
                                style={{
                                    marginTop: 12,
                                    padding: '12px 14px',
                                    borderRadius: 10,
                                    background: '#fff',
                                    border: '1px solid var(--line)',
                                }}
                            >
                                <strong>{isAr ? currentStep.labelAr || currentStep.label : currentStep.label}</strong>
                                {(currentStep.description || currentStep.descriptionAr) && (
                                    <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
                                        {isAr
                                            ? currentStep.descriptionAr || currentStep.description
                                            : currentStep.description}
                                    </p>
                                )}
                                {currentStep.stepType?.startsWith('CONSENT_') &&
                                    (currentStep.consentText || currentStep.consentTextAr) && (
                                        <label className="pret-check" style={{ marginTop: 10 }}>
                                            <input type="checkbox" readOnly checked />
                                            <span>
                                                {isAr
                                                    ? currentStep.consentTextAr || currentStep.consentText
                                                    : currentStep.consentText}
                                            </span>
                                        </label>
                                    )}
                            </div>
                        )}
                    </div>
                )}

                {/* Dynamic SAISIE Custom Fields Preview */}
                {saisieParams.length > 0 && (
                    <div className="pret-soft-block">
                        <h4 className="pret-section-title" style={{ marginBottom: 12 }}>
                            {isAr
                                ? `الحقول المطلوبة من المنخرط (${saisieParams.length})`
                                : `Champs personnalisés demandés à l’adhérent (${saisieParams.length})`}
                        </h4>
                        <div className="pret-formgrid">
                            {saisieParams.map((p, i) => (
                                <div key={i} className="pret-field">
                                    <label>
                                        {isAr ? p.labelAr || p.label : p.label}
                                        {p.unit ? ` (${p.unit})` : ''}
                                        {p.required ? ' *' : ''}
                                    </label>
                                    {p.valueType === 'SELECT' ? (
                                        <select defaultValue={p.defaultValue || ''}>
                                            <option value="">{isAr ? '— اختر —' : '— Sélectionner —'}</option>
                                            {(p.options || []).map((opt, idx) => (
                                                <option key={idx} value={opt}>
                                                    {opt}
                                                </option>
                                            ))}
                                        </select>
                                    ) : p.valueType === 'TEXTAREA' ? (
                                        <textarea defaultValue={p.defaultValue || ''} />
                                    ) : p.valueType === 'BOOLEAN' ? (
                                        <label className="pret-check">
                                            <input type="checkbox" defaultChecked={p.defaultValue === 'true'} />
                                            <span>{isAr ? 'نعم' : 'Oui'}</span>
                                        </label>
                                    ) : (
                                        <input
                                            type={
                                                p.valueType === 'DATE'
                                                    ? 'date'
                                                    : p.valueType === 'NUMBER' ||
                                                      p.valueType === 'CURRENCY' ||
                                                      p.valueType === 'PERCENT'
                                                    ? 'number'
                                                    : 'text'
                                            }
                                            defaultValue={p.defaultValue || ''}
                                        />
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Rules & Documents summary */}
                <div className="pret-formgrid">
                    <div className="pret-soft-block">
                        <h4 className="pret-section-title" style={{ marginBottom: 8 }}>
                            {isAr
                                ? `شروط الاستفادة (${activeRules.length})`
                                : `Conditions d’éligibilité (${activeRules.length})`}
                        </h4>
                        {activeRules.length === 0 ? (
                            <span className="pret-sub">—</span>
                        ) : (
                            <ul style={{ margin: 0, paddingInlineStart: 18, fontSize: 13, lineHeight: 1.7 }}>
                                {activeRules.map((r, i) => (
                                    <li key={i}>{isAr ? r.labelAr || r.label : r.label}</li>
                                ))}
                            </ul>
                        )}
                    </div>
                    <div className="pret-soft-block">
                        <h4 className="pret-section-title" style={{ marginBottom: 8 }}>
                            {isAr ? `الوثائق المطلوبة (${docs.length})` : `Pièces justificatives (${docs.length})`}
                        </h4>
                        {docs.length === 0 ? (
                            <span className="pret-sub">
                                {isAr ? 'لا توجد وثائق مطلوبة' : 'Aucune pièce requise.'}
                            </span>
                        ) : (
                            <ul style={{ margin: 0, paddingInlineStart: 18, fontSize: 13, lineHeight: 1.7 }}>
                                {docs.map((d, i) => (
                                    <li key={i}>
                                        {isAr ? d.labelAr || d.label : d.label}{' '}
                                        {d.mandatory && (
                                            <span className="pret-badge pink">
                                                {isAr ? 'إجباري' : 'Obligatoire'}
                                            </span>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </div>
        </PretModal>
    );
};
