import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractPretError, pretPrestationApi, pretTypeApi } from '../../api/pret/pretApi';
import { PretArabicInput, PretArabicTextArea } from '../../components/pret/PretArabicInput';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretModal } from '../../components/pret/PretModal';
import { usePretToast } from '../../components/pret/PretToast';
import { parseNonNegativeInt, preventNegativeKeyDown } from '../../components/pret/pretInputUtils';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type {
    PretPrestationItem,
    PretTypePrestation,
    SavePretPrestationPayload,
} from '../../model/pret/pretTypes';

const EMPTY_FORM: SavePretPrestationPayload = {
    typeId: 0,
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
    applyNewTypeConfig: false,
};

const PretPrestationsPage: React.FC = () => {
    const { hasPermission } = usePretAccess();
    const toast = usePretToast();
    const navigate = useNavigate();
    const canWrite = hasPermission('configuration:write');

    const [types, setTypes] = useState<PretTypePrestation[]>([]);
    const [prestations, setPrestations] = useState<PretPrestationItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<PretPrestationItem | null>(null);
    const [form, setForm] = useState<SavePretPrestationPayload>(EMPTY_FORM);
    const [typeChangeConfirmOpen, setTypeChangeConfirmOpen] = useState(false);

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
            const [typeList, prodList] = await Promise.all([pretTypeApi.list(), pretPrestationApi.list()]);
            setTypes(typeList);
            setPrestations(prodList);
        } catch (err) {
            toast.error('Erreur de chargement', extractPretError(err));
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        load();
    }, [load]);

    const activeTypes = types.filter((t) => !t.archived);

    const openCreate = () => {
        if (activeTypes.length === 0) {
            toast.warning(
                'Aucun type de prestation actif',
                'Créez ou restaurez d’abord au moins un type de prestation dans « Types de prestation ».'
            );
            navigate('/backoffice/pret/types');
            return;
        }
        const firstType = activeTypes[0];
        setEditing(null);
        setForm({
            ...EMPTY_FORM,
            typeId: firstType.id,
            icon: firstType.icon || 'wallet',
            description: firstType.description || '',
            displayOrder: prestations.length + 1,
            applyNewTypeConfig: false,
        });
        setModalOpen(true);
    };

    const openEdit = (item: PretPrestationItem) => {
        setEditing(item);
        setForm({
            typeId: item.typeId,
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
            applyNewTypeConfig: false,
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

    const executeSavePrestation = async () => {
        if (saving) return;
        setSaving(true);
        try {
            if (editing) {
                const updated = await pretPrestationApi.update(editing.id, form);
                toast.success('Prestation mise à jour', `« ${updated.label} » a été enregistrée.`);
                if (updated.autoArchivedTypeLabel) {
                    toast.info(
                        'Ancien type archivé automatiquement',
                        `Le type « ${updated.autoArchivedTypeLabel} » n’a plus aucune prestation rattachée et a été archivé.`
                    );
                }
                setTypeChangeConfirmOpen(false);
                setModalOpen(false);
                await load();
            } else {
                const created = await pretPrestationApi.create(form);
                const firstVer = created.versions[0];
                toast.success(
                    'Prestation créée avec héritage',
                    `« ${created.label} » a hérité toute la configuration de « ${created.typeLabel} ». Vous pouvez maintenant la personnaliser librement.`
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

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;
        if (editing && form.typeId !== editing.typeId) {
            setTypeChangeConfirmOpen(true);
            return;
        }
        await executeSavePrestation();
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

    const selectedType = types.find((t) => t.id === form.typeId) || null;
    const oldType = editing ? types.find((t) => t.id === editing.typeId) || null : null;
    const isChangingType = Boolean(editing && form.typeId !== editing.typeId);
    const willAutoArchiveOldType = Boolean(isChangingType && oldType && oldType.linkedPrestationsCount === 1);

    // Dropdown choices: active types only (plus current editing type if somehow archived)
    const selectableTypes = editing
        ? types.filter((t) => !t.archived || t.id === editing.typeId)
        : activeTypes;

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <h2>Prestations Prêt & versions</h2>
                    <p>
                        Choisissez un type de prestation lors de la création pour hériter automatiquement de toute sa
                        configuration, puis cliquez sur une version pour personnaliser ses paramètres librement.
                    </p>
                </div>
                <div className="pret-actions">
                    <Link to="/backoffice/pret/types" className="pret-btn secondary">
                        <PretIcon name="tag" size={15} /> Types actifs ({activeTypes.length})
                    </Link>
                    {canWrite && (
                        <button type="button" className="pret-btn" onClick={openCreate}>
                            <PretIcon name="plus" size={15} /> Nouvelle prestation Prêt
                        </button>
                    )}
                </div>
            </div>

            {activeTypes.length === 0 && !loading && (
                <div className="pret-note warning">
                    Aucun type de prestation actif n’est disponible. Créez ou restaurez un type dans{' '}
                    <Link to="/backoffice/pret/types">Types de prestation</Link>.
                </div>
            )}

            <div className="pret-table-wrap">
                <div className="pret-table-scroll">
                    <table className="pret-table">
                        <thead>
                            <tr>
                                <th>Code & Intitulé</th>
                                <th>Type rattaché</th>
                                <th>Versions (cliquer pour paramétrer)</th>
                                <th>Visibilité</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {prestations.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <div className="pret-empty">
                                            <strong>
                                                {loading
                                                    ? 'Chargement du catalogue…'
                                                    : 'Aucune prestation configurée'}
                                            </strong>
                                            Cliquez sur « Nouvelle prestation Prêt » pour créer une prestation à partir
                                            d’un type existant.
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                prestations.map((p) => (
                                    <tr key={p.id}>
                                        <td>
                                            <strong>{p.label}</strong> <span className="pret-code">{p.code}</span>{' '}
                                            {(() => {
                                                const nat = (p.versions[0]?.nature || 'PRET').toUpperCase();
                                                return (
                                                    <span
                                                        className={`pret-badge ${
                                                            nat === 'DON'
                                                                ? 'success'
                                                                : nat === 'PRET_DON'
                                                                ? 'pink'
                                                                : 'navy'
                                                        }`}
                                                    >
                                                        {nat === 'DON'
                                                            ? 'Don'
                                                            : nat === 'PRET_DON'
                                                            ? 'Prêt / Don'
                                                            : 'Prêt'}
                                                    </span>
                                                );
                                            })()}
                                            {p.labelAr && <span className="pret-sub">{p.labelAr}</span>}
                                            {p.tagline && <span className="pret-sub">{p.tagline}</span>}
                                        </td>
                                        <td>
                                            <Link
                                                to={`/backoffice/pret/types/${p.typeId}`}
                                                style={{ textDecoration: 'none' }}
                                            >
                                                <span className="pret-badge">{p.typeLabel}</span>
                                            </Link>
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
                                                            className={`pret-badge ${
                                                                v.status === 'PUBLIEE'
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
                                            <span className={`pret-badge ${p.active ? 'success' : 'danger'}`}>
                                                {p.active ? 'Actif' : 'Masqué'}
                                            </span>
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
                                                            title="Modifier les informations ou changer de type"
                                                            onClick={() => openEdit(p)}
                                                        >
                                                            <PretIcon name="edit" size={13} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="pret-btn small ghost"
                                                            onClick={() => setToggleTarget(p)}
                                                        >
                                                            {p.active ? 'Masquer' : 'Activer'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="pret-btn small ghost"
                                                            onClick={() => setDeleteTarget(p)}
                                                        >
                                                            <PretIcon name="trash" size={13} />
                                                        </button>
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
                        ? 'Modifiez les informations générales ou réaffectez cette prestation à un autre type.'
                        : 'Sélectionnez le type de prestation : toute sa configuration sera automatiquement héritée dans la version initiale.'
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
                        <div className="pret-field">
                            <label>Type de prestation *</label>
                            <select
                                value={form.typeId}
                                onChange={(e) => {
                                    const nextId = Number(e.target.value);
                                    const picked = types.find((t) => t.id === nextId);
                                    setForm({
                                        ...form,
                                        typeId: nextId,
                                        icon: !editing && picked?.icon ? picked.icon : form.icon,
                                        applyNewTypeConfig: false,
                                    });
                                }}
                                required
                            >
                                {selectableTypes.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.label} ({t.code})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="pret-field">
                            <label>Code unique (ex: PRET_SOCIAL, PRET_AFFECTE) *</label>
                            <input
                                value={form.code}
                                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                                maxLength={50}
                                required
                            />
                        </div>
                    </div>

                    {/* Choice when reassigning an existing prestation to a DIFFERENT Type */}
                    {isChangingType && selectedType && (
                        <div className="pret-stack" style={{ gap: 10 }}>
                            <div className="pret-note">
                                <strong>
                                    Changement de type : « {editing?.typeLabel} » → « {selectedType.label} »
                                </strong>
                                <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>
                                    <label
                                        className={`pret-radio-card${!form.applyNewTypeConfig ? ' selected' : ''}`}
                                    >
                                        <input
                                            type="radio"
                                            name="applyNewTypeConfig"
                                            checked={!form.applyNewTypeConfig}
                                            onChange={() => setForm({ ...form, applyNewTypeConfig: false })}
                                        />
                                        <div>
                                            <strong>Conserver les paramètres actuels de cette prestation</strong>
                                            <small>
                                                Seul le rattachement au nouveau type est mis à jour ; vos montants,
                                                règles, pièces et workflow actuels restent intacts.
                                            </small>
                                        </div>
                                    </label>
                                    <label
                                        className={`pret-radio-card${form.applyNewTypeConfig ? ' selected' : ''}`}
                                    >
                                        <input
                                            type="radio"
                                            name="applyNewTypeConfig"
                                            checked={Boolean(form.applyNewTypeConfig)}
                                            onChange={() => setForm({ ...form, applyNewTypeConfig: true })}
                                        />
                                        <div>
                                            <strong>
                                                Remplacer par la configuration du type « {selectedType.label} »
                                            </strong>
                                            <small>
                                                Applique les {selectedType.frontStepsCount} étape(s) adhérent,{' '}
                                                {selectedType.workflowStepsCount} statut(s) workflow et{' '}
                                                {selectedType.rulesCount} condition(s) du nouveau type sur cette
                                                prestation.
                                            </small>
                                        </div>
                                    </label>
                                </div>
                            </div>

                            {willAutoArchiveOldType && oldType && (
                                <div className="pret-note warning">
                                    <strong>Archivage automatique de l’ancien type :</strong> « {editing?.label} » est
                                    la dernière prestation rattachée au type <strong>« {oldType.label} »</strong>. En
                                    confirmant ce changement, le type <strong>« {oldType.label} »</strong> sera
                                    automatiquement archivé.
                                </div>
                            )}
                        </div>
                    )}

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
                        </div>
                    </div>
                </form>
            </PretModal>

            {/* CONFIRMATION DIALOG WHEN CHANGING A PRESTATION'S TYPE */}
            <PretConfirmDialog
                open={typeChangeConfirmOpen}
                title="Confirmer le changement de type de prestation ?"
                message={
                    `Vous allez déplacer « ${editing?.label} » du type « ${editing?.typeLabel} » vers « ${selectedType?.label} » ` +
                    (form.applyNewTypeConfig
                        ? 'en remplaçant ses paramètres actuels par la configuration du nouveau type.'
                        : 'tout en conservant ses paramètres actuels.') +
                    (willAutoArchiveOldType && oldType
                        ? ` De plus, comme il s’agissait de la dernière prestation rattachée à « ${oldType.label} », ce dernier sera automatiquement archivé.`
                        : '')
                }
                confirmLabel="Confirmer le changement"
                kind={form.applyNewTypeConfig || willAutoArchiveOldType ? 'warning' : 'info'}
                pending={saving}
                onCancel={() => setTypeChangeConfirmOpen(false)}
                onConfirm={executeSavePrestation}
            />

            {/* CREATE NEW VERSION MODAL */}
            <PretModal
                open={Boolean(versionModalTarget)}
                title={`Nouvelle version — ${versionModalTarget?.label || ''}`}
                subtitle="Créez une nouvelle campagne brouillon en clonant une version existante ou en repartant du type de prestation."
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
                                <option value="">
                                    Modèle du type « {versionModalTarget?.typeLabel} » (héritage frais)
                                </option>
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
