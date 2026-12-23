import type React from 'react';
import type { PretParametricConfig } from '../../model/pret/pretTypes';

export function formatDateFr(val: string | null | undefined): string {
    if (!val) return '—';
    const trimmed = val.trim();
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) return trimmed;
    const iso = trimmed.slice(0, 10);
    const parts = iso.split('-');
    if (parts.length !== 3) return trimmed;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTimeFr(val: string | null | undefined): string {
    if (!val) return '—';
    const datePart = formatDateFr(val);
    const timePart = val.includes('T')
        ? val.split('T')[1]?.slice(0, 5)
        : val.includes(' ')
        ? val.split(' ')[1]?.slice(0, 5)
        : '';
    return timePart ? `${datePart} à ${timePart}` : datePart;
}

export type PretValidationTab =
    | 'info'
    | 'custom-params'
    | 'amounts'
    | 'charges'
    | 'rules'
    | 'documents'
    | 'front-steps'
    | 'workflow';

/**
 * Generates the next incremented code for a given prefix (e.g., PARAM_1, PARAM_2, PIECE_1...)
 * without colliding with any existing code in the current prestation/type.
 */
export function nextIncrementedCode(prefix: string, existingCodes: (string | null | undefined)[]): string {
    const upperPrefix = prefix.toUpperCase();
    const regex = new RegExp(`^${upperPrefix}_(\\d+)$`, 'i');
    const existingSet = new Set<string>();
    let maxNum = 0;

    for (const raw of existingCodes) {
        if (!raw) continue;
        const clean = raw.trim().toUpperCase();
        existingSet.add(clean);
        const m = regex.exec(clean);
        if (m) {
            const n = Number.parseInt(m[1], 10);
            if (!Number.isNaN(n) && n > maxNum) maxNum = n;
        }
    }

    let next = maxNum + 1;
    while (existingSet.has(`${upperPrefix}_${next}`)) {
        next++;
    }
    return `${upperPrefix}_${next}`;
}

/**
 * Keeps only Arabic letters/diacritics, spaces, digits, and neutral Arabic punctuation.
 * Rejects all Latin/French/other-script characters.
 */
const ALLOWED_ARABIC_CHAR =
    /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF0-9\u0660-\u0669\s،؛؟.,:()/%·-]/;

export function sanitizeArabicText(raw: string): { value: string; rejected: boolean } {
    let out = '';
    let rejected = false;
    for (const ch of raw) {
        if (ALLOWED_ARABIC_CHAR.test(ch)) {
            out += ch;
        } else {
            rejected = true;
        }
    }
    return { value: out, rejected };
}

/** Blocks negative signs, plus signs, and scientific notation on non-negative numeric inputs. */
export function preventNegativeKeyDown(
    e: React.KeyboardEvent<HTMLInputElement>,
    allowDecimal = true
): void {
    const blocked = allowDecimal ? ['-', '+', 'e', 'E'] : ['-', '+', 'e', 'E', '.', ','];
    if (blocked.includes(e.key)) {
        e.preventDefault();
    }
}

/** Ensures a numeric string cannot become negative (handles paste & spinner arrows). */
export function sanitizeNonNegativeString(raw: string, allowDecimal = true): string {
    if (!raw) return '';
    let cleaned = raw.replace(/[-+eE]/g, '');
    if (!allowDecimal) {
        cleaned = cleaned.replace(/[.,]/g, '');
    }
    const num = Number(cleaned.replace(',', '.'));
    if (!Number.isNaN(num) && num < 0) return '0';
    return cleaned;
}

/** Parses a non-negative integer, returning null when blank or clamping below min. */
export function parseNonNegativeInt(raw: string, min = 0): number | null {
    const cleaned = sanitizeNonNegativeString(raw, false);
    if (!cleaned) return null;
    const n = Number.parseInt(cleaned, 10);
    if (Number.isNaN(n)) return null;
    return n < min ? min : n;
}

/** Formats a numeric value in Moroccan Dirhams (e.g., "50 000 DH"). */
export function formatDh(val: string | number | null | undefined): string {
    if (val === null || val === undefined || val === '') return '';
    const num = typeof val === 'number' ? val : Number(String(val).replace(',', '.'));
    if (Number.isNaN(num)) return '';
    return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(num)} DH`;
}

/** Formats a percentage value (e.g., "2,75 %"). */
export function formatPercent(val: string | number | null | undefined): string {
    if (val === null || val === undefined || val === '') return '';
    const num = typeof val === 'number' ? val : Number(String(val).replace(',', '.'));
    if (Number.isNaN(num)) return '';
    return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(num)} %`;
}

