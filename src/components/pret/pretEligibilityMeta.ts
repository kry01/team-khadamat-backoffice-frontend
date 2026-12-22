import type { PretRuleItem } from '../../model/pret/pretTypes';

export type AdherentFieldValueType = 'NUMBER' | 'TEXT' | 'ENUM' | 'BOOLEAN';

export interface AdherentFieldOption {
    key: string;
    group: 'Profil Adhérent' | 'Situation familiale & financière';
    label: string;
    valueType: AdherentFieldValueType;
    placeholder?: string;
    enumOptions?: { value: string; label: string }[];
}

export interface FrenchOperatorOption {
    code: string;
    label: string;
    shortText: string;
}

export const RULE_OPERATORS_FR: FrenchOperatorOption[] = [
    { code: 'EQ', label: 'Est égal à (=)', shortText: 'est égal à (=)' },
    { code: 'NEQ', label: 'Est différent de (≠)', shortText: 'est différent de (≠)' },
    { code: 'GTE', label: 'Supérieur ou égal à (≥)', shortText: 'est supérieur ou égal à (≥)' },
    { code: 'LTE', label: 'Inférieur ou égal à (≤)', shortText: 'est inférieur ou égal à (≤)' },
    { code: 'GT', label: 'Strictement supérieur à (>)', shortText: 'est strictement supérieur à (>)' },
    { code: 'LT', label: 'Strictement inférieur à (<)', shortText: 'est strictement inférieur à (<)' },
    { code: 'IN', label: 'Fait partie de la liste', shortText: 'fait partie de la liste' },
    { code: 'NOT_IN', label: 'Ne fait pas partie de la liste', shortText: 'ne fait pas partie de la liste' },
    { code: 'CONTAINS', label: 'Contient', shortText: 'contient' },
    { code: 'NOT_EMPTY', label: 'Est renseigné (non vide)', shortText: 'est renseigné (non vide)' },
    { code: 'EMPTY', label: 'Est vide', shortText: 'est vide' },
];

