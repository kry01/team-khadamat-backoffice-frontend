import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractPretError, pretPrestationApi, pretReferentielApi, pretTypeApi } from '../../api/pret/pretApi';
import { PretArabicInput, PretArabicTextArea } from '../../components/pret/PretArabicInput';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretModal } from '../../components/pret/PretModal';
import { usePretToast } from '../../components/pret/PretToast';
import { parseNonNegativeInt, preventNegativeKeyDown } from '../../components/pret/pretInputUtils';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type {
    PretPrestationItem,
    PretReferentielItem,
    PretTypePrestation,
    SavePretPrestationPayload,
} from '../../model/pret/pretTypes';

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
};

const PretPrestationsPage: React.FC = () => {
    const { access, hasPermission } = usePretAccess();
    const toast = usePretToast();
    const navigate = useNavigate();
    const canWrite = hasPermission('configuration:write');
    const isGlobalScope =
        !access || access.profil === 'ADMIN' || (access.profil === 'DAF' && !access.structureCode);

    const [types, setTypes] = useState<PretTypePrestation[]>([]);
    const [prestations, setPrestations] = useState<PretPrestationItem[]>([]);
    const [structures, setStructures] = useState<PretReferentielItem[]>([]);
    const [structureFilter, setStructureFilter] = useState('all');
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

    const selectedType = types.find((t) => t.id === form.templateTypeId) || null;
    const visiblePrestations = prestations.filter((p) => {
        if (structureFilter === 'all') return true;
        if (structureFilter === '__NONE__') return !p.structureCode;
        return p.structureCode === structureFilter;
    });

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
                    <p>
                        Choisissez un modèle (type template) lors de la création pour pré-remplir la configuration
                        initiale. Rattachez chaque prestation à la structure métier chargée de son traitement.
                    </p>
                </div>
                <div className="pret-actions">
                    <Link to="/backoffice/pret/types" className="pret-btn secondary">
                        <PretIcon name="tag" size={15} /> Modèles ({types.length})
                    </Link>
                    {canWrite && (
                        <button type="button" className="pret-btn" onClick={openCreate}>
                            <PretIcon name="plus" size={15} /> Nouvelle prestation Prêt
                        </button>
                    )}
                </div>
            </div>

            <div className="pret-table-wrap">
                {isGlobalScope && structures.length > 0 && (
                    <div className="pret-toolbar">
                        <div className="pret-field" style={{ minWidth: 260 }}>
                            <label>Filtrer par structure métier</label>
                            <select value={structureFilter} onChange={(e) => setStructureFilter(e.target.value)}>
                                <option value="all">Toutes les structures ({prestations.length})</option>
                                <option value="__NONE__">Non rattachées</option>
                                {structures.map((st) => (
                                    <option key={st.code} value={st.code}>
                                        {st.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                )}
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
                                            {structureFilter !== 'all'
                                                ? 'Aucune prestation n’est rattachée à cette structure métier.'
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
                                                <strong>{p.label}</strong>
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
                                        <td>
                                            <div className="pret-actions">
                                                <button
                                                    type="button"
                                                    className="pret-btn small navy"
                                                    onClick={() =>
                                                        navigate(
                                                            p.versions[0]
                                                                ? `/backoffice/pret/prestations/versions/${p.versions[0].id}`
                                                                : `/backoffice/pret/prestations/${p.id}`
                                                        )
                                                    }
                                                >
                                                    <PretIcon name="settings" size={13} /> Configurer
                                                </button>
                                                {canWrite && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            className="pret-btn small secondary"
                                                            onClick={() => openCreateVersion(p)}
                                                        >
                                                            <PretIcon name="plus" size={13} /> Version
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="pret-btn small secondary"
                                                            title="Modifier les informations de la prestation"
                                                            onClick={() => openEdit(p)}
                                                        >
                                                            <PretIcon name="edit" size={13} />
                                                        </button>
                                                        {(() => {
                                                            const hasPublishedVersion = p.versions.some(
                                                                (v) => v.status === 'PUBLIEE' || v.status === 'CLOTUREE'
                                                            );
                                                            const demandesCount = p.demandesCount ?? 0;
                                                            const isDeletable =
                                                                p.deletable !== undefined
                                                                    ? p.deletable
                                                                    : !hasPublishedVersion && demandesCount === 0;
                                                            const deleteBlockedReason =
                                                                demandesCount > 0
                                                                    ? `Suppression refusée : ${demandesCount} demande(s) existent pour cette prestation. Utilisez « Masquer » à la place.`
                                                                    : 'Suppression refusée : une version a déjà été publiée. Utilisez « Masquer » à la place.';

                                                            if (isDeletable) {
                                                                return (
                                                                    <button
                                                                        type="button"
                                                                        className="pret-btn small ghost"
                                                                        title="Supprimer définitivement cette prestation"
                                                                        onClick={() => setDeleteTarget(p)}
                                                                    >
                                                                        <PretIcon name="trash" size={13} />
                                                                    </button>
                                                                );
                                                            }

                                                            return (
                                                                <button
                                                                    type="button"
                                                                    className="pret-btn small ghost"
                                                                    disabled
                                                                    title={deleteBlockedReason}
                                                                    style={{ opacity: 0.45, cursor: 'not-allowed' }}
                                                                >
                                                                    <PretIcon name="trash" size={13} />
                                                                </button>
                                                            );
                                                        })()}
                                                    </>
                                                )}
                                            </div>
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
                            <label>Code unique (ex: PRET_SOCIAL, PRET_AFFECTE) *</label>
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
                                disabled={!isGlobalScope && Boolean(access?.structureCode)}
                                onChange={(e) => setForm({ ...form, structureCode: e.target.value })}
                            >
                                <option value="">— Non rattachée (transversale) —</option>
                                {structures.map((st) => (
                                    <option key={st.code} value={st.code}>
                                        {st.label} ({st.code})
                                    </option>
                                ))}
                                {form.structureCode && !structures.some((st) => st.code === form.structureCode) && (
                                    <option value={form.structureCode}>
                                        {editing?.structureLabel || form.structureCode}
                                    </option>
                                )}
                            </select>
                            <small style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                                {!isGlobalScope && access?.structureCode
                                    ? 'Rattachée automatiquement à votre structure métier.'
                                    : 'Seuls les gestionnaires rattachés à cette structure (et les administrateurs / DAF) pourront consulter et traiter cette prestation et ses dossiers.'}
                            </small>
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
        </div>
    );
};

export default PretPrestationsPage;
