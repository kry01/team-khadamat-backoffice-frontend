export type PretProfil = 'ADMIN' | 'DPS' | 'DAF' | 'CONSULTATION';

// ===== SHARED 8-SECTION PARAMETRIC CONFIGURATION =====

export interface PretAdvantageItem {
    icon: string;
    titleFr: string;
    titleAr?: string | null;
    descFr: string;
    descAr?: string | null;
}

export type PretNature = 'PRET' | 'DON' | 'PRET_DON';
export type PretCalculationMode = 'RANGE' | 'FIXED' | 'PERCENTAGE';

export interface PretQuotaAugmentationEntry {
    previousValue: string;
    addedAmount: string;
    newTotal: string;
    createdAt?: string | null;
}

export interface PretRangeItem {
    id?: number | null;
    label: string;
    labelAr?: string | null;
    minGrade?: number | null;
    maxGrade?: number | null;
    minAmount: string;
    maxAmount: string;
    stepAmount: string;
    maxYears?: number | null;
    displayOrder?: number | null;
    maxMonths?: number | null;
    benefitKind?: 'PRET' | 'DON' | string;
    beneficiaryType?: 'ALL' | 'ACTIVE' | 'RETIRED' | string;
    calculationMode?: PretCalculationMode | string;
    percentageRate?: string | null;
    allocatedPlaces?: number | null;
    allocatedBudget?: string | null;
    previousAllocatedBudget?: string | null;
    allocatedBudgetAugmentation?: string | null;
    allocatedBudgetAugmentations?: PretQuotaAugmentationEntry[] | null;
    allocatedPlacesAugmentations?: PretQuotaAugmentationEntry[] | null;
}

export interface PretRepaymentItem {
    id?: number | null;
    beneficiaryType: string;
    mode: string;
    minInstalments: number;
    maxInstalments: number;
    frequency: string;
    minGrade?: number | null;
    maxGrade?: number | null;
    amountCap?: string | null;
    rangeId?: number | null;
    rangeIndex?: number | null;
}

export interface PretChargeItem {
    id?: number | null;
    code: string;
    chargeType: string;
    ratePercent?: string | null;
    fixedAmount?: string | null;
    minCapital?: string | null;
    maxCapital?: string | null;
    beneficiaryType: string;
    description?: string | null;
    descriptionAr?: string | null;
    toConfirm: boolean;
    conditionField?: string | null;
    conditionOperator?: string | null;
    conditionValue?: string | null;
    conditionValueMax?: string | null;
}

export interface PretCustomParamItem {
    id?: number | null;
    code: string;
    label: string;
    labelAr?: string | null;
    category: string;
    valueType: string;
    defaultValue?: string | null;
    unit?: string | null;
    options: string[];
    required: boolean;
    helpText?: string | null;
    helpTextAr?: string | null;
    stepCode?: string | null;
    visibleFront: boolean;
    displayOrder?: number | null;
    active: boolean;
}

export interface PretRuleItem {
    id?: number | null;
    code: string;
    ruleType: string;
    adherentField?: string | null;
    label: string;
    labelAr?: string | null;
    targetPopulation: string;
    operator: string;
    referenceValue?: string | null;
    effect: string;
    failureMessage?: string | null;
    failureMessageAr?: string | null;
    displayOrder?: number | null;
    active: boolean;
}

export interface PretDocumentItem {
    id?: number | null;
    code: string;
    label: string;
    labelAr?: string | null;
    description?: string | null;
    descriptionAr?: string | null;
    mandatory: boolean;
    documentPhase: string;
    extensions?: string | null;
    maxSizeBytes?: number | null;
    condition: string;
    displayOrder?: number | null;
}

export interface PretWizardStepItem {
    id?: number | null;
    code: string;
    stepType: string;
    label: string;
    labelAr?: string | null;
    description?: string | null;
    descriptionAr?: string | null;
    consentText?: string | null;
    consentTextAr?: string | null;
    mandatory: boolean;
    stepOrder?: number | null;
    condition: string;
    active: boolean;
}

export interface PretTransitionItem {
    actionCode: string;
    actionLabel: string;
    targetStateCode: string;
    requiredPermission: string;
    requiresReason: boolean;
    requiresComment: boolean;
}

