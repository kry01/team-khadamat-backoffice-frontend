import React, { useCallback, useEffect, useState } from 'react';
import { extractPretError, pretReferentielApi } from '../../api/pret/pretApi';
import { PretArabicInput } from '../../components/pret/PretArabicInput';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretModal } from '../../components/pret/PretModal';
import { usePretToast } from '../../components/pret/PretToast';
import {
    nextIncrementedCode,
    preventNegativeKeyDown,
    sanitizeNonNegativeString,
} from '../../components/pret/pretInputUtils';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type {
    PretReferentielCatalog,
    PretReferentielItem,
    PretRuleTypeReferentiel,
    SavePretReferentielPayload,
} from '../../model/pret/pretTypes';

type ParamSection = 'rules' | 'structures' | 'echelles' | 'charges' | 'front-steps' | 'wf-roles' | 'rejections';
type SimpleListCode =
    | 'STRUCTURE_METIER'
    | 'ECHELLE'
    | 'CHARGE_TYPE'
    | 'FRONT_STEP_TYPE'
    | 'WORKFLOW_ROLE'
    | 'REJECTION_REASON';

interface EditModalState {
    mode: 'create' | 'edit';
    listCode: SavePretReferentielPayload['listCode'];
    parentCode?: string | null;
    id?: number;
    code: string;
    label: string;
    labelAr: string;
    active: boolean;
}

