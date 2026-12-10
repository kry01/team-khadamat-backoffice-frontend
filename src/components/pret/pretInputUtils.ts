import type React from 'react';
import type { PretParametricConfig } from '../../model/pret/pretTypes';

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
    if (config.startDate && config.endDate && config.endDate < config.startDate) {
        byTab.info.push('La date de clôture doit être postérieure ou égale à la date d’ouverture.');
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
        if (calcMode === 'PERCENTAGE') {
            if (pct <= 0 || pct > 100) {
                byTab.amounts.push(`${ref} : le pourcentage doit être compris entre 0 et 100 %.`);
            }
        } else if (calcMode === 'FIXED') {
            if (minA <= 0) {
                byTab.amounts.push(`${ref} : le montant fixe doit être supérieur à 0 DH.`);
            }
        } else {
            if (maxA < minA) {
                byTab.amounts.push(`${ref} : le montant maximal doit être supérieur ou égal au montant minimal.`);
            }
            if (stepA <= 0) {
                byTab.amounts.push(`${ref} : le palier doit être supérieur à 0 DH.`);
            }
        }
        if (r.minGrade != null && r.maxGrade != null && r.maxGrade < r.minGrade) {
            byTab.amounts.push(`${ref} : l’échelle maximale doit être supérieure ou égale à l’échelle minimale.`);
        }
    });
    if (nature !== 'DON') {
        config.repaymentOptions.forEach((o, i) => {
            if (o.maxInstalments < o.minInstalments) {
                byTab.amounts.push(
                    `Option de remboursement #${i + 1} : les échéances max (${o.maxInstalments}) doivent être ≥ aux échéances min (${o.minInstalments}).`
                );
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

    // Tab 8: workflow
    if (config.workflowSteps.length > 0 && !config.workflowSteps.some((w) => w.initialState)) {
        byTab.workflow.push('Au moins un statut du workflow doit être marqué comme « Statut initial ».');
    }
    config.workflowSteps.forEach((w, i) => {
        if (!w.backofficeLabel?.trim() || !w.frontofficeLabel?.trim()) {
            byTab.workflow.push(`Statut #${i + 1} : les libellés Back-Office et Adhérent sont obligatoires.`);
        }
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