export interface PretWorkflowStepItem {
    id?: number | null;
    code: string;
    backofficeLabel: string;
    frontofficeLabel: string;
    frontofficeLabelAr?: string | null;
    frontDescription?: string | null;
    frontDescriptionAr?: string | null;
    stepOrder?: number | null;
    responsibleRole: string;
    expectedMemberAction: string;
    slaDays?: number | null;
    condition: string;
    badgeKind: string;
    initialState: boolean;
    finalState: boolean;
    transitions: PretTransitionItem[];
}

export interface PretParametricConfig {
    campaignTitle: string;
    campaignTitleAr?: string | null;
    startDate?: string | null;
    startTime?: string | null;
    endDate?: string | null;
    endTime?: string | null;
    description?: string | null;
    descriptionAr?: string | null;
    annualRate: string;
    budget?: string | null;
    allowWithdrawal: boolean;
    withdrawalStatuses: string[];
    advantages: PretAdvantageItem[];
    amountRanges: PretRangeItem[];
    repaymentOptions: PretRepaymentItem[];
    charges: PretChargeItem[];
    customParameters: PretCustomParamItem[];
    eligibilityRules: PretRuleItem[];
    requiredDocuments: PretDocumentItem[];
    frontSteps: PretWizardStepItem[];
    workflowSteps: PretWorkflowStepItem[];
    nature?: PretNature | string;
    maxPlaces?: number | null;
    budgetPret?: string | null;
    budgetDon?: string | null;
    placesPret?: number | null;
    placesDon?: number | null;
    processingMode?: 'MANUAL' | 'AUTOMATIC' | string;
    sharedQuota?: boolean;
    quotaMode?: 'BUDGET' | 'PLACES' | string;
    previousBudget?: string | null;
    budgetAugmentation?: string | null;
    budgetAugmentations?: PretQuotaAugmentationEntry[] | null;
    placesAugmentations?: PretQuotaAugmentationEntry[] | null;
    primeFirstDueShift?: number | null;
    notaryRibPhase?: 'NONE' | 'CREATION' | 'COMPLEMENT' | string;
}

// ===== TYPES DE PRESTATION (MODÈLES / TEMPLATES INDÉPENDANTS) =====

export interface PretTypePrestation {
    id: number;
    code: string;
    label: string;
    labelAr?: string | null;
    description?: string | null;
    icon: string;
    frontStepsCount: number;
    workflowStepsCount: number;
    customParamsCount: number;
    rulesCount: number;
    templateConfig: PretParametricConfig;
}

export interface SavePretTypePayload {
    code: string;
    label: string;
    labelAr?: string;
    description?: string;
    icon: string;
    templateConfig?: PretParametricConfig | null;
}

// ===== PRESTATIONS & VERSIONS (ISOLÉES DES MODÈLES) =====

export interface PretVersionSummary {
    id: number;
    versionNumber: string;
    campaignTitle: string;
    campaignTitleAr?: string | null;
    status: string;
    startDate?: string | null;
    startTime?: string | null;
    endDate?: string | null;
    endTime?: string | null;
    annualRate: string;
    budget?: string | null;
    frontStepsCount: number;
    workflowStepsCount: number;
    customParamsCount: number;
    rulesCount: number;
    nature?: PretNature | string;
}

export interface PretPrestationItem {
    id: number;
    version: number;
    templateLabel: string;
    code: string;
    label: string;
    labelAr?: string | null;
    tagline?: string | null;
    taglineAr?: string | null;
    description?: string | null;
    descriptionAr?: string | null;
    icon: string;
    color: string;
    badge?: string | null;
    badgeAr?: string | null;
    displayOrder: number;
    active: boolean;
    structureCode?: string | null;
    structureLabel?: string | null;
    dossierPrefix?: string | null;
    dossierStartNumber?: number | null;
    dossierLastSequence?: number | null;
    createdAtUtc?: string | null;
    versions: PretVersionSummary[];
    demandesCount?: number;
    deletable?: boolean;
}

export interface SavePretPrestationPayload {
    templateTypeId?: number | null;
    code: string;
    label: string;
    labelAr?: string;
    tagline?: string;
    taglineAr?: string;
    description?: string;
    descriptionAr?: string;
    icon: string;
    color: string;
    badge?: string;
    badgeAr?: string;
    displayOrder: number;
    active: boolean;
    structureCode?: string | null;
    dossierPrefix?: string | null;
    dossierStartNumber?: number | null;
}