export const ADHERENT_FIELD_CATALOG: AdherentFieldOption[] = [
    // Profil Adhérent
    {
        key: 'ADHERENT.DIRECTION',
        group: 'Profil Adhérent',
        label: 'Direction d’affectation',
        valueType: 'TEXT',
        placeholder: 'Ex. Douanes, DGI, TGR…',
    },
    {
        key: 'ADHERENT.POPULATION',
        group: 'Profil Adhérent',
        label: 'Statut administratif (Actif / Retraité)',
        valueType: 'ENUM',
        enumOptions: [
            { value: 'ACTIVE', label: 'Actif' },
            { value: 'RETIRED', label: 'Retraité' },
        ],
    },
    {
        key: 'ADHERENT.ECHELLE',
        group: 'Profil Adhérent',
        label: 'Échelle',
        valueType: 'NUMBER',
        placeholder: 'Ex. 8, 9, 10, 11…',
    },
    {
        key: 'ADHERENT.ECHELON',
        group: 'Profil Adhérent',
        label: 'Échelon',
        valueType: 'NUMBER',
        placeholder: 'Ex. 5',
    },
    {
        key: 'ADHERENT.AGE',
        group: 'Profil Adhérent',
        label: 'Âge de l’adhérent (ans)',
        valueType: 'NUMBER',
        placeholder: 'Ex. 60, 73',
    },
    {
        key: 'ADHERENT.ANCIENNETE_ANNEES',
        group: 'Profil Adhérent',
        label: 'Ancienneté d’adhésion (années)',
        valueType: 'NUMBER',
        placeholder: 'Ex. 2, 4',
    },
    {
        key: 'ADHERENT.GENRE',
        group: 'Profil Adhérent',
        label: 'Genre',
        valueType: 'ENUM',
        enumOptions: [
            { value: 'M', label: 'Masculin' },
            { value: 'F', label: 'Féminin' },
        ],
    },
    {
        key: 'ADHERENT.SITUATION_FAMILLE',
        group: 'Profil Adhérent',
        label: 'Situation familiale',
        valueType: 'ENUM',
        enumOptions: [
            { value: 'M', label: 'Marié(e)' },
            { value: 'C', label: 'Célibataire' },
            { value: 'D', label: 'Divorcé(e)' },
            { value: 'V', label: 'Veuf / Veuve' },
        ],
    },
    {
        key: 'ADHERENT.DROIT_ACCES',
        group: 'Profil Adhérent',
        label: 'Droit d’accès aux prestations',
        valueType: 'BOOLEAN',
        enumOptions: [
            { value: 'true', label: 'Oui (autorisé)' },
            { value: 'false', label: 'Non' },
        ],
    },
    {
        key: 'ADHERENT.SERVICE',
        group: 'Profil Adhérent',
        label: 'Service',
        valueType: 'TEXT',
        placeholder: 'Ex. Direction Centrale…',
    },
    {
        key: 'ADHERENT.FONCTION',
        group: 'Profil Adhérent',
        label: 'Fonction',
        valueType: 'TEXT',
        placeholder: 'Ex. Inspecteur, Administrateur…',
    },
    {
        key: 'ADHERENT.CODE_RESIDENCE',
        group: 'Profil Adhérent',
        label: 'Code résidence / Province',
        valueType: 'TEXT',
        placeholder: 'Ex. 01, 14…',
    },
    {
        key: 'ADHERENT.CATEGORIE_POSITION',
        group: 'Profil Adhérent',
        label: 'Catégorie de position',
        valueType: 'TEXT',
        placeholder: 'Ex. ACTIF, RETRAITE',
    },
    {
        key: 'ADHERENT.TYPE_RECRUTEMENT',
        group: 'Profil Adhérent',
        label: 'Type de recrutement',
        valueType: 'TEXT',
        placeholder: 'Ex. TITULAIRE',
    },
    {
        key: 'ADHERENT.RIB',
        group: 'Profil Adhérent',
        label: 'RIB bancaire',
        valueType: 'TEXT',
    },
    {
        key: 'ADHERENT.STATUT_RIB',
        group: 'Profil Adhérent',
        label: 'Statut du RIB',
        valueType: 'TEXT',
        placeholder: 'Ex. VALIDE',
    },
    {
        key: 'ADHERENT.EMAIL',
        group: 'Profil Adhérent',
        label: 'Adresse e-mail',
        valueType: 'TEXT',
    },
    {
        key: 'ADHERENT.GSM',
        group: 'Profil Adhérent',
        label: 'Téléphone (GSM)',
        valueType: 'TEXT',
    },
    {
        key: 'ADHERENT.ADRESSE',
        group: 'Profil Adhérent',
        label: 'Adresse postale',
        valueType: 'TEXT',
    },

    // Situation familiale & financière
    {
        key: 'SITUATION.NBR_ENFANTS',
        group: 'Situation familiale & financière',
        label: 'Nombre d’enfants',
        valueType: 'NUMBER',
        placeholder: 'Ex. 1',
    },
    {
        key: 'SITUATION.IMPAYES_COTISATION',
        group: 'Situation familiale & financière',
        label: 'Impayés cotisation (DH)',
        valueType: 'NUMBER',
        placeholder: 'Ex. 0',
    },
    {
        key: 'SITUATION.IMPAYES_PRETS_PRIME',
        group: 'Situation familiale & financière',
        label: 'Impayés prêts sur prime (DH)',
        valueType: 'NUMBER',
        placeholder: 'Ex. 0',
    },
    {
        key: 'SITUATION.IMPAYES_PRET_SALAIRE',
        group: 'Situation familiale & financière',
        label: 'Impayés prêt sur salaire (DH)',
        valueType: 'NUMBER',
        placeholder: 'Ex. 0',
    },
    {
        key: 'SITUATION.RELEVE',
        group: 'Situation familiale & financière',
        label: 'Relevé (DH)',
        valueType: 'NUMBER',
        placeholder: 'Ex. 0',
    },
    {
        key: 'SITUATION.RESTE_KARIA',
        group: 'Situation familiale & financière',
        label: 'Reste Karia (DH)',
        valueType: 'NUMBER',
        placeholder: 'Ex. 0',
    },
    {
        key: 'SITUATION.BENEF_PRESTATION_LOGEMENT',
        group: 'Situation familiale & financière',
        label: 'Bénéficiaire prestation logement',
        valueType: 'BOOLEAN',
        enumOptions: [
            { value: 'false', label: 'Non' },
            { value: 'true', label: 'Oui' },
        ],
    },
    {
        key: 'SITUATION.BENEF_PRET_LOGEMENT',
        group: 'Situation familiale & financière',
        label: 'Bénéficiaire prêt logement',
        valueType: 'BOOLEAN',
        enumOptions: [
            { value: 'false', label: 'Non' },
            { value: 'true', label: 'Oui' },
        ],
    },
    {
        key: 'SITUATION.BENEF_PROJET_LOGEMENT',
        group: 'Situation familiale & financière',
        label: 'Bénéficiaire projet logement',
        valueType: 'BOOLEAN',
        enumOptions: [
            { value: 'false', label: 'Non' },
            { value: 'true', label: 'Oui' },
        ],
    },
    {
        key: 'SITUATION.BENEF_RISTOURNE',
        group: 'Situation familiale & financière',
        label: 'Bénéficiaire ristourne',
        valueType: 'BOOLEAN',
        enumOptions: [
            { value: 'false', label: 'Non' },
            { value: 'true', label: 'Oui' },
        ],
    },
];

