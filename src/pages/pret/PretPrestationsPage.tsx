import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { extractPretError, pretPrestationApi, pretReferentielApi, pretTypeApi } from '../../api/pret/pretApi';
import { PretArabicInput, PretArabicTextArea } from '../../components/pret/PretArabicInput';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretModal } from '../../components/pret/PretModal';
import { usePretToast } from '../../components/pret/PretToast';
import { parseNonNegativeInt, preventNegativeKeyDown } from '../../components/pret/pretInputUtils';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type {
    PretParametricConfig,
    PretPrestationItem,
    PretReferentielItem,
    PretTypePrestation,
    SavePretPrestationPayload,
} from '../../model/pret/pretTypes';

interface PretPrestationExportBundle {
    format: 'FOS_PRET_PRESTATION_V1';
    exportedAt: string;
    prestation: {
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
        dossierPrefix?: string | null;
        dossierStartNumber?: number | null;
    };
    config: PretParametricConfig | null;
}

function formatDossierPreview(prefix?: string | null, seq?: number | null): string {
    const cleanPrefix = (prefix || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'PR';
    const num = seq != null && seq >= 1 ? seq : 1;
    return `${cleanPrefix}${String(num).padStart(5, '0')}`;
}

function stripIdsForImport(cfg: PretParametricConfig): PretParametricConfig {
    return {
        ...cfg,
        amountRanges: (cfg.amountRanges || []).map(({ id: _id, ...rest }) => rest),
        repaymentOptions: (cfg.repaymentOptions || []).map(({ id: _id, rangeId: _rid, ...rest }) => rest),
        charges: (cfg.charges || []).map(({ id: _id, ...rest }) => rest),
        customParameters: (cfg.customParameters || []).map(({ id: _id, ...rest }) => rest),
        eligibilityRules: (cfg.eligibilityRules || []).map(({ id: _id, ...rest }) => rest),
        requiredDocuments: (cfg.requiredDocuments || []).map(({ id: _id, ...rest }) => rest),
        frontSteps: (cfg.frontSteps || []).map(({ id: _id, ...rest }) => rest),
        workflowSteps: (cfg.workflowSteps || []).map(({ id: _id, ...rest }) => rest),
    };
}

function suggestUniqueCode(baseCode: string, existingCodes: string[]): string {
    const clean = (baseCode || 'PRESTATION').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 42);
    const set = new Set(existingCodes.map((c) => c.trim().toUpperCase()));
    if (!set.has(clean)) return clean;
    const imp = `${clean}_IMPORT`.slice(0, 50);
    if (!set.has(imp)) return imp;
    let idx = 2;
    while (set.has(`${clean}_${idx}`.slice(0, 50))) idx++;
    return `${clean}_${idx}`.slice(0, 50);
}

function validateExportBundle(raw: unknown): PretPrestationExportBundle {
    const obj = raw as Partial<PretPrestationExportBundle> | null;
    if (!obj || typeof obj !== 'object' || !obj.prestation || typeof obj.prestation !== 'object') {
        throw new Error('Format de fichier non reconnu. Veuillez importer un fichier généré via le bouton Exporter.');
    }
    const p = obj.prestation;
    if (!p.label || typeof p.label !== 'string') {
        throw new Error('Le fichier importé ne contient pas d’intitulé de prestation valide.');
    }
    return {
        format: 'FOS_PRET_PRESTATION_V1',
        exportedAt: obj.exportedAt || new Date().toISOString(),
        prestation: {
            code: String(p.code || 'PRESTATION').trim().toUpperCase(),
            label: String(p.label).trim(),
            labelAr: p.labelAr ?? '',
            tagline: p.tagline ?? '',
            taglineAr: p.taglineAr ?? '',
            description: p.description ?? '',
            descriptionAr: p.descriptionAr ?? '',
            icon: p.icon || 'wallet',
            color: p.color || 'pink',
            badge: p.badge ?? '',
            badgeAr: p.badgeAr ?? '',
            displayOrder: Number(p.displayOrder) > 0 ? Number(p.displayOrder) : 1,
            active: p.active !== false,
            structureCode: p.structureCode ?? '',
            dossierPrefix: p.dossierPrefix ?? '',
            dossierStartNumber: Number(p.dossierStartNumber) >= 1 ? Number(p.dossierStartNumber) : 1,
        },
        config: obj.config && typeof obj.config === 'object' ? (obj.config as PretParametricConfig) : null,
    };
}

const EMPTY_FORM: SavePretPrestationPayload = {
    templateTypeId: null,
    code: '',
    label: '',
    labelAr: '',
    tagline: '',
    taglineAr: '',
    description: '',
    descriptionAr: '',
    icon: 'wallet',
    color: 'pink',
    badge: 'Taux 0 % · 2026',
    badgeAr: 'نسبة 0% · 2026',
    displayOrder: 1,
    active: true,
    structureCode: '',
    dossierPrefix: '',
    dossierStartNumber: 1,
};