const PretParametersPage: React.FC = () => {
    const { hasPermission } = usePretAccess();
    const toast = usePretToast();
    const canWrite = hasPermission('configuration:write');

    const [section, setSection] = useState<ParamSection>('rules');
    const [catalog, setCatalog] = useState<PretReferentielCatalog | null>(null);
    const [selectedRuleCode, setSelectedRuleCode] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [modal, setModal] = useState<EditModalState | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<{
        id: number;
        label: string;
        isRuleType?: boolean;
    } | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = await pretReferentielApi.getCatalog();
            setCatalog(data);
            setSelectedRuleCode((cur) => {
                if (cur && data.eligibilityRuleTypes.some((r) => r.code === cur)) return cur;
                return data.eligibilityRuleTypes[0]?.code || null;
            });
        } catch (err) {
            toast.error('Chargement impossible', extractPretError(err));
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        load();
    }, [load]);

    const selectedRule: PretRuleTypeReferentiel | null =
        catalog?.eligibilityRuleTypes.find((r) => r.code === selectedRuleCode) ||
        catalog?.eligibilityRuleTypes[0] ||
        null;

    const openAddRuleType = () => {
        const autoCode = nextIncrementedCode(
            'REGLE_PERSO',
            (catalog?.eligibilityRuleTypes || []).map((r) => r.code)
        );
        setModal({
            mode: 'create',
            listCode: 'ELIGIBILITY_RULE_TYPE',
            code: autoCode,
            label: '',
            labelAr: '',
            active: true,
        });
    };

    const openEditRuleType = (rule: PretRuleTypeReferentiel) => {
        setModal({
            mode: 'edit',
            listCode: 'ELIGIBILITY_RULE_TYPE',
            id: rule.id,
            code: rule.code,
            label: rule.label,
            labelAr: rule.labelAr || '',
            active: rule.active,
        });
    };

    const openAddRuleValue = () => {
        if (!selectedRule) return;
        setModal({
            mode: 'create',
            listCode: 'ELIGIBILITY_RULE_VALUE',
            parentCode: selectedRule.code,
            code: '',
            label: '',
            labelAr: '',
            active: true,
        });
    };

    const openAddSimpleItem = (listCode: SimpleListCode) => {
        if (listCode === 'ECHELLE') {
            const maxNum = (catalog?.echelles || []).reduce((acc, item) => {
                const n = Number.parseInt(item.code, 10);
                return !Number.isNaN(n) && n > acc ? n : acc;
            }, 0);
            setModal({
                mode: 'create',
                listCode: 'ECHELLE',
                code: String(maxNum + 1),
                label: `Échelle ${maxNum + 1}`,
                labelAr: `السلم ${maxNum + 1}`,
                active: true,
            });
            return;
        }

        const prefixMap: Record<Exclude<SimpleListCode, 'ECHELLE'>, string> = {
            STRUCTURE_METIER: 'STRUCT',
            CHARGE_TYPE: 'FRAIS_PERSO',
            FRONT_STEP_TYPE: 'ETAPE_PERSO',
            WORKFLOW_ROLE: 'ROLE_WF',
            REJECTION_REASON: 'MOTIF',
        };
        const itemsMap: Record<Exclude<SimpleListCode, 'ECHELLE'>, PretReferentielItem[]> = {
            STRUCTURE_METIER: catalog?.structuresMetier || [],
            CHARGE_TYPE: catalog?.chargeTypes || [],
            FRONT_STEP_TYPE: catalog?.frontStepTypes || [],
            WORKFLOW_ROLE: catalog?.workflowRoles || [],
            REJECTION_REASON: catalog?.rejectionReasons || [],
        };
        const autoCode = nextIncrementedCode(
            prefixMap[listCode],
            itemsMap[listCode].map((i) => i.code)
        );
        setModal({
            mode: 'create',
            listCode,
            code: autoCode,
            label: '',
            labelAr: '',
            active: true,
        });
    };

    const openEditItem = (
        item: PretReferentielItem,
        listCode: 'ELIGIBILITY_RULE_VALUE' | SimpleListCode
    ) => {
        setModal({
            mode: 'edit',
            listCode,
            parentCode: item.parentCode,
            id: item.id,
            code: item.code,
            label: item.label,
            labelAr: item.labelAr || '',
            active: item.active,
        });
    };

    const handleSaveModal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!modal || saving) return;
        setSaving(true);
        try {
            if (modal.mode === 'create') {
                const created = await pretReferentielApi.create({
                    listCode: modal.listCode,
                    parentCode: modal.parentCode || undefined,
                    code: modal.code.trim() || undefined,
                    label: modal.label.trim(),
                    labelAr: modal.labelAr.trim() || undefined,
                    active: modal.active,
                });
                toast.success('Paramètre ajouté', `« ${created.label} » a été ajouté à la liste.`);
                if (modal.listCode === 'ELIGIBILITY_RULE_TYPE') {
                    setSelectedRuleCode(created.code);
                }
            } else if (modal.id) {
                const updated = await pretReferentielApi.update(modal.id, {
                    label: modal.label.trim(),
                    labelAr: modal.labelAr.trim() || undefined,
                    active: modal.active,
                });
                toast.success('Paramètre mis à jour', `« ${updated.label} » a été enregistré.`);
            }
            setModal(null);
            await load();
        } catch (err) {
            toast.error('Enregistrement refusé', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget || saving) return;
        setSaving(true);
        try {
            await pretReferentielApi.delete(deleteTarget.id);
            toast.info('Élément supprimé', `« ${deleteTarget.label} » a été retiré.`);
            setDeleteTarget(null);
            await load();
        } catch (err) {
            toast.error('Suppression refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const modalTitle = (() => {
        if (!modal) return '';
        const verb = modal.mode === 'create' ? 'Ajouter' : 'Modifier';
        switch (modal.listCode) {
            case 'ELIGIBILITY_RULE_TYPE':
                return `${verb} un type de règle de contrôle`;
            case 'ELIGIBILITY_RULE_VALUE':
                return `${verb} un seuil / valeur de référence`;
            case 'ECHELLE':
                return `${verb} une échelle administrative`;
            case 'CHARGE_TYPE':
                return `${verb} un type de frais / charge`;
            case 'FRONT_STEP_TYPE':
                return `${verb} un type d’étape Adhérent`;
            case 'WORKFLOW_ROLE':
                return `${verb} un rôle responsable du workflow`;
            case 'REJECTION_REASON':
                return `${verb} un motif de rejet`;
            case 'STRUCTURE_METIER':
                return `${verb} une structure métier`;
        }
    })();

    const isAutoCodeList =
        modal?.listCode === 'ELIGIBILITY_RULE_TYPE' ||
        modal?.listCode === 'STRUCTURE_METIER' ||
        modal?.listCode === 'CHARGE_TYPE' ||
        modal?.listCode === 'FRONT_STEP_TYPE' ||
        modal?.listCode === 'WORKFLOW_ROLE' ||
        modal?.listCode === 'REJECTION_REASON';

    const renderSimpleTable = (
        title: string,
        subtitle: string,
        addLabel: string,
        codeColHeader: string,
        listCode: SimpleListCode,
        items: PretReferentielItem[]
    ) => (
        <div className="pret-panel">
            <div className="pret-panel-head">
                <div>
                    <h3 className="pret-panel-title">
                        {title} ({items.length})
                    </h3>
                    <span className="pret-sub">{subtitle}</span>
                </div>
                {canWrite && (
                    <button type="button" className="pret-btn small" onClick={() => openAddSimpleItem(listCode)}>
                        <PretIcon name="plus" size={14} /> {addLabel}
                    </button>
                )}
            </div>
            <div className="pret-table-wrap">
                <div className="pret-table-scroll">
                    <table className="pret-table">
                        <thead>
                            <tr>
                                <th>{codeColHeader}</th>
                                <th>Libellé (FR)</th>
                                <th>Libellé (AR)</th>
                                <th>Statut</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <div className="pret-empty">
                                            <strong>Aucun élément configuré</strong>
                                            Cliquez sur « {addLabel} » pour ajouter une nouvelle option.
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                items.map((item) => (
                                    <tr key={item.id}>
                                        <td>
                                            <span className="pret-code">{item.code}</span>
                                        </td>
                                        <td>
                                            <strong>{item.label}</strong>
                                        </td>
                                        <td dir="rtl">{item.labelAr || '—'}</td>
                                        <td>
                                            <span className={`pret-badge ${item.active ? 'success' : 'danger'}`}>
                                                {item.active ? 'Actif' : 'Inactif'}
                                            </span>
                                        </td>
                                        <td>
                                            {canWrite && (
                                                <div className="pret-actions">
                                                    <button
                                                        type="button"
                                                        className="pret-btn small secondary"
                                                        onClick={() => openEditItem(item, listCode)}
                                                    >
                                                        <PretIcon name="edit" size={13} /> Modifier
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="pret-btn small ghost"
                                                        onClick={() =>
                                                            setDeleteTarget({ id: item.id, label: item.label })
                                                        }
                                                    >
                                                        <PretIcon name="trash" size={13} />
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <h2>Paramètres des listes de choix</h2>
                    <p>
                        Gérez ici l’ensemble des valeurs proposées dans les listes déroulantes du module : conditions
                        d’éligibilité et seuils liés, structures métier, échelles, types de frais, étapes adhérent,
                        rôles workflow et motifs de rejet.
                    </p>
                </div>
            </div>

            <div className="pret-spread">
                <div
                    className="pret-filter-tabs"
                    role="tablist"
                    aria-label="Listes de paramètres"
                    style={{ flexWrap: 'wrap' }}
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={section === 'rules'}
                        className={`pret-filter-tab${section === 'rules' ? ' active' : ''}`}
                        onClick={() => setSection('rules')}
                    >
                        <span>Éligibilité & Seuils</span>
                        <span className="pret-badge">{catalog?.eligibilityRuleTypes.length ?? 0}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={section === 'structures'}
                        className={`pret-filter-tab${section === 'structures' ? ' active' : ''}`}
                        onClick={() => setSection('structures')}
                    >
                        <span>Structures métier</span>
                        <span className="pret-badge">{catalog?.structuresMetier?.length ?? 0}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={section === 'echelles'}
                        className={`pret-filter-tab${section === 'echelles' ? ' active' : ''}`}
                        onClick={() => setSection('echelles')}
                    >
                        <span>Échelles</span>
                        <span className="pret-badge">{catalog?.echelles.length ?? 0}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={section === 'charges'}
                        className={`pret-filter-tab${section === 'charges' ? ' active' : ''}`}
                        onClick={() => setSection('charges')}
                    >
                        <span>Types de frais</span>
                        <span className="pret-badge">{catalog?.chargeTypes.length ?? 0}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={section === 'front-steps'}
                        className={`pret-filter-tab${section === 'front-steps' ? ' active' : ''}`}
                        onClick={() => setSection('front-steps')}
                    >
                        <span>Étapes Adhérent</span>
                        <span className="pret-badge">{catalog?.frontStepTypes?.length ?? 0}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={section === 'wf-roles'}
                        className={`pret-filter-tab${section === 'wf-roles' ? ' active' : ''}`}
                        onClick={() => setSection('wf-roles')}
                    >
                        <span>Rôles Workflow</span>
                        <span className="pret-badge">{catalog?.workflowRoles?.length ?? 0}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={section === 'rejections'}
                        className={`pret-filter-tab${section === 'rejections' ? ' active' : ''}`}
                        onClick={() => setSection('rejections')}
                    >
                        <span>Motifs de rejet</span>
                        <span className="pret-badge">{catalog?.rejectionReasons?.length ?? 0}</span>
                    </button>
                </div>
            </div>

            {loading || !catalog ? (
                <div className="pret-panel">Chargement des paramètres…</div>
            ) : (
                <>
                    {/* SECTION 1: ELIGIBILITY RULE TYPES <-> LINKED THRESHOLD VALUES */}
                    {section === 'rules' && (
                        <div className="pret-role-layout">
                            <div className="pret-role-sidebar pret-role-sidebar--scroll">
                                <div className="pret-spread pret-role-sidebar-head">
                                    <strong style={{ fontSize: 13.5, color: 'var(--fos-navy)' }}>
                                        Types de règle ({catalog.eligibilityRuleTypes.length})
                                    </strong>
                                    {canWrite && (
                                        <button type="button" className="pret-btn small" onClick={openAddRuleType}>
                                            <PretIcon name="plus" size={13} /> Ajouter
                                        </button>
                                    )}
                                </div>

                                <div className="pret-role-sidebar-list">
                                    {catalog.eligibilityRuleTypes.map((rt) => (
                                        <button
                                            key={rt.id}
                                            type="button"
                                            className={`pret-role-btn${selectedRule?.code === rt.code ? ' active' : ''}`}
                                            onClick={() => setSelectedRuleCode(rt.code)}
                                        >
                                            <div className="pret-spread" style={{ alignItems: 'flex-start' }}>
                                                <strong>{rt.label}</strong>
                                                {!rt.active && <span className="pret-badge danger">Inactif</span>}
                                            </div>
                                            {rt.labelAr && (
                                                <small dir="rtl" style={{ textAlign: 'right' }}>
                                                    {rt.labelAr}
                                                </small>
                                            )}
                                            <small>
                                                {rt.linkedValues.length} valeur{rt.linkedValues.length > 1 ? 's' : ''} de
                                                référence liée{rt.linkedValues.length > 1 ? 's' : ''}
                                            </small>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="pret-stack">
                                {selectedRule ? (
                                    <div className="pret-panel">
                                        <div className="pret-panel-head">
                                            <div>
                                                <h3 className="pret-panel-title">{selectedRule.label}</h3>
                                                {selectedRule.labelAr && (
                                                    <span className="pret-sub">{selectedRule.labelAr}</span>
                                                )}
                                            </div>
                                            {canWrite && (
                                                <div className="pret-actions">
                                                    <button
                                                        type="button"
                                                        className="pret-btn small secondary"
                                                        onClick={() => openEditRuleType(selectedRule)}
                                                    >
                                                        <PretIcon name="edit" size={13} /> Modifier la règle
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="pret-btn small ghost"
                                                        onClick={() =>
                                                            setDeleteTarget({
                                                                id: selectedRule.id,
                                                                label: selectedRule.label,
                                                                isRuleType: true,
                                                            })
                                                        }
                                                    >
                                                        <PretIcon name="trash" size={13} />
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        <div className="pret-note" style={{ marginBottom: 16 }}>
                                            Lorsque le gestionnaire sélectionne{' '}
                                            <strong>« {selectedRule.label} »</strong> dans le champ{' '}
                                            <em>Type de règle de contrôle</em> d’une prestation ou d’un type, la liste{' '}
                                            <em>Seuil / Valeur de référence</em> propose automatiquement les valeurs
                                            ci-dessous.
                                        </div>

                                        <div className="pret-spread" style={{ marginBottom: 12 }}>
                                            <h4 className="pret-section-title">
                                                Seuils / Valeurs de référence liés ({selectedRule.linkedValues.length})
                                            </h4>
                                            {canWrite && (
                                                <button
                                                    type="button"
                                                    className="pret-btn small"
                                                    onClick={openAddRuleValue}
                                                >
                                                    <PretIcon name="plus" size={14} /> Ajouter une valeur liée
                                                </button>
                                            )}
                                        </div>

                                        <div className="pret-table-wrap">
                                            <div className="pret-table-scroll">
                                                <table className="pret-table">
                                                    <thead>
                                                        <tr>
                                                            <th>Valeur</th>
                                                            <th>Libellé affiché (FR)</th>
                                                            <th>Libellé affiché (AR)</th>
                                                            <th>Statut</th>
                                                            <th>Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {selectedRule.linkedValues.length === 0 ? (
                                                            <tr>
                                                                <td colSpan={5}>
                                                                    <div className="pret-empty">
                                                                        <strong>Aucune valeur de référence liée</strong>
                                                                        Ajoutez au moins une valeur afin qu’elle
                                                                        apparaisse automatiquement dans la liste
                                                                        déroulante.
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        ) : (
                                                            selectedRule.linkedValues.map((val) => (
                                                                <tr key={val.id}>
                                                                    <td>
                                                                        <span className="pret-code">{val.code}</span>
                                                                    </td>
                                                                    <td>
                                                                        <strong>{val.label}</strong>
                                                                    </td>
                                                                    <td dir="rtl">{val.labelAr || '—'}</td>
                                                                    <td>
                                                                        <span
                                                                            className={`pret-badge ${
                                                                                val.active ? 'success' : 'danger'
                                                                            }`}
                                                                        >
                                                                            {val.active ? 'Actif' : 'Inactif'}
                                                                        </span>
                                                                    </td>
                                                                    <td>
                                                                        {canWrite && (
                                                                            <div className="pret-actions">
                                                                                <button
                                                                                    type="button"
                                                                                    className="pret-btn small secondary"
                                                                                    onClick={() =>
                                                                                        openEditItem(
                                                                                            val,
                                                                                            'ELIGIBILITY_RULE_VALUE'
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    <PretIcon name="edit" size={13} />{' '}
                                                                                    Modifier
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    className="pret-btn small ghost"
                                                                                    onClick={() =>
                                                                                        setDeleteTarget({
                                                                                            id: val.id,
                                                                                            label: val.label,
                                                                                        })
                                                                                    }
                                                                                >
                                                                                    <PretIcon name="trash" size={13} />
                                                                                </button>
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            ))
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="pret-panel">
                                        <div className="pret-empty">
                                            <strong>Aucun type de règle configuré</strong>
                                            Cliquez sur « Ajouter » pour créer le premier type de règle de contrôle.
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {section === 'structures' &&
                        renderSimpleTable(
                            'Structures métier',
                            'Entités ou divisions chargées du traitement des prestations et dossiers. Chaque prestation et gestionnaire métier peut être rattaché à une structure.',
                            'Ajouter une structure',
                            'Code',
                            'STRUCTURE_METIER',
                            catalog.structuresMetier || []
                        )}

                    {section === 'echelles' &&
                        renderSimpleTable(
                            'Échelles administratives',
                            'Ces valeurs alimentent les listes « Échelle min », « Échelle max » et la fiche Adhérent.',
                            'Ajouter une échelle',
                            'Niveau',
                            'ECHELLE',
                            catalog.echelles || []
                        )}

                    {section === 'charges' &&
                        renderSimpleTable(
                            'Types de frais & charges',
                            'Ces valeurs alimentent la liste « Type de charge » dans l’onglet Frais & Assurance.',
                            'Ajouter un type de frais',
                            'Code',
                            'CHARGE_TYPE',
                            catalog.chargeTypes || []
                        )}

                    {section === 'front-steps' &&
                        renderSimpleTable(
                            'Types d’étapes Adhérent (Front)',
                            'Ces valeurs alimentent la liste « Type d’étape » dans le parcours Adhérent.',
                            'Ajouter un type d’étape',
                            'Code',
                            'FRONT_STEP_TYPE',
                            catalog.frontStepTypes || []
                        )}

                    {section === 'wf-roles' &&
                        renderSimpleTable(
                            'Rôles responsables du workflow',
                            'Ces valeurs alimentent la liste « Responsable de l’étape » dans le Workflow Unifié.',
                            'Ajouter un rôle workflow',
                            'Code',
                            'WORKFLOW_ROLE',
                            catalog.workflowRoles || []
                        )}

                    {section === 'rejections' &&
                        renderSimpleTable(
                            'Motifs standards de rejet',
                            'Motifs proposés aux gestionnaires lors d’une décision de rejet ou de retour dossier.',
                            'Ajouter un motif de rejet',
                            'Code',
                            'REJECTION_REASON',
                            catalog.rejectionReasons || []
                        )}
                </>
            )}

            {/* CREATE / EDIT MODAL */}
            <PretModal
                open={Boolean(modal)}
                title={modalTitle}
                subtitle={
                    modal?.listCode === 'ELIGIBILITY_RULE_VALUE' && selectedRule
                        ? `Associé à la règle : ${selectedRule.label}`
                        : undefined
                }
                size="md"
                onClose={() => !saving && setModal(null)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={saving}
                            onClick={() => setModal(null)}
                        >
                            Annuler
                        </button>
                        <button type="submit" form="pret-ref-form" className="pret-btn" disabled={saving}>
                            <PretIcon name="check" size={15} /> {saving ? 'Enregistrement…' : 'Enregistrer'}
                        </button>
                    </>
                }
            >
                {modal && (
                    <form id="pret-ref-form" onSubmit={handleSaveModal}>
                        <div className="pret-formgrid">
                            <div className="pret-field">
                                <label>
                                    {modal.listCode === 'ECHELLE'
                                        ? 'Numéro de niveau *'
                                        : modal.listCode === 'ELIGIBILITY_RULE_VALUE'
                                        ? 'Valeur de référence *'
                                        : 'Code (attribué automatiquement)'}
                                </label>
                                {modal.listCode === 'ECHELLE' ? (
                                    <input
                                        type="number"
                                        min={1}
                                        value={modal.code}
                                        disabled={modal.mode === 'edit'}
                                        onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                        onChange={(e) =>
                                            setModal({
                                                ...modal,
                                                code: sanitizeNonNegativeString(e.target.value, false),
                                            })
                                        }
                                        required
                                    />
                                ) : (
                                    <input
                                        value={modal.code}
                                        disabled={isAutoCodeList || modal.mode === 'edit'}
                                        placeholder={
                                            modal.listCode === 'ELIGIBILITY_RULE_VALUE'
                                                ? 'ex: 6, 5000, ACTIVE…'
                                                : undefined
                                        }
                                        onChange={(e) => setModal({ ...modal, code: e.target.value })}
                                        required
                                    />
                                )}
                            </div>
                            <div className="pret-field" style={{ justifyContent: 'flex-end' }}>
                                <label className="pret-check" style={{ marginBottom: 8 }}>
                                    <input
                                        type="checkbox"
                                        checked={modal.active}
                                        onChange={(e) => setModal({ ...modal, active: e.target.checked })}
                                    />
                                    <span>Actif (proposé dans les listes)</span>
                                </label>
                            </div>
                            <div className="pret-field full">
                                <label>Libellé affiché (Français) *</label>
                                <input
                                    value={modal.label}
                                    maxLength={220}
                                    onChange={(e) => setModal({ ...modal, label: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="pret-field full">
                                <label>Libellé affiché (Arabe)</label>
                                <PretArabicInput
                                    value={modal.labelAr}
                                    maxLength={220}
                                    onChange={(v) => setModal({ ...modal, labelAr: v })}
                                />
                            </div>
                        </div>
                    </form>
                )}
            </PretModal>

            <PretConfirmDialog
                open={Boolean(deleteTarget)}
                title="Supprimer cet élément ?"
                message={
                    deleteTarget?.isRuleType
                        ? `Voulez-vous supprimer le type de règle « ${deleteTarget.label} » ainsi que toutes ses valeurs de référence liées ?`
                        : `Voulez-vous supprimer « ${deleteTarget?.label} » de la liste ?`
                }
                confirmLabel="Supprimer"
                kind="danger"
                pending={saving}
                onCancel={() => setDeleteTarget(null)}
                onConfirm={handleConfirmDelete}
            />
        </div>
    );
};

export default PretParametersPage;