export interface BuiltInRuleMeta {
    adherentSourceLabel: string;
    defaultOperator: string;
    allowedOperators: string[];
}

export const BUILTIN_RULE_META: Record<string, BuiltInRuleMeta> = {
    MEMBER_STATUS_REGULAR: {
        adherentSourceLabel: 'Statut administratif & droit d’accès (Adhérent)',
        defaultOperator: 'EQ',
        allowedOperators: ['EQ', 'NEQ'],
    },
    FINANCIAL_SITUATION_REGULAR: {
        adherentSourceLabel: 'Impayés sélectionnés (Situation Adhérent)',
        defaultOperator: 'EQ',
        allowedOperators: ['EQ'],
    },
    SENIORITY_MIN_YEARS: {
        adherentSourceLabel: 'Ancienneté d’adhésion calculée (années)',
        defaultOperator: 'GTE',
        allowedOperators: ['GTE', 'GT', 'EQ', 'LTE', 'LT'],
    },
    VERIFIED_RIB_REQUIRED: {
        adherentSourceLabel: 'RIB bancaire de l’adhérent',
        defaultOperator: 'NOT_EMPTY',
        allowedOperators: ['NOT_EMPTY'],
    },
    NOTARY_RIB_REQUIRED: {
        adherentSourceLabel: 'RIB & coordonnées du notaire (saisie dossier)',
        defaultOperator: 'NOT_EMPTY',
        allowedOperators: ['NOT_EMPTY'],
    },
    CONTACT_COMPLETE: {
        adherentSourceLabel: 'E-mail, GSM et adresse (Adhérent)',
        defaultOperator: 'NOT_EMPTY',
        allowedOperators: ['NOT_EMPTY'],
    },
    NO_ACTIVE_REQUEST: {
        adherentSourceLabel: 'Demandes en cours pour cette prestation',
        defaultOperator: 'EQ',
        allowedOperators: ['EQ'],
    },
    QUOTITE_MIN_REMAINING: {
        adherentSourceLabel: 'Quotité cessible restante après échéance (DH)',
        defaultOperator: 'GT',
        allowedOperators: ['GT', 'GTE'],
    },
    MAX_CAREER_BENEFITS: {
        adherentSourceLabel: 'Nombre total de bénéfices sur la carrière',
        defaultOperator: 'LTE',
        allowedOperators: ['LTE', 'LT'],
    },
    COOLDOWN_YEARS: {
        adherentSourceLabel: 'Délai écoulé depuis la dernière prestation (années)',
        defaultOperator: 'GTE',
        allowedOperators: ['GTE', 'GT'],
    },
    MAX_AGE_AT_MATURITY: {
        adherentSourceLabel: 'Âge en fin de remboursement (Âge + Durée)',
        defaultOperator: 'LTE',
        allowedOperators: ['LTE', 'LT', 'GTE', 'GT'],
    },
    NON_CUMUL_PRESTATIONS: {
        adherentSourceLabel: 'Autres prestations / dossiers actifs',
        defaultOperator: 'NEQ',
        allowedOperators: ['NEQ'],
    },
    GENDER_REQUIRED: {
        adherentSourceLabel: 'Genre de l’adhérent',
        defaultOperator: 'EQ',
        allowedOperators: ['EQ', 'NEQ'],
    },
    MARITAL_STATUS_REQUIRED: {
        adherentSourceLabel: 'Situation familiale de l’adhérent',
        defaultOperator: 'EQ',
        allowedOperators: ['EQ', 'NEQ', 'IN', 'NOT_IN'],
    },
    ELIGIBLE_PROVINCE: {
        adherentSourceLabel: 'Province / Code résidence de l’adhérent',
        defaultOperator: 'IN',
        allowedOperators: ['IN', 'NOT_IN'],
    },
    FAMILY_DATA_REQUIRED: {
        adherentSourceLabel: 'Données famille (Conjoint / Enfants)',
        defaultOperator: 'NOT_EMPTY',
        allowedOperators: ['NOT_EMPTY'],
    },
    BENEFIT_FREQUENCY: {
        adherentSourceLabel: 'Fréquence des bénéfices de l’adhérent',
        defaultOperator: 'LTE',
        allowedOperators: ['LTE'],
    },
};