const PretPrestationsPage: React.FC = () => {
    const { access, hasPermission } = usePretAccess();
    const toast = usePretToast();
    const navigate = useNavigate();
    const canWrite = hasPermission('configuration:write');
    const isGlobalScope =
        !access ||
        access.globalStructureScope === true ||
        (access.globalStructureScope === undefined &&
            (access.profil === 'ADMIN' || (access.profil === 'DAF' && !access.structureCode)));

    const [types, setTypes] = useState<PretTypePrestation[]>([]);
    const [prestations, setPrestations] = useState<PretPrestationItem[]>([]);
    const [structures, setStructures] = useState<PretReferentielItem[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [structureFilter, setStructureFilter] = useState('all');
    const [templateFilter, setTemplateFilter] = useState('all');
    const [versionStatusFilter, setVersionStatusFilter] = useState('all');
    const [visibilityFilter, setVisibilityFilter] = useState('all');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<PretPrestationItem | null>(null);
    const [form, setForm] = useState<SavePretPrestationPayload>(EMPTY_FORM);

    // + Version modal
    const [versionModalTarget, setVersionModalTarget] = useState<PretPrestationItem | null>(null);
    const [verNumber, setVerNumber] = useState('');
    const [verTitle, setVerTitle] = useState('');
    const [verTitleAr, setVerTitleAr] = useState('');
    const [verCloneId, setVerCloneId] = useState<string>('');

    const [toggleTarget, setToggleTarget] = useState<PretPrestationItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<PretPrestationItem | null>(null);

    // Actions dropdown menu (fixed viewport positioning so table scroll never clips it)
    const [actionMenu, setActionMenu] = useState<{
        prestation: PretPrestationItem;
        top: number;
        right: number;
    } | null>(null);

    // Export modal (JSON or Excel)
    const [exportTarget, setExportTarget] = useState<PretPrestationItem | null>(null);
    const [exportFormat, setExportFormat] = useState<'JSON' | 'EXCEL'>('JSON');
    const [exporting, setExporting] = useState(false);

    // Import modal (JSON or Excel)
    const [importOpen, setImportOpen] = useState(false);
    const [importFileName, setImportFileName] = useState('');
    const [importBundle, setImportBundle] = useState<PretPrestationExportBundle | null>(null);
    const [importCode, setImportCode] = useState('');
    const [importLabel, setImportLabel] = useState('');
    const [importStructureCode, setImportStructureCode] = useState('');
    const [importError, setImportError] = useState<string | null>(null);
    const [importing, setImporting] = useState(false);

    useEffect(() => {
        if (!actionMenu) return;
        const close = () => setActionMenu(null);
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') close();
        };
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', onKey);
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('keydown', onKey);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
        };
    }, [actionMenu]);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [typeList, prodList, structList] = await Promise.all([
                pretTypeApi.list(),
                pretPrestationApi.list(),
                pretReferentielApi.listStructures().catch(() => [] as PretReferentielItem[]),
            ]);
            setTypes(typeList);
            setPrestations(prodList);
            setStructures(structList);
        } catch (err) {
            toast.error('Erreur de chargement', extractPretError(err));
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        load();
    }, [load]);

    const openCreate = () => {
        const firstType = types[0] || null;
        setEditing(null);
        setForm({
            ...EMPTY_FORM,
            templateTypeId: firstType ? firstType.id : null,
            icon: firstType?.icon || 'wallet',
            description: firstType?.description || '',
            displayOrder: prestations.length + 1,
            structureCode: !isGlobalScope && access?.structureCode ? access.structureCode : '',
            dossierPrefix: '',
            dossierStartNumber: 1,
        });
        setModalOpen(true);
    };

    const openEdit = (item: PretPrestationItem) => {
        setEditing(item);
        setForm({
            templateTypeId: null,
            code: item.code,
            label: item.label,
            labelAr: item.labelAr || '',
            tagline: item.tagline || '',
            taglineAr: item.taglineAr || '',
            description: item.description || '',
            descriptionAr: item.descriptionAr || '',
            icon: item.icon || 'wallet',
            color: item.color || 'pink',
            badge: item.badge || '',
            badgeAr: item.badgeAr || '',
            displayOrder: item.displayOrder ?? 1,
            active: item.active,
            structureCode: item.structureCode || '',
            dossierPrefix: item.dossierPrefix || '',
            dossierStartNumber: item.dossierStartNumber ?? 1,
        });
        setModalOpen(true);
    };

    const openCreateVersion = (item: PretPrestationItem) => {
        const year = new Date().getFullYear();
        const nextNum = `${year}.${item.versions.length + 1}`;
        setVersionModalTarget(item);
        setVerNumber(nextNum);
        setVerTitle(`${item.label} ${year}`);
        setVerTitleAr(item.labelAr || '');
        setVerCloneId(item.versions[0] ? String(item.versions[0].id) : '');
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        try {
            const payload: SavePretPrestationPayload = {
                ...form,
                structureCode: form.structureCode?.trim() || null,
                dossierPrefix: form.dossierPrefix?.trim().toUpperCase() || null,
                dossierStartNumber:
                    form.dossierStartNumber != null && form.dossierStartNumber >= 1
                        ? form.dossierStartNumber
                        : 1,
            };
            if (editing) {
                const updated = await pretPrestationApi.update(editing.id, payload);
                toast.success('Prestation mise à jour', `« ${updated.label} » a été enregistrée.`);
                setModalOpen(false);
                await load();
            } else {
                const created = await pretPrestationApi.create(payload);
                const firstVer = created.versions[0];
                toast.success(
                    'Prestation créée',
                    `« ${created.label} » a été initialisée depuis le modèle « ${created.templateLabel} ». Elle est totalement indépendante du modèle.`
                );
                setModalOpen(false);
                if (firstVer) {
                    navigate(`/backoffice/pret/prestations/versions/${firstVer.id}`);
                } else {
                    await load();
                }
            }
        } catch (err) {
            toast.error('Enregistrement impossible', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const handleCreateVersion = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!versionModalTarget || saving) return;
        setSaving(true);
        try {
            const created = await pretPrestationApi.createVersion(versionModalTarget.id, {
                versionNumber: verNumber.trim(),
                campaignTitle: verTitle.trim(),
                campaignTitleAr: verTitleAr.trim() || undefined,
                cloneFromVersionId: verCloneId ? Number(verCloneId) : null,
            });
            toast.success(
                'Nouvelle version créée',
                `Version v${created.versionNumber} créée en brouillon pour « ${versionModalTarget.label} ».`
            );
            setVersionModalTarget(null);
            navigate(`/backoffice/pret/prestations/versions/${created.versionId}`);
        } catch (err) {
            toast.error('Création de version refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const confirmToggle = async () => {
        if (!toggleTarget || saving) return;
        setSaving(true);
        try {
            const updated = await pretPrestationApi.toggleActive(toggleTarget.id);
            toast.info(
                updated.active ? 'Prestation activée' : 'Prestation masquée',
                `« ${updated.label} » est maintenant ${updated.active ? 'active' : 'masquée'}.`
            );
            setToggleTarget(null);
            await load();
        } catch (err) {
            toast.error('Modification refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget || saving) return;
        setSaving(true);
        try {
            await pretPrestationApi.delete(deleteTarget.id);
            toast.info('Prestation supprimée', `« ${deleteTarget.label} » a été supprimée.`);
            setDeleteTarget(null);
            await load();
        } catch (err) {
            toast.error('Suppression refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const handleOpenActionMenu = (e: React.MouseEvent<HTMLButtonElement>, item: PretPrestationItem) => {
        e.stopPropagation();
        if (actionMenu?.prestation.id === item.id) {
            setActionMenu(null);
            return;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        const estimatedHeight = canWrite ? 215 : 95;
        const spaceBelow = window.innerHeight - rect.bottom;
        const top = spaceBelow < estimatedHeight ? Math.max(12, rect.top - estimatedHeight - 4) : rect.bottom + 4;
        const right = Math.max(12, window.innerWidth - rect.right);
        setActionMenu({ prestation: item, top, right });
    };

    const handleConfirmExport = async () => {
        if (!exportTarget || exporting) return;
        setExporting(true);
        try {
            let fullConfig: PretParametricConfig | null = null;
            if (exportTarget.versions.length > 0) {
                const detail = await pretPrestationApi.getVersionDetail(exportTarget.versions[0].id);
                fullConfig = detail.config;
            }
            const bundle: PretPrestationExportBundle = {
                format: 'FOS_PRET_PRESTATION_V1',
                exportedAt: new Date().toISOString(),
                prestation: {
                    code: exportTarget.code,
                    label: exportTarget.label,
                    labelAr: exportTarget.labelAr || '',
                    tagline: exportTarget.tagline || '',
                    taglineAr: exportTarget.taglineAr || '',
                    description: exportTarget.description || '',
                    descriptionAr: exportTarget.descriptionAr || '',
                    icon: exportTarget.icon || 'wallet',
                    color: exportTarget.color || 'pink',
                    badge: exportTarget.badge || '',
                    badgeAr: exportTarget.badgeAr || '',
                    displayOrder: exportTarget.displayOrder ?? 1,
                    active: exportTarget.active,
                    structureCode: exportTarget.structureCode || '',
                    dossierPrefix: exportTarget.dossierPrefix || '',
                    dossierStartNumber: exportTarget.dossierStartNumber ?? 1,
                },
                config: fullConfig,
            };

            const slug = exportTarget.code.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
            if (exportFormat === 'JSON') {
                const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `prestation-${slug}.json`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 5000);
            } else {
                const wb = XLSX.utils.book_new();
                const generalRows = [
                    { Champ: 'Code', Valeur: bundle.prestation.code },
                    { Champ: 'Intitulé (FR)', Valeur: bundle.prestation.label },
                    { Champ: 'Intitulé (AR)', Valeur: bundle.prestation.labelAr || '' },
                    { Champ: 'Accroche (FR)', Valeur: bundle.prestation.tagline || '' },
                    { Champ: 'Description (FR)', Valeur: bundle.prestation.description || '' },
                    { Champ: 'Structure métier', Valeur: exportTarget.structureLabel || bundle.prestation.structureCode || '' },
                    { Champ: 'Nature', Valeur: fullConfig?.nature || '' },
                    { Champ: 'Campagne', Valeur: fullConfig?.campaignTitle || '' },
                    { Champ: 'Date ouverture', Valeur: `${fullConfig?.startDate || ''} ${fullConfig?.startTime || ''}`.trim() },
                    { Champ: 'Date clôture', Valeur: `${fullConfig?.endDate || ''} ${fullConfig?.endTime || ''}`.trim() },
                    { Champ: 'Budget', Valeur: fullConfig?.budget || '' },
                    { Champ: 'Places max', Valeur: fullConfig?.maxPlaces ?? '' },
                    { Champ: 'Taux annuel (%)', Valeur: fullConfig?.annualRate || '0' },
                ];
                XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(generalRows), 'Prestation');

                if (fullConfig?.amountRanges?.length) {
                    XLSX.utils.book_append_sheet(
                        wb,
                        XLSX.utils.json_to_sheet(
                            fullConfig.amountRanges.map((r) => ({
                                Formule: r.label,
                                Population: r.beneficiaryType || 'ALL',
                                'Échelle min': r.minGrade ?? '',
                                'Échelle max': r.maxGrade ?? '',
                                'Montant min': r.minAmount,
                                'Montant max': r.maxAmount,
                                Palier: r.stepAmount,
                                'Durée max (ans)': r.maxYears ?? '',
                            }))
                        ),
                        'Plages'
                    );
                }
                if (fullConfig?.eligibilityRules?.length) {
                    XLSX.utils.book_append_sheet(
                        wb,
                        XLSX.utils.json_to_sheet(
                            fullConfig.eligibilityRules.map((r) => ({
                                Code: r.code,
                                Intitulé: r.label,
                                Type: r.ruleType,
                                Population: r.targetPopulation,
                                Opérateur: r.operator,
                                Seuil: r.referenceValue || '',
                                Effet: r.effect,
                            }))
                        ),
                        'Eligibilite'
                    );
                }
                if (fullConfig?.requiredDocuments?.length) {
                    XLSX.utils.book_append_sheet(
                        wb,
                        XLSX.utils.json_to_sheet(
                            fullConfig.requiredDocuments.map((d) => ({
                                Code: d.code,
                                Pièce: d.label,
                                Obligatoire: d.mandatory ? 'Oui' : 'Non',
                                Phase: d.documentPhase,
                                Extensions: d.extensions || '',
                            }))
                        ),
                        'Pieces'
                    );
                }
                if (fullConfig?.workflowSteps?.length) {
                    XLSX.utils.book_append_sheet(
                        wb,
                        XLSX.utils.json_to_sheet(
                            fullConfig.workflowSteps.map((w) => ({
                                Ordre: w.stepOrder ?? '',
                                Code: w.code,
                                'Statut BO': w.backofficeLabel,
                                'Statut Adhérent': w.frontofficeLabel,
                                Responsable: w.responsibleRole,
                            }))
                        ),
                        'Workflow'
                    );
                }

                const serialized = JSON.stringify(bundle);
                const chunkSize = 25000;
                const chunks: { part: number; data: string }[] = [];
                for (let i = 0; i < serialized.length; i += chunkSize) {
                    chunks.push({ part: chunks.length + 1, data: serialized.slice(i, i + chunkSize) });
                }
                XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(chunks), '_EXPORT_DATA');
                XLSX.writeFile(wb, `prestation-${slug}.xlsx`);
            }

            toast.success(
                'Export terminé',
                `La prestation « ${exportTarget.label} » a été exportée au format ${exportFormat}.`
            );
            setExportTarget(null);
        } catch (err) {
            toast.error('Export impossible', extractPretError(err));
        } finally {
            setExporting(false);
        }
    };

    const openImportModal = () => {
        setImportFileName('');
        setImportBundle(null);
        setImportCode('');
        setImportLabel('');
        setImportStructureCode(!isGlobalScope && access?.structureCode ? access.structureCode : '');
        setImportError(null);
        setImportOpen(true);
    };

    const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setImportError(null);
        setImportFileName(file.name);
        try {
            const lower = file.name.toLowerCase();
            let parsedRaw: unknown;
            if (lower.endsWith('.json')) {
                const text = await file.text();
                parsedRaw = JSON.parse(text);
            } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
                const buf = await file.arrayBuffer();
                const wb = XLSX.read(buf, { type: 'array' });
                const dataSheet = wb.Sheets['_EXPORT_DATA'];
                if (dataSheet) {
                    const rows = XLSX.utils.sheet_to_json<{ part?: number; data?: string }>(dataSheet);
                    const fullJson = rows
                        .sort((a, b) => Number(a.part || 0) - Number(b.part || 0))
                        .map((r) => r.data || '')
                        .join('');
                    parsedRaw = JSON.parse(fullJson);
                } else {
                    throw new Error(
                        'Ce classeur Excel ne contient pas de données d’exportation FOS (_EXPORT_DATA). Veuillez utiliser un fichier généré via l’action Exporter.'
                    );
                }
            } else {
                throw new Error('Format non supporté. Veuillez sélectionner un fichier .json ou .xlsx.');
            }

            const bundle = validateExportBundle(parsedRaw);
            setImportBundle(bundle);
            const suggestedCode = suggestUniqueCode(
                bundle.prestation.code,
                prestations.map((p) => p.code)
            );
            setImportCode(suggestedCode);
            setImportLabel(
                suggestedCode !== bundle.prestation.code
                    ? `${bundle.prestation.label} (Copie)`
                    : bundle.prestation.label
            );
            setImportStructureCode(
                !isGlobalScope && access?.structureCode
                    ? access.structureCode
                    : bundle.prestation.structureCode || ''
            );
        } catch (err) {
            setImportBundle(null);
            setImportError(err instanceof Error ? err.message : 'Impossible de lire le fichier sélectionné.');
        }
    };

    const handleConfirmImport = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!importBundle || importing) return;
        setImporting(true);
        try {
            const createPayload: SavePretPrestationPayload = {
                templateTypeId: null,
                code: importCode.trim().toUpperCase(),
                label: importLabel.trim(),
                labelAr: importBundle.prestation.labelAr || undefined,
                tagline: importBundle.prestation.tagline || undefined,
                taglineAr: importBundle.prestation.taglineAr || undefined,
                description: importBundle.prestation.description || undefined,
                descriptionAr: importBundle.prestation.descriptionAr || undefined,
                icon: importBundle.prestation.icon || 'wallet',
                color: importBundle.prestation.color || 'pink',
                badge: importBundle.prestation.badge || undefined,
                badgeAr: importBundle.prestation.badgeAr || undefined,
                displayOrder: prestations.length + 1,
                active: importBundle.prestation.active,
                structureCode: importStructureCode.trim() || null,
            };

            const created = await pretPrestationApi.create(createPayload);
            const firstVer = created.versions[0];
            if (firstVer && importBundle.config) {
                const verDetail = await pretPrestationApi.getVersionDetail(firstVer.id);
                const cleanConfig = stripIdsForImport({
                    ...importBundle.config,
                    campaignTitle:
                        importBundle.config.campaignTitle?.trim() || `${created.label} ${new Date().getFullYear()}`,
                });
                await pretPrestationApi.saveVersionFull(verDetail.versionId, {
                    versionLock: verDetail.versionLock,
                    config: cleanConfig,
                });
            }

            toast.success(
                'Prestation importée',
                `« ${created.label} » a été créée avec toute sa configuration depuis le fichier ${importFileName}.`
            );
            setImportOpen(false);
            setImportBundle(null);
            await load();
        } catch (err) {
            toast.error('Importation refusée', extractPretError(err));
        } finally {
            setImporting(false);
        }
    };

    const selectedType = types.find((t) => t.id === form.templateTypeId) || null;
    const templateOptions = Array.from(
        new Set(prestations.map((p) => p.templateLabel || 'Personnalisé'))
    ).sort((a, b) => a.localeCompare(b, 'fr'));

    const hasActiveFilter =
        Boolean(searchQuery.trim()) ||
        structureFilter !== 'all' ||
        templateFilter !== 'all' ||
        versionStatusFilter !== 'all' ||
        visibilityFilter !== 'all';

    const visiblePrestations = prestations.filter((p) => {
        const needle = searchQuery.trim().toLowerCase();
        if (needle) {
            const matchesName =
                p.label.toLowerCase().includes(needle) ||
                (p.labelAr || '').toLowerCase().includes(needle) ||
                p.code.toLowerCase().includes(needle) ||
                (p.templateLabel || '').toLowerCase().includes(needle) ||
                p.versions.some((v) => (v.campaignTitle || '').toLowerCase().includes(needle));
            if (!matchesName) return false;
        }
        if (structureFilter !== 'all') {
            if (structureFilter === '__NONE__') {
                if (p.structureCode) return false;
            } else if (p.structureCode !== structureFilter) {
                return false;
            }
        }
        if (templateFilter !== 'all' && (p.templateLabel || 'Personnalisé') !== templateFilter) {
            return false;
        }
        if (versionStatusFilter !== 'all') {
            if (!p.versions.some((v) => v.status === versionStatusFilter)) return false;
        }
        if (visibilityFilter === 'active' && !p.active) return false;
        if (visibilityFilter === 'inactive' && p.active) return false;
        return true;
    });

    const resetFilters = () => {
        setSearchQuery('');
        setStructureFilter('all');
        setTemplateFilter('all');
        setVersionStatusFilter('all');
        setVisibilityFilter('all');
    };

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <h2>Prestations Prêt &amp; versions</h2>
                        {access?.structureLabel && (
                            <span className="pret-badge navy">Structure : {access.structureLabel}</span>
                        )}
                    </div>
                </div>
                <div className="pret-actions">
                    <Link to="/backoffice/pret/types" className="pret-btn secondary">
                        <PretIcon name="tag" size={15} /> Modèles
                    </Link>
                    {canWrite && (
                        <>
                            <button type="button" className="pret-btn secondary" onClick={openImportModal}>
                                <PretIcon name="upload" size={15} /> Importer
                            </button>
                            <button type="button" className="pret-btn" onClick={openCreate}>
                                <PretIcon name="plus" size={15} /> Nouvelle prestation Prêt
                            </button>
                        </>
                    )}
                </div>
            </div>

            <div className="pret-table-wrap">
                <div className="pret-toolbar" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div className="pret-field" style={{ flex: '1 1 220px' }}>
                        <label htmlFor="pret-prestation-search">Rechercher par nom</label>
                        <input
                            id="pret-prestation-search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Intitulé, code ou campagne…"
                        />
                    </div>
                    {isGlobalScope && structures.length > 0 && (
                        <div className="pret-field" style={{ minWidth: 210 }}>
                            <label htmlFor="pret-prestation-structure">Structure métier</label>
                            <select
                                id="pret-prestation-structure"
                                value={structureFilter}
                                onChange={(e) => setStructureFilter(e.target.value)}
                            >
                                <option value="all">Toutes les structures ({prestations.length})</option>
                                <option value="__NONE__">Non rattachées</option>
                                {structures.map((st) => (
                                    <option key={st.code} value={st.code}>
                                        {st.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    {templateOptions.length > 0 && (
                        <div className="pret-field" style={{ minWidth: 190 }}>
                            <label htmlFor="pret-prestation-template">Type template</label>
                            <select
                                id="pret-prestation-template"
                                value={templateFilter}
                                onChange={(e) => setTemplateFilter(e.target.value)}
                            >
                                <option value="all">Tous les modèles</option>
                                {templateOptions.map((tpl) => (
                                    <option key={tpl} value={tpl}>
                                        {tpl}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    <div className="pret-field" style={{ minWidth: 165 }}>
                        <label htmlFor="pret-prestation-ver-status">Statut version</label>
                        <select
                            id="pret-prestation-ver-status"
                            value={versionStatusFilter}
                            onChange={(e) => setVersionStatusFilter(e.target.value)}
                        >
                            <option value="all">Tous les statuts</option>
                            <option value="PUBLIEE">Publiée</option>
                            <option value="BROUILLON">Brouillon</option>
                            <option value="CLOTUREE">Clôturée</option>
                        </select>
                    </div>
                    <div className="pret-field" style={{ minWidth: 155 }}>
                        <label htmlFor="pret-prestation-visibility">Visibilité</label>
                        <select
                            id="pret-prestation-visibility"
                            value={visibilityFilter}
                            onChange={(e) => setVisibilityFilter(e.target.value)}
                        >
                            <option value="all">Toutes</option>
                            <option value="active">Actives uniquement</option>
                            <option value="inactive">Désactivées uniquement</option>
                        </select>
                    </div>
                    {hasActiveFilter && (
                        <button type="button" className="pret-btn small secondary" onClick={resetFilters}>
                            Réinitialiser
                        </button>
                    )}
                </div>
                <div className="pret-table-scroll">
                    <table className="pret-table">
                        <thead>
                            <tr>
                                <th>Intitulé</th>
                                <th>Structure métier</th>
                                <th>Type template</th>
                                <th>Versions (cliquer pour paramétrer)</th>
                                <th>Visibilité</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visiblePrestations.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <div className="pret-empty">
                                            <strong>
                                                {loading
                                                    ? 'Chargement du catalogue…'
                                                    : 'Aucune prestation trouvée'}
                                            </strong>
                                            {hasActiveFilter
                                                ? 'Aucune prestation ne correspond aux filtres sélectionnés.'
                                                : 'Cliquez sur « Nouvelle prestation Prêt » pour créer une prestation à partir d’un type existant.'}
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                visiblePrestations.map((p) => (
                                    <tr key={p.id}>
                                        <td>
                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                                <span className="pret-badge" title="Ordre d’affichage côté adhérent">
                                                    #{p.displayOrder}
                                                </span>
                                                <div>
                                                    <strong>{p.label}</strong>
                                                    {p.dossierPrefix && (
                                                        <span className="pret-sub">
                                                            N° dossiers :{' '}
                                                            <strong>
                                                                {formatDossierPreview(
                                                                    p.dossierPrefix,
                                                                    p.dossierLastSequence != null
                                                                        ? Math.max(
                                                                              p.dossierStartNumber ?? 1,
                                                                              p.dossierLastSequence + 1
                                                                          )
                                                                        : p.dossierStartNumber ?? 1
                                                                )}
                                                            </strong>
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            {p.structureLabel ? (
                                                <span className="pret-badge navy">{p.structureLabel}</span>
                                            ) : (
                                                <span className="pret-sub">Non rattachée</span>
                                            )}
                                        </td>
                                        <td>
                                            <span className="pret-badge">{p.templateLabel || 'Personnalisé'}</span>
                                        </td>
                                        <td>
                                            {p.versions.length > 0 ? (
                                                p.versions.map((v) => (
                                                    <button
                                                        key={v.id}
                                                        type="button"
                                                        className="pret-version-chip"
                                                        onClick={() =>
                                                            navigate(`/backoffice/pret/prestations/versions/${v.id}`)
                                                        }
                                                    >
                                                        <span
                                                            className={`pret-badge ${v.status === 'PUBLIEE'
                                                                    ? 'success'
                                                                    : v.status === 'BROUILLON'
                                                                        ? 'warning'
                                                                        : 'danger'
                                                                }`}
                                                        >
                                                            v{v.versionNumber} · {v.status}
                                                        </span>
                                                        <span>{v.campaignTitle}</span>
                                                        <small style={{ color: 'var(--muted)' }}>
                                                            ({v.workflowStepsCount} statuts · {v.frontStepsCount}{' '}
                                                            étapes)
                                                        </small>
                                                    </button>
                                                ))
                                            ) : (
                                                <span className="pret-sub">—</span>
                                            )}
                                        </td>
                                        <td>
                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                                                <span className={`pret-badge ${p.active ? 'success' : 'danger'}`}>
                                                    {p.active ? 'Actif' : 'Désactivé'}
                                                </span>
                                                {canWrite && (
                                                    <button
                                                        type="button"
                                                        role="switch"
                                                        aria-checked={p.active}
                                                        className={`pret-switch${p.active ? ' on' : ''}`}
                                                        title={
                                                            p.active
                                                                ? 'Désactiver / masquer cette prestation'
                                                                : 'Activer cette prestation'
                                                        }
                                                        onClick={() => setToggleTarget(p)}
                                                    >
                                                        <span className="pret-switch-knob" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                        <td style={{ textAlign: 'center', width: 72 }}>
                                            <button
                                                type="button"
                                                className="pret-btn small secondary"
                                                aria-label={`Actions pour ${p.label}`}
                                                aria-haspopup="menu"
                                                aria-expanded={actionMenu?.prestation.id === p.id}
                                                title="Actions"
                                                style={{ padding: '6px 8px' }}
                                                onClick={(e) => handleOpenActionMenu(e, p)}
                                            >
                                                <PretIcon name="moreVertical" size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* CREATE / EDIT PRESTATION MODAL */}
            <PretModal
                open={modalOpen}
                title={editing ? `Modifier — ${editing.label}` : 'Créer une nouvelle prestation paramétrable'}
                subtitle={
                    editing
                        ? 'Modifiez les informations générales de cette prestation.'
                        : 'Sélectionnez un modèle (type template) : sa configuration sera copiée une seule fois dans la version initiale, sans lien ultérieur.'
                }
                size="lg"
                onClose={() => !saving && setModalOpen(false)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={saving}
                            onClick={() => setModalOpen(false)}
                        >
                            Annuler
                        </button>
                        <button type="submit" form="pret-prestation-form" className="pret-btn" disabled={saving}>
                            <PretIcon name="check" size={15} />{' '}
                            {saving
                                ? 'Enregistrement…'
                                : editing
                                    ? 'Enregistrer'
                                    : 'Créer et ouvrir le paramétrage'}
                        </button>
                    </>
                }
            >
                <form id="pret-prestation-form" onSubmit={handleSubmit} className="pret-stack">
                    <div className="pret-formgrid">
                        {!editing && (
                            <div className="pret-field">
                                <label>Type template (modèle de départ)</label>
                                <select
                                    value={form.templateTypeId ?? ''}
                                    onChange={(e) => {
                                        const nextId = e.target.value ? Number(e.target.value) : null;
                                        const picked = types.find((t) => t.id === nextId);
                                        setForm({
                                            ...form,
                                            templateTypeId: nextId,
                                            icon: picked?.icon ? picked.icon : form.icon,
                                        });
                                    }}
                                >
                                    <option value="">— Sans modèle (configuration vierge) —</option>
                                    {types.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.label} ({t.code})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                        <div className="pret-field">
                            <label>Code unique *</label>
                            <input
                                value={form.code}
                                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                                maxLength={50}
                                required
                            />
                        </div>
                        <div className={`pret-field${editing ? '' : ' full'}`}>
                            <label>Structure métier responsable</label>
                            <select
                                value={form.structureCode || ''}
                                disabled={
                                    !isGlobalScope &&
                                    (access?.allowedStructureCodes?.length ?? 0) <= 1 &&
                                    Boolean(access?.structureCode)
                                }
                                onChange={(e) => setForm({ ...form, structureCode: e.target.value })}
                            >
                                <option value="">Non rattachée</option>
                                {(isGlobalScope || (access?.allowedStructureCodes?.length ?? 0) === 0
                                    ? structures
                                    : structures.filter((st) =>
                                          (access?.allowedStructureCodes || []).some(
                                              (c) => c.toUpperCase() === st.code.toUpperCase()
                                          )
                                      )
                                ).map((st) => (
                                    <option key={st.code} value={st.code}>
                                        {st.label}
                                    </option>
                                ))}
                                {form.structureCode && !structures.some((st) => st.code === form.structureCode) && (
                                    <option value={form.structureCode}>
                                        {editing?.structureLabel || form.structureCode}
                                    </option>
                                )}
                            </select>
                        </div>
                        <div className="pret-field">
                            <label>Préfixe des numéros de dossier *</label>
                            <input
                                value={form.dossierPrefix || ''}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        dossierPrefix: e.target.value
                                            .toUpperCase()
                                            .replace(/[^A-Z0-9_-]/g, '')
                                            .slice(0, 20),
                                    })
                                }
                                placeholder="ex: PS, PL, PA"
                                maxLength={20}
                                required
                            />
                            <small style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                                Unique dans le système. Suivi de 5 chiffres séquentiels.
                            </small>
                        </div>
                        <div className="pret-field">
                            <label>Numéro de départ *</label>
                            <input
                                type="number"
                                min={1}
                                value={form.dossierStartNumber ?? 1}
                                onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        dossierStartNumber: parseNonNegativeInt(e.target.value, 1) ?? 1,
                                    })
                                }
                                required
                            />
                            <small style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                                Permet de reprendre la continuité avec l’ancien système.
                            </small>
                        </div>
                        <div className="pret-field full">
                            <div className="pret-note" style={{ padding: '10px 14px', fontSize: 12.5 }}>
                                <strong>Aperçu de numérotation :</strong>{' '}
                                {editing?.dossierLastSequence != null ? (
                                    <>
                                        Dernier numéro attribué :{' '}
                                        <span className="pret-code">
                                            {formatDossierPreview(form.dossierPrefix, editing.dossierLastSequence)}
                                        </span>{' '}
                                        · Prochain dossier :{' '}
                                        <span className="pret-code">
                                            {formatDossierPreview(
                                                form.dossierPrefix,
                                                Math.max(
                                                    form.dossierStartNumber ?? 1,
                                                    editing.dossierLastSequence + 1
                                                )
                                            )}
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        Premier dossier généré :{' '}
                                        <span className="pret-code">
                                            {formatDossierPreview(form.dossierPrefix, form.dossierStartNumber ?? 1)}
                                        </span>{' '}
                                        → suivant :{' '}
                                        <span className="pret-code">
                                            {formatDossierPreview(
                                                form.dossierPrefix,
                                                (form.dossierStartNumber ?? 1) + 1
                                            )}
                                        </span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Live Inheritance Preview when creating */}
                    {!editing && selectedType && (
                        <div className="pret-note">
                            <strong>Héritage automatique depuis « {selectedType.label} » :</strong>
                            <div className="pret-actions" style={{ marginTop: 8, gap: 6 }}>
                                <span className="pret-badge">
                                    {selectedType.templateConfig.amountRanges.length} plage(s) montant
                                </span>
                                <span className="pret-badge">
                                    {selectedType.templateConfig.repaymentOptions.length} option(s) remboursement
                                </span>
                                <span className="pret-badge">
                                    {selectedType.templateConfig.charges.length} frais/assurance
                                </span>
                                <span className="pret-badge">
                                    {selectedType.rulesCount} condition(s) d’éligibilité
                                </span>
                                <span className="pret-badge">
                                    {selectedType.templateConfig.requiredDocuments.length} pièce(s)
                                </span>
                                <span className="pret-badge">
                                    {selectedType.frontStepsCount} étape(s) adhérent
                                </span>
                                <span className="pret-badge pink">
                                    {selectedType.workflowStepsCount} statut(s) workflow
                                </span>
                                {selectedType.customParamsCount > 0 && (
                                    <span className="pret-badge">
                                        {selectedType.customParamsCount} paramètre(s) personnalisé(s)
                                    </span>
                                )}
                            </div>
                            {selectedType.templateConfig.workflowSteps.length > 0 && (
                                <div style={{ marginTop: 8, fontSize: 12.5 }}>
                                    <strong>Circuit workflow hérité :</strong>{' '}
                                    {selectedType.templateConfig.workflowSteps
                                        .map((w) => w.backofficeLabel)
                                        .join(' → ')}
                                </div>
                            )}
                            <div style={{ marginTop: 6, fontSize: 12, color: 'var(--muted)' }}>
                                Une fois créée, vous pourrez modifier, ajouter ou supprimer n’importe quel paramètre sur
                                cette prestation sans jamais affecter le type « {selectedType.label} ».
                            </div>
                        </div>
                    )}

                    <div className="pret-formgrid">
                        <div className="pret-field">
                            <label>Intitulé (Français) *</label>
                            <input
                                value={form.label}
                                onChange={(e) => setForm({ ...form, label: e.target.value })}
                                placeholder="ex: Prêt social 15 000 DH"
                                maxLength={200}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Intitulé (Arabe)</label>
                            <PretArabicInput
                                value={form.labelAr || ''}
                                onChange={(v) => setForm({ ...form, labelAr: v })}
                                maxLength={200}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Accroche courte (Français)</label>
                            <input
                                value={form.tagline || ''}
                                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                                placeholder="ex: Financement sans intérêt remboursable jusqu’à 24 mois"
                                maxLength={300}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Accroche courte (Arabe)</label>
                            <PretArabicInput
                                value={form.taglineAr || ''}
                                onChange={(v) => setForm({ ...form, taglineAr: v })}
                                maxLength={300}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Description détaillée (Français)</label>
                            <textarea
                                value={form.description || ''}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                maxLength={2000}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Description détaillée (Arabe)</label>
                            <PretArabicTextArea
                                value={form.descriptionAr || ''}
                                onChange={(v) => setForm({ ...form, descriptionAr: v })}
                                maxLength={2000}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Icône</label>
                            <select value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })}>
                                <option value="wallet">Portefeuille</option>
                                <option value="home">Logement</option>
                                <option value="shield">Solidaire</option>
                                <option value="layers">Services / Scolaire</option>
                                <option value="calendar">Campagne / Été</option>
                            </select>
                        </div>
                        <div className="pret-field">
                            <label>Couleur d’accent FOS</label>
                            <select value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })}>
                                <option value="pink">Rose FOS</option>
                                <option value="cyan">Cyan FOS</option>
                                <option value="navy">Bleu Marine FOS</option>
                            </select>
                        </div>
                        <div className="pret-field">
                            <label>Badge carte (FR)</label>
                            <input
                                value={form.badge || ''}
                                onChange={(e) => setForm({ ...form, badge: e.target.value })}
                                maxLength={80}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Badge carte (AR)</label>
                            <PretArabicInput
                                value={form.badgeAr || ''}
                                onChange={(v) => setForm({ ...form, badgeAr: v })}
                                maxLength={80}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Ordre d’affichage</label>
                            <input
                                type="number"
                                min={1}
                                value={form.displayOrder}
                                onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                onChange={(e) =>
                                    setForm({ ...form, displayOrder: parseNonNegativeInt(e.target.value, 1) ?? 1 })
                                }
                            />
                            {(() => {
                                const conflict = prestations.find(
                                    (p) => p.id !== editing?.id && p.displayOrder === form.displayOrder
                                );
                                if (!conflict) return null;
                                return (
                                    <span
                                        style={{
                                            fontSize: 12,
                                            color: 'var(--warning, #b45309)',
                                            fontWeight: 500,
                                            marginTop: 4,
                                        }}
                                    >
                                        L’ordre #{form.displayOrder} est actuellement utilisé par « {conflict.label} » —
                                        les autres prestations seront décalées automatiquement à l’enregistrement.
                                    </span>
                                );
                            })()}
                        </div>
                    </div>
                </form>
            </PretModal>

            {/* CREATE NEW VERSION MODAL */}
            <PretModal
                open={Boolean(versionModalTarget)}
                title={`Nouvelle version — ${versionModalTarget?.label || ''}`}
                subtitle="Créez une nouvelle campagne brouillon en clonant une version existante ou en partant d’une configuration vierge."
                size="md"
                onClose={() => !saving && setVersionModalTarget(null)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={saving}
                            onClick={() => setVersionModalTarget(null)}
                        >
                            Annuler
                        </button>
                        <button type="submit" form="pret-new-version-form" className="pret-btn" disabled={saving}>
                            <PretIcon name="plus" size={15} /> {saving ? 'Création…' : 'Créer la version'}
                        </button>
                    </>
                }
            >
                <form id="pret-new-version-form" onSubmit={handleCreateVersion}>
                    <div className="pret-formgrid">
                        <div className="pret-field">
                            <label>Numéro de version *</label>
                            <input
                                value={verNumber}
                                onChange={(e) => setVerNumber(e.target.value)}
                                placeholder="ex: 2026.2"
                                maxLength={40}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Initialiser la configuration depuis</label>
                            <select value={verCloneId} onChange={(e) => setVerCloneId(e.target.value)}>
                                <option value="">Configuration par défaut (vierge)</option>
                                {(versionModalTarget?.versions || []).map((v) => (
                                    <option key={v.id} value={String(v.id)}>
                                        Cloner v{v.versionNumber} ({v.status}) — {v.campaignTitle}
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

            <PretConfirmDialog
                open={Boolean(toggleTarget)}
                title={toggleTarget?.active ? 'Masquer cette prestation ?' : 'Activer cette prestation ?'}
                message={`Voulez-vous ${toggleTarget?.active ? 'masquer' : 'activer'} la prestation « ${toggleTarget?.label} » ?`}
                confirmLabel={toggleTarget?.active ? 'Masquer' : 'Activer'}
                kind={toggleTarget?.active ? 'warning' : 'info'}
                pending={saving}
                onCancel={() => setToggleTarget(null)}
                onConfirm={confirmToggle}
            />

            <PretConfirmDialog
                open={Boolean(deleteTarget)}
                title="Supprimer cette prestation ?"
                message={`Voulez-vous supprimer définitivement « ${deleteTarget?.label} » (${deleteTarget?.code}) ainsi que toutes ses versions ?`}
                confirmLabel="Supprimer"
                kind="danger"
                pending={saving}
                onCancel={() => setDeleteTarget(null)}
                onConfirm={confirmDelete}
            />

            {/* ACTIONS DROPDOWN MENU */}
            {actionMenu && (() => {
                const p = actionMenu.prestation;
                const hasPublishedVersion = p.versions.some(
                    (v) => v.status === 'PUBLIEE' || v.status === 'CLOTUREE'
                );
                const demandesCount = p.demandesCount ?? 0;
                const isDeletable =
                    p.deletable !== undefined ? p.deletable : !hasPublishedVersion && demandesCount === 0;
                const deleteBlockedReason =
                    demandesCount > 0
                        ? `Suppression refusée : ${demandesCount} demande(s) existent pour cette prestation.`
                        : 'Suppression refusée : une version a déjà été publiée.';

                return (
                    <div
                        role="menu"
                        className="pret-user-dropdown"
                        onMouseDown={(e) => e.stopPropagation()}
                        style={{
                            position: 'fixed',
                            top: actionMenu.top,
                            right: actionMenu.right,
                            minWidth: 215,
                            zIndex: 1200,
                        }}
                    >
                        <button
                            type="button"
                            role="menuitem"
                            className="pret-user-dropdown-item"
                            onClick={() => {
                                setActionMenu(null);
                                navigate(
                                    p.versions[0]
                                        ? `/backoffice/pret/prestations/versions/${p.versions[0].id}`
                                        : `/backoffice/pret/prestations/${p.id}`
                                );
                            }}
                        >
                            <PretIcon name="settings" size={15} />
                            <span>Configurer</span>
                        </button>
                        <button
                            type="button"
                            role="menuitem"
                            className="pret-user-dropdown-item"
                            onClick={() => {
                                setActionMenu(null);
                                setExportFormat('JSON');
                                setExportTarget(p);
                            }}
                        >
                            <PretIcon name="download" size={15} />
                            <span>Exporter</span>
                        </button>
                        {canWrite && (
                            <>
                                <button
                                    type="button"
                                    role="menuitem"
                                    className="pret-user-dropdown-item"
                                    onClick={() => {
                                        setActionMenu(null);
                                        openCreateVersion(p);
                                    }}
                                >
                                    <PretIcon name="plus" size={15} />
                                    <span>Nouvelle version</span>
                                </button>
                                <button
                                    type="button"
                                    role="menuitem"
                                    className="pret-user-dropdown-item"
                                    onClick={() => {
                                        setActionMenu(null);
                                        openEdit(p);
                                    }}
                                >
                                    <PretIcon name="edit" size={15} />
                                    <span>Modifier les infos</span>
                                </button>
                                <div className="pret-user-dropdown-divider" />
                                <button
                                    type="button"
                                    role="menuitem"
                                    className="pret-user-dropdown-item danger"
                                    disabled={!isDeletable}
                                    title={isDeletable ? 'Supprimer définitivement cette prestation' : deleteBlockedReason}
                                    style={!isDeletable ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                                    onClick={() => {
                                        if (!isDeletable) return;
                                        setActionMenu(null);
                                        setDeleteTarget(p);
                                    }}
                                >
                                    <PretIcon name="trash" size={15} />
                                    <span>Supprimer</span>
                                </button>
                            </>
                        )}
                    </div>
                );
            })()}

            {/* EXPORT PRESTATION FORMAT MODAL */}
            <PretModal
                open={Boolean(exportTarget)}
                title={`Exporter — ${exportTarget?.label || ''}`}
                subtitle="Choisissez le format de fichier à télécharger. Le fichier exporté pourra être ré-importé pour recréer la prestation."
                size="sm"
                onClose={() => !exporting && setExportTarget(null)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={exporting}
                            onClick={() => setExportTarget(null)}
                        >
                            Annuler
                        </button>
                        <button
                            type="button"
                            className="pret-btn"
                            disabled={exporting}
                            onClick={handleConfirmExport}
                        >
                            <PretIcon name="download" size={15} />{' '}
                            {exporting ? 'Export en cours…' : `Exporter en ${exportFormat}`}
                        </button>
                    </>
                }
            >
                <div className="pret-stack" style={{ gap: 10 }}>
                    <label
                        className={`pret-role-check-card${exportFormat === 'JSON' ? ' checked' : ''}`}
                        style={{ cursor: 'pointer' }}
                    >
                        <input
                            type="radio"
                            name="pret-export-format"
                            checked={exportFormat === 'JSON'}
                            onChange={() => setExportFormat('JSON')}
                        />
                        <div>
                            <strong>Format JSON (.json)</strong>
                        </div>
                    </label>
                    <label
                        className={`pret-role-check-card${exportFormat === 'EXCEL' ? ' checked' : ''}`}
                        style={{ cursor: 'pointer' }}
                    >
                        <input
                            type="radio"
                            name="pret-export-format"
                            checked={exportFormat === 'EXCEL'}
                            onChange={() => setExportFormat('EXCEL')}
                        />
                        <div>
                            <strong>Format Excel (.xlsx)</strong>
                        </div>
                    </label>
                </div>
            </PretModal>

            {/* IMPORT PRESTATION MODAL */}
            <PretModal
                open={importOpen}
                title="Importer une prestation"
                subtitle="Téléversez un fichier JSON (.json) ou Excel (.xlsx) préalablement exporté pour créer une nouvelle prestation."
                size="md"
                onClose={() => !importing && setImportOpen(false)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={importing}
                            onClick={() => setImportOpen(false)}
                        >
                            Annuler
                        </button>
                        <button
                            type="submit"
                            form="pret-import-prestation-form"
                            className="pret-btn"
                            disabled={importing || !importBundle}
                        >
                            <PretIcon name="upload" size={15} />{' '}
                            {importing ? 'Importation…' : 'Importer et créer la prestation'}
                        </button>
                    </>
                }
            >
                <form id="pret-import-prestation-form" onSubmit={handleConfirmImport} className="pret-stack">
                    <div className="pret-field">
                        <label htmlFor="pret-import-file">Fichier d’export (.json ou .xlsx) *</label>
                        <input
                            id="pret-import-file"
                            type="file"
                            accept=".json,.xlsx,.xls,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                            onChange={handleImportFileChange}
                        />
                    </div>

                    {importError && <div className="pret-alert danger">{importError}</div>}

                    {importBundle && (
                        <>
                            <div className="pret-note">
                                <strong>Contenu détecté ({importFileName}) :</strong>
                                <div className="pret-actions" style={{ marginTop: 8, gap: 6, flexWrap: 'wrap' }}>
                                    <span className="pret-badge">
                                        {importBundle.config?.amountRanges?.length ?? 0} plage(s)
                                    </span>
                                    <span className="pret-badge">
                                        {importBundle.config?.eligibilityRules?.length ?? 0} règle(s)
                                    </span>
                                    <span className="pret-badge">
                                        {importBundle.config?.requiredDocuments?.length ?? 0} pièce(s)
                                    </span>
                                    <span className="pret-badge">
                                        {importBundle.config?.frontSteps?.length ?? 0} étape(s) front
                                    </span>
                                    <span className="pret-badge pink">
                                        {importBundle.config?.workflowSteps?.length ?? 0} statut(s) workflow
                                    </span>
                                </div>
                            </div>

                            <div className="pret-formgrid">
                                <div className="pret-field">
                                    <label>Code unique *</label>
                                    <input
                                        value={importCode}
                                        onChange={(e) => setImportCode(e.target.value.toUpperCase())}
                                        maxLength={50}
                                        required
                                    />
                                </div>
                                <div className="pret-field">
                                    <label>Intitulé (Français) *</label>
                                    <input
                                        value={importLabel}
                                        onChange={(e) => setImportLabel(e.target.value)}
                                        maxLength={200}
                                        required
                                    />
                                </div>
                                <div className="pret-field full">
                                    <label>Structure métier responsable</label>
                                    <select
                                        value={importStructureCode}
                                        disabled={
                                            !isGlobalScope &&
                                            (access?.allowedStructureCodes?.length ?? 0) <= 1 &&
                                            Boolean(access?.structureCode)
                                        }
                                        onChange={(e) => setImportStructureCode(e.target.value)}
                                    >
                                        <option value="">— Non rattachée (transversale) —</option>
                                        {structures.map((st) => (
                                            <option key={st.code} value={st.code}>
                                                {st.label} ({st.code})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </>
                    )}
                </form>
            </PretModal>
        </div>
    );
};

export default PretPrestationsPage;