export interface CreatePretVersionPayload {
    versionNumber: string;
    campaignTitle: string;
    campaignTitleAr?: string;
    cloneFromVersionId?: number | null;
    templateTypeId?: number | null;
}

export interface PretVersionDetail {
    prestationId: number;
    versionId: number;
    versionLock: number;
    prestationActive: boolean;
    templateLabel: string;
    code: string;
    label: string;
    labelAr?: string | null;
    versionNumber: string;
    status: string;
    config: PretParametricConfig;
    siblingVersions: PretVersionSummary[];
}

export interface SavePretVersionFullPayload {
    versionLock: number;
    config: PretParametricConfig;
}

// ===== ROLES & PERMISSIONS =====

export interface PretPermissionItem {
    id: number;
    code: string;
    label: string;
    groupName: string;
    displayOrder: number;
}

export interface PretRoleItem {
    id: number;
    code: string;
    name: string;
    description?: string | null;
    systemRole: boolean;
    permissionsLocked: boolean;
    active: boolean;
    assignedUsersCount: number;
    permissions: string[];
    parentRoleId?: number | null;
    parentRoleName?: string | null;
    structureCode?: string | null;
    structureLabel?: string | null;
}

export interface CreatePretRolePayload {
    code: string;
    name: string;
    description?: string;
    permissions: string[];
    parentRoleId?: number | null;
    structureCode?: string | null;
}

export interface UpdatePretRolePayload {
    name: string;
    description?: string;
    structureCode?: string | null;
}

export interface PretMyAccess {
    userId: number;
    username: string;
    displayName: string;
    profil: PretProfil;
    roleCodes: string[];
    roleNames: string[];
    permissions: string[];
    structureCode?: string | null;
    structureLabel?: string | null;
    niveauIntervention?: number | null;
    canBatchSendToDaf?: boolean;
    allowedStructureCodes?: string[];
    allowedStructureLabels?: string[];
    globalStructureScope?: boolean;
}

// ===== UTILISATEURS =====

export interface PretUserItem {
    id: number;
    matricule: string;
    nom: string;
    prenom: string;
    displayName: string;
    username: string;
    email?: string | null;
    profil: PretProfil;
    profilLibelle: string;
    structureCode?: string | null;
    structureLabel?: string | null;
    niveauIntervention?: number | null;
    actif: boolean;
    dateCreation?: string | null;
    derniereConnexion?: string | null;
    roleIds: number[];
    roleNames: string[];
}

export interface CreatePretUserPayload {
    matricule: string;
    nom: string;
    prenom: string;
    username: string;
    password: string;
    email?: string;
    profil: PretProfil;
    structureCode?: string | null;
    niveauIntervention?: number | null;
    roleIds: number[];
}

export interface UpdatePretUserPayload {
    nom: string;
    prenom: string;
    email?: string;
    profil: PretProfil;
    structureCode?: string | null;
    niveauIntervention?: number | null;
    roleIds: number[];
}

// ===== ADHERENTS =====

export interface PretPositionAdherent {
    pos: number;
    type?: string | null;
    position?: string | null;
    droit?: boolean;
    droitAdhesion?: boolean;
    positionsap?: string | null;
    prcteprime?: boolean | null;
    typeDetail?: string | null;
}

export interface PretSituationAdherent {
    id?: number;
    matricule?: number | null;
    nbrEnfants?: number | null;
    impayesCotisation?: number | null;
    impayesPretsSurPrime?: number | null;
    impayesPretSurSalaire?: number | null;
    releve?: number | null;
    resteKaria?: number | null;
    beneficiairePrestationLogement?: boolean | null;
    beneficiairePretLogement?: boolean | null;
    beneficiaireProjetLogement?: boolean | null;
    beneficiaireRistourne?: boolean | null;
    quotiteCessible?: number | null;
}