export interface PretConfigValidationResult {
    byTab: Record<PretValidationTab, string[]>;
    totalErrors: number;
    firstErrorTab: PretValidationTab | null;
}

/** Real-time cross-field validation across all 8 sections of a Type or Prestation config. */
export function resolveEffectiveBudgetForRange(
    config: PretParametricConfig,
    r: { benefitKind?: string | null; allocatedBudget?: string | null }
): number | null {
    const nature = (config.nature || 'PRET').toUpperCase();
    const effKind =
        nature === 'DON' ? 'DON' : nature === 'PRET' ? 'PRET' : (r.benefitKind || 'PRET').toUpperCase();
    if (config.sharedQuota === false) {
        const dedicated = Number(r.allocatedBudget || 0);
        return !Number.isNaN(dedicated) && dedicated > 0 ? dedicated : null;
    }
    if ((config.quotaMode || 'BUDGET').toUpperCase() === 'PLACES') {
        return null;
    }
    if (nature === 'PRET_DON') {
        const partBudget = Number(effKind === 'DON' ? config.budgetDon || 0 : config.budgetPret || 0);
        if (!Number.isNaN(partBudget) && partBudget > 0) return partBudget;
    }
    const globalBudget = Number(config.budget || 0);
    return !Number.isNaN(globalBudget) && globalBudget > 0 ? globalBudget : null;
}