export function isDynamicFieldRule(ruleType: string): boolean {
    const code = (ruleType || '').toUpperCase();
    return code === 'CUSTOM_ADHERENT_FIELD' || !BUILTIN_RULE_META[code];
}

export function getAdherentFieldByKey(key?: string | null): AdherentFieldOption | undefined {
    if (!key) return undefined;
    return ADHERENT_FIELD_CATALOG.find((f) => f.key === key);
}

export function getOperatorsForFieldType(valueType: AdherentFieldValueType): FrenchOperatorOption[] {
    const allowed: Record<AdherentFieldValueType, string[]> = {
        NUMBER: ['EQ', 'NEQ', 'GTE', 'LTE', 'GT', 'LT'],
        TEXT: ['EQ', 'NEQ', 'IN', 'NOT_IN', 'CONTAINS', 'NOT_EMPTY', 'EMPTY'],
        ENUM: ['EQ', 'NEQ', 'IN', 'NOT_IN'],
        BOOLEAN: ['EQ', 'NEQ'],
    };
    const codes = allowed[valueType] || ['EQ', 'NEQ'];
    return RULE_OPERATORS_FR.filter((o) => codes.includes(o.code));
}

export function getOperatorsForRule(ruleType: string, adherentFieldKey?: string | null): FrenchOperatorOption[] {
    if (isDynamicFieldRule(ruleType)) {
        const f = getAdherentFieldByKey(adherentFieldKey);
        return getOperatorsForFieldType(f?.valueType || 'TEXT');
    }
    const meta = BUILTIN_RULE_META[(ruleType || '').toUpperCase()];
    if (!meta) return RULE_OPERATORS_FR;
    return RULE_OPERATORS_FR.filter((o) => meta.allowedOperators.includes(o.code));
}

export function getDefaultOperatorForRule(ruleType: string, adherentFieldKey?: string | null): string {
    if (isDynamicFieldRule(ruleType)) {
        const f = getAdherentFieldByKey(adherentFieldKey);
        return f?.valueType === 'NUMBER' ? 'GTE' : 'EQ';
    }
    return BUILTIN_RULE_META[(ruleType || '').toUpperCase()]?.defaultOperator || 'GTE';
}

export function isValuelessOperator(op?: string | null): boolean {
    const code = (op || '').toUpperCase();
    return code === 'NOT_EMPTY' || code === 'EMPTY' || code === 'EXISTS';
}

export function getOperatorShortFr(op?: string | null): string {
    const code = (op || 'EQ').toUpperCase();
    if (code === 'EXISTS') return 'est renseigné (non vide)';
    return RULE_OPERATORS_FR.find((o) => o.code === code)?.shortText || code;
}

export function formatRuleFormulaPreview(rule: PretRuleItem): string | null {
    const dynamic = isDynamicFieldRule(rule.ruleType);
    const left = dynamic
        ? getAdherentFieldByKey(rule.adherentField)?.label || 'Champ Adhérent non sélectionné'
        : BUILTIN_RULE_META[(rule.ruleType || '').toUpperCase()]?.adherentSourceLabel || rule.ruleType;

    const opText = getOperatorShortFr(rule.operator);
    if (isValuelessOperator(rule.operator)) {
        return `${left}  ${opText}`;
    }

    let right = rule.referenceValue || '…';
    if (dynamic) {
        const f = getAdherentFieldByKey(rule.adherentField);
        const enumMatch = f?.enumOptions?.find((e) => e.value === right);
        if (enumMatch) right = enumMatch.label;
    } else if (rule.ruleType === 'FINANCIAL_SITUATION_REGULAR') {
        right = right === 'ALL' ? 'Tous les impayés = 0' : `${right} = 0`;
    }

    return `${left}  ${opText}  « ${right} »`;
}