export interface PretAdherentItem {
    id?: number;
    matricule?: number | null;
    numadh?: number | null;
    nom_prenom_adherent?: string | null;
    nom_adherent?: string | null;
    prenom_adherent?: string | null;
    nom_ar?: string | null;
    prenom_ar?: string | null;
    cin?: string | null;
    gsm?: string | null;
    email?: string | null;
    rib?: string | null;
    statut_rib?: string | null;
    rib_date_validation?: string | null;
    adresse?: string | null;
    service?: string | null;
    direction?: string | null;
    fonction?: string | null;
    code_grade?: string | null;
    echelle?: string | number | null;
    echelon?: string | number | null;
    imputation?: string | null;
    situation_famille?: string | null;
    genre?: string | null;
    date_naissance?: string | null;
    date_adhesion?: string | null;
    date_finadhesion?: string | null;
    date_entree?: string | null;
    date_recrutement?: string | null;
    date_integration?: string | null;
    type_recrutement?: string | null;
    date_retraite?: string | null;
    date_deces?: string | null;
    pension?: string | null;
    aDroitAaccesAprestation?: boolean | null;
    position?: PretPositionAdherent | null;
    categorie_position?: string | null;
    code_position_stat?: string | null;
    date_position_admin?: string | null;
    date_position_stat?: string | null;
    code_residence?: string | null;
    code_lt?: string | null;
    carte?: string | null;
    ordre?: string | null;
}

// ===== PARAMÈTRES / RÉFÉRENTIELS DES LISTES DÉROULANTES =====

export interface PretReferentielItem {
    id: number;
    listCode: string;
    parentCode?: string | null;
    code: string;
    label: string;
    labelAr?: string | null;
    displayOrder: number;
    active: boolean;
}

export interface PretRuleTypeReferentiel {
    id: number;
    code: string;
    label: string;
    labelAr?: string | null;
    displayOrder: number;
    active: boolean;
    linkedValues: PretReferentielItem[];
}

export interface PretReferentielCatalog {
    eligibilityRuleTypes: PretRuleTypeReferentiel[];
    echelles: PretReferentielItem[];
    chargeTypes: PretReferentielItem[];
    frontStepTypes: PretReferentielItem[];
    workflowRoles: PretReferentielItem[];
    rejectionReasons: PretReferentielItem[];
    structuresMetier: PretReferentielItem[];
}

export interface SavePretReferentielPayload {
    listCode:
        | 'ELIGIBILITY_RULE_TYPE'
        | 'ELIGIBILITY_RULE_VALUE'
        | 'ECHELLE'
        | 'CHARGE_TYPE'
        | 'FRONT_STEP_TYPE'
        | 'WORKFLOW_ROLE'
        | 'REJECTION_REASON'
        | 'STRUCTURE_METIER';
    parentCode?: string | null;
    code?: string;
    label: string;
    labelAr?: string;
    displayOrder?: number;
    active?: boolean;
    prestationIds?: number[];
}

export interface UpdatePretReferentielPayload {
    label: string;
    labelAr?: string;
    displayOrder?: number;
    active?: boolean;
    prestationIds?: number[];
}

// ===== DEMANDES DE PRÊT & DON (TRAITEMENT BACK-OFFICE) =====

export interface BoBatchActionOption {
    actionCode: string;
    actionLabel: string;
    targetStateCode: string;
    targetBackofficeLabel: string;
    requiresReason: boolean;
    requiresComment: boolean;
}

export interface BoPrestationFilterOption {
    id: number;
    code: string;
    label: string;
    structureCode?: string | null;
    structureLabel?: string | null;
    active: boolean;
    demandesCount: number;
    availableYears: number[];
}

export interface BoDemandeFilterMetadata {
    prestations: BoPrestationFilterOption[];
    years: number[];
}

export interface BoDemandeListItem {
    id: number;
    dossierNumber: string;
    versionId: number;
    prestationId?: number | null;
    prestationCode?: string | null;
    prestationLabel: string;
    structureCode?: string | null;
    structureLabel?: string | null;
    campaignTitle?: string | null;
    nature: string;
    memberId: number;
    memberMatricule?: number | null;
    memberName: string;
    memberGrade?: string | null;
    requestedAmount?: number | null;
    instalments?: number | null;
    instalmentAmount?: number | null;
    netDisbursed?: number | null;
    statusCode: string;
    backofficeLabel: string;
    frontofficeLabel: string;
    responsibleRole: string;
    badgeKind: string;
    finalState: boolean;
    canSendToDaf?: boolean;
    availableActions?: BoBatchActionOption[];
    submittedDate?: string | null;
    updatedAtUtc?: string | null;
}