export function validateParametricConfig(
    config: PretParametricConfig,
    mode: 'type' | 'prestation'
): PretConfigValidationResult {
    const byTab: Record<PretValidationTab, string[]> = {
        info: [],
        'custom-params': [],
        amounts: [],
        charges: [],
        rules: [],
        documents: [],
        'front-steps': [],
        workflow: [],
    };

    // Tab 1: info
    if (mode === 'prestation' && !config.campaignTitle?.trim()) {
        byTab.info.push('Le titre de la campagne (FR) est obligatoire.');
    }
    if (config.startTime && !config.startDate) {
        byTab.info.push('Veuillez renseigner la date d’ouverture avant de définir une heure d’ouverture.');
    }
    if (config.endTime && !config.endDate) {
        byTab.info.push('Veuillez renseigner la date de clôture avant de définir une heure de clôture.');
    }
    if (config.startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(config.startTime)) {
        byTab.info.push('L’heure d’ouverture doit respecter le format 24h (HH:mm).');
    }
    if (config.endTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(config.endTime)) {
        byTab.info.push('L’heure de clôture doit respecter le format 24h (HH:mm).');
    }
    if (config.startDate && config.endDate) {
        if (config.endDate < config.startDate) {
            byTab.info.push('La date de clôture doit être postérieure ou égale à la date d’ouverture.');
        } else if (config.endDate === config.startDate) {
            const effStart = config.startTime || '00:00';
            const effEnd = config.endTime || '23:59';
            if (effEnd <= effStart) {
                byTab.info.push('L’heure de clôture doit être strictement postérieure à l’heure d’ouverture.');
            }
        }
    }

    // Tab 2: custom-params
    config.customParameters.forEach((p, i) => {
        const ref = p.label?.trim() || p.code || `#${i + 1}`;
        if (!p.label?.trim()) {
            byTab['custom-params'].push(`Paramètre #${i + 1} : le libellé (FR) est obligatoire.`);
        }
        if (p.valueType === 'SELECT' && (!p.options || p.options.length === 0)) {
            byTab['custom-params'].push(`Paramètre « ${ref} » : ajoutez au moins un choix pour la liste déroulante.`);
        }
    });

    // Tab 3: amounts & repayment
    const nature = (config.nature || 'PRET').toUpperCase();
    config.amountRanges.forEach((r, i) => {
        const ref = r.label?.trim() || `Formule #${i + 1}`;
        const calcMode = (r.calculationMode || 'RANGE').toUpperCase();
        const minA = Number(r.minAmount || 0);
        const maxA = Number(r.maxAmount || 0);
        const stepA = Number(r.stepAmount || 0);
        const pct = Number(r.percentageRate || 0);
        const effBudget = resolveEffectiveBudgetForRange(config, r);
        if (calcMode === 'PERCENTAGE') {
            if (pct <= 0 || pct > 100) {
                byTab.amounts.push(`${ref} : le pourcentage doit être compris entre 0 et 100 %.`);
            }
        } else if (calcMode === 'FIXED') {
            if (minA <= 0) {
                byTab.amounts.push(`${ref} : le montant fixe doit être supérieur à 0 DH.`);
            } else if (effBudget != null && minA > effBudget) {
                byTab.amounts.push(
                    `${ref} : le montant fixe (${formatDh(minA)}) ne peut pas dépasser le budget alloué (${formatDh(effBudget)}).`
                );
            }
        } else {
            const spread = maxA - minA;
            if (maxA < minA) {
                byTab.amounts.push(`${ref} : le montant maximal doit être supérieur ou égal au montant minimal.`);
            }
            if (stepA <= 0) {
                byTab.amounts.push(`${ref} : le palier doit être supérieur à 0 DH.`);
            } else if (spread > 0 && stepA > spread) {
                byTab.amounts.push(
                    `${ref} : le palier (${formatDh(stepA)}) ne peut pas dépasser l’écart entre montant max et montant min (${formatDh(spread)}).`
                );
            } else if (spread > 0 && Math.abs(spread % stepA) > 0.001 && Math.abs((spread % stepA) - stepA) > 0.001) {
                byTab.amounts.push(
                    `${ref} : le palier (${formatDh(stepA)}) doit diviser exactement l’écart entre min et max (${formatDh(spread)}).`
                );
            } else if (spread === 0 && maxA > 0 && stepA > maxA) {
                byTab.amounts.push(
                    `${ref} : le palier (${formatDh(stepA)}) ne peut pas dépasser le montant maximal (${formatDh(maxA)}).`
                );
            }
            if (effBudget != null && maxA > effBudget) {
                byTab.amounts.push(
                    `${ref} : le montant maximal (${formatDh(maxA)}) ne peut pas dépasser le budget alloué (${formatDh(effBudget)}).`
                );
            } else if (effBudget != null && minA > effBudget) {
                byTab.amounts.push(
                    `${ref} : le montant minimal (${formatDh(minA)}) ne peut pas dépasser le budget alloué (${formatDh(effBudget)}).`
                );
            }
        }
        if (r.minGrade != null && r.maxGrade != null && r.maxGrade < r.minGrade) {
            byTab.amounts.push(`${ref} : l’échelle maximale doit être supérieure ou égale à l’échelle minimale.`);
        }
    });
    if (nature !== 'DON') {
        config.repaymentOptions.forEach((o, i) => {
            if (o.minInstalments < 1 || o.maxInstalments < 1) {
                byTab.amounts.push(
                    `Option de remboursement #${i + 1} : les échéances minimales et maximales doivent être supérieures ou égales à 1.`
                );
            } else if (o.maxInstalments < o.minInstalments) {
                byTab.amounts.push(
                    `Option de remboursement #${i + 1} : les échéances max (${o.maxInstalments}) doivent être ≥ aux échéances min (${o.minInstalments}).`
                );
            } else {
                const freqU = (o.frequency || '').toUpperCase();
                const isMonthly =
                    freqU === 'MONTHLY'
                        ? true
                        : freqU === 'BIMONTHLY'
                        ? false
                        : (o.mode || '').toUpperCase() === 'SALAIRE' || (o.mode || '').toUpperCase() === 'PENSION';
                const pretRanges = (config.amountRanges || []).filter(
                    (r) =>
                        (r.benefitKind || 'PRET').toUpperCase() !== 'DON' &&
                        ((r.maxYears != null && r.maxYears > 0) || (r.maxMonths != null && r.maxMonths > 0))
                );
                let ceiling: number | null = null;
                if (o.rangeIndex != null && o.rangeIndex >= 0 && o.rangeIndex < config.amountRanges.length) {
                    const lr = config.amountRanges[o.rangeIndex];
                    if (lr && (lr.benefitKind || 'PRET').toUpperCase() !== 'DON') {
                        if (lr.maxYears != null && lr.maxYears > 0) {
                            ceiling = isMonthly ? lr.maxYears * 12 : lr.maxYears * 6;
                        } else if (lr.maxMonths != null && lr.maxMonths > 0) {
                            ceiling = isMonthly ? lr.maxMonths : Math.max(1, Math.floor(lr.maxMonths / 2));
                        }
                    }
                } else if (pretRanges.length > 0) {
                    const pop = (o.beneficiaryType || 'ALL').toUpperCase();
                    const exact = pretRanges.filter((r) => (r.beneficiaryType || 'ALL').toUpperCase() === pop);
                    const globals = pretRanges.filter((r) => (r.beneficiaryType || 'ALL').toUpperCase() === 'ALL');
                    const pool = exact.length > 0 ? exact : globals.length > 0 ? globals : pretRanges;
                    let best = 0;
                    for (const r of pool) {
                        const c =
                            r.maxYears != null && r.maxYears > 0
                                ? isMonthly
                                    ? r.maxYears * 12
                                    : r.maxYears * 6
                                : r.maxMonths != null && r.maxMonths > 0
                                ? isMonthly
                                    ? r.maxMonths
                                    : Math.max(1, Math.floor(r.maxMonths / 2))
                                : 0;
                        if (c > best) best = c;
                    }
                    if (best > 0) ceiling = best;
                }
                if (ceiling != null && o.maxInstalments > ceiling) {
                    byTab.amounts.push(
                        `Option de remboursement #${i + 1} : les échéances max (${o.maxInstalments}) dépassent le plafond de la durée maximale configurée (${ceiling} échéances).`
                    );
                }
            }
        });
    }

    // Tab 4: charges
    config.charges.forEach((c, i) => {
        const rate = Number(c.ratePercent || 0);
        const fixed = Number(c.fixedAmount || 0);
        if (rate <= 0 && fixed <= 0) {
            byTab.charges.push(
                `Charge « ${c.description || c.code || `#${i + 1}`} » : indiquez un taux (%) ou un montant fixe (DH) positif.`
            );
        }
    });

    // Tab 5: rules
    config.eligibilityRules.forEach((r, i) => {
        if (!r.label?.trim()) {
            byTab.rules.push(`Condition #${i + 1} : l’intitulé (FR) est obligatoire.`);
        }
    });

    // Tab 6: documents
    config.requiredDocuments.forEach((d, i) => {
        if (!d.label?.trim()) {
            byTab.documents.push(`Pièce #${i + 1} : l’intitulé (FR) est obligatoire.`);
        }
    });

    // Tab 7: front-steps
    config.frontSteps.forEach((s, i) => {
        if (!s.label?.trim()) {
            byTab['front-steps'].push(`Étape #${i + 1} : le titre affiché (FR) est obligatoire.`);
        }
    });
    if (nature !== 'DON') {
        const hasDeductionConsent = config.frontSteps.some(
            (s) => s.active !== false && (s.stepType || '').toUpperCase() === 'CONSENT_DEDUCTION'
        );
        if (!hasDeductionConsent) {
            byTab['front-steps'].push(
                'Pour un prêt, l’étape « Autorisation de prélèvement » (CONSENT_DEDUCTION) est obligatoire.'
            );
        }
    }

    // Tab 8: workflow
    if (config.workflowSteps.length > 0 && !config.workflowSteps.some((w) => w.initialState)) {
        byTab.workflow.push('Au moins un statut du workflow doit être marqué comme « Statut initial ».');
    }
    const existingWfCodes = new Set(
        config.workflowSteps.map((w) => (w.code || '').trim().toUpperCase()).filter(Boolean)
    );
    config.workflowSteps.forEach((w, i) => {
        if (!w.backofficeLabel?.trim() || !w.frontofficeLabel?.trim()) {
            byTab.workflow.push(`Statut #${i + 1} : les libellés Back-Office et Adhérent sont obligatoires.`);
        }
        (w.transitions || []).forEach((tr) => {
            const target = (tr.targetStateCode || '').trim().toUpperCase();
            if (!target || !existingWfCodes.has(target)) {
                byTab.workflow.push(
                    `Étape « ${w.backofficeLabel || w.code} » : la décision « ${tr.actionLabel || tr.actionCode} » pointe vers un statut inexistant (${target || 'vide'}).`
                );
            }
        });
    });

    const tabOrder: PretValidationTab[] = [
        'info',
        'custom-params',
        'amounts',
        'charges',
        'rules',
        'documents',
        'front-steps',
        'workflow',
    ];
    let totalErrors = 0;
    let firstErrorTab: PretValidationTab | null = null;
    for (const tab of tabOrder) {
        if (byTab[tab].length > 0) {
            totalErrors += byTab[tab].length;
            if (!firstErrorTab) firstErrorTab = tab;
        }
    }
    return { byTab, totalErrors, firstErrorTab };
}