export interface BatchSendToDafResponse {
    succeededCount: number;
    errors: string[];
}

export interface BatchTransitionPayload {
    demandeIds: number[];
    actionCode: string;
    reasonCode?: string;
    comment?: string;
}

export interface BatchTransitionResponse {
    succeededCount: number;
    errors: string[];
}

export interface BoAvailableTransition {
    actionCode: string;
    actionLabel: string;
    targetStateCode: string;
    targetBackofficeLabel: string;
    requiredPermission?: string | null;
    requiresReason: boolean;
    requiresComment: boolean;
    allowedForCurrentUser: boolean;
}

export interface BoWorkflowStage {
    code: string;
    backofficeLabel: string;
    responsibleRole: string;
    stepOrder: number;
    condition: string;
    badgeKind: string;
    initialState: boolean;
    finalState: boolean;
    progressState: 'DONE' | 'CURRENT' | 'UPCOMING' | string;
}

export interface BoDemandeDocument {
    demandeDocumentId: number;
    requiredDocumentId: number;
    nature: string;
    mandatory: boolean;
    latestFileId?: number | null;
    latestFileName?: string | null;
    latestVersionNumber?: number | null;
    latestStatus?: string | null;
    uploadedAtUtc?: string | null;
}

export interface BoDemandeHistory {
    id: number;
    previousStatus?: string | null;
    newStatus: string;
    backofficeLabel: string;
    actorName?: string | null;
    actorRole?: string | null;
    comment?: string | null;
    actionAtUtc: string;
}

export interface BoDemandeRuleEval {
    id: number;
    ruleId: number;
    ruleLabel: string;
    result: string;
    examinedValue?: string | null;
    comment?: string | null;
}

export interface BoDemandeConsent {
    id: number;
    consentType: string;
    accepted: boolean;
    consentText: string;
    acceptedAtUtc: string;
}

export interface BoScheduleLine {
    number: number;
    dueDate: string;
    amount: number;
    principal: number;
    charges: number;
    status: string;
    remainingBalance?: number;
}

export interface BoContract {
    id: number;
    contractNumber: string;
    grantedAmount: number;
    instalments: number;
    rate: number;
    fees: number;
    insurance: number;
    contribution: number;
    effectiveDate: string;
    status: string;
    schedule: BoScheduleLine[];
}

export interface BoDemandeDetail {
    summary: BoDemandeListItem;
    memberEmail?: string | null;
    memberGsm?: string | null;
    memberCin?: string | null;
    memberDirection?: string | null;
    memberPopulation: string;
    ribSnapshot?: string | null;
    gradeSnapshot?: number | null;
    repaymentMode?: string | null;
    purpose?: string | null;
    notarySurname?: string | null;
    notaryGivenName?: string | null;
    notaryEmail?: string | null;
    notaryPhone?: string | null;
    notaryAddress?: string | null;
    notaryRib?: string | null;
    processingFee?: number | null;
    insuranceAmount?: number | null;
    startDate?: string | null;
    startTime?: string | null;
    endDate?: string | null;
    endTime?: string | null;
    lastMessage?: string | null;
    customParameters: Record<string, string>;
    documents: BoDemandeDocument[];
    consents: BoDemandeConsent[];
    ruleEvaluations: BoDemandeRuleEval[];
    history: BoDemandeHistory[];
    availableTransitions: BoAvailableTransition[];
    workflowStages: BoWorkflowStage[];
    contract?: BoContract | null;
    previewSchedule?: BoScheduleLine[];
    notaryRibPhase?: 'NONE' | 'CREATION' | 'COMPLEMENT' | string;
    canEditNotaryRib?: boolean;
}

export interface ExecuteTransitionPayload {
    actionCode: string;
    reasonCode?: string;
    comment?: string;
}

export interface UpdateNotaryPayload {
    notarySurname?: string;
    notaryGivenName?: string;
    notaryEmail?: string;
    notaryPhone?: string;
    notaryAddress?: string;
    notaryRib: string;
}
