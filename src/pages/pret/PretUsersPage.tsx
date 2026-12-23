import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { extractPretError, pretReferentielApi, pretRoleApi, pretUserApi } from '../../api/pret/pretApi';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretModal } from '../../components/pret/PretModal';
import { usePretToast } from '../../components/pret/PretToast';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type {
    CreatePretUserPayload,
    PretProfil,
    PretReferentielItem,
    PretRoleItem,
    PretUserItem,
    UpdatePretUserPayload,
} from '../../model/pret/pretTypes';

const PROFILS: { value: PretProfil; label: string }[] = [
    { value: 'ADMIN', label: 'ADMIN — Administrateur' },
    { value: 'DPS', label: 'DPS — Direction Prestations Sociales (Métier)' },
    { value: 'DAF', label: 'DAF — Direction Administrative et Financière' },
    { value: 'CONSULTATION', label: 'CONSULTATION — Consultation' },
];

const NIVEAUX_INTERVENTION: { value: string; label: string }[] = [
    { value: '', label: 'Non applicable (selon profil / rôle)' },
    { value: '1', label: 'Niveau 1 — Instruction & validation individuelle' },
    { value: '2', label: 'Niveau 2 — Supervision & transmission à la DAF' },
];

const EMPTY_CREATE: CreatePretUserPayload = {
    matricule: '',
    nom: '',
    prenom: '',
    username: '',
    password: '',
    email: '',
    profil: 'DPS',
    structureCode: '',
    niveauIntervention: 1,
    roleIds: [],
};

const PretUsersPage: React.FC = () => {
    const { hasPermission, refreshAccess } = usePretAccess();
    const toast = usePretToast();
    const canWrite = hasPermission('users:write');
    const canSeeRoles = hasPermission('roles:read');

    const [users, setUsers] = useState<PretUserItem[]>([]);
    const [roles, setRoles] = useState<PretRoleItem[]>([]);
    const [structures, setStructures] = useState<PretReferentielItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [searchInput, setSearchInput] = useState('');
    const [query, setQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [structureFilter, setStructureFilter] = useState('all');

    const [createOpen, setCreateOpen] = useState(false);
    const [createForm, setCreateForm] = useState<CreatePretUserPayload>(EMPTY_CREATE);

    const [editTarget, setEditTarget] = useState<PretUserItem | null>(null);
    const [editForm, setEditForm] = useState<UpdatePretUserPayload>({
        nom: '',
        prenom: '',
        email: '',
        profil: 'DPS',
        structureCode: '',
        niveauIntervention: null,
        roleIds: [],
    });

    const [resetTarget, setResetTarget] = useState<PretUserItem | null>(null);
    const [newPassword, setNewPassword] = useState('');
    const [toggleTarget, setToggleTarget] = useState<PretUserItem | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [userList, roleList, structList] = await Promise.all([
                pretUserApi.list(query, statusFilter),
                pretRoleApi.listAssignable(),
                pretReferentielApi.listStructures().catch(() => [] as PretReferentielItem[]),
            ]);
            setUsers(userList);
            setRoles(roleList);
            setStructures(structList);
        } catch (err) {
            toast.error('Erreur de chargement', extractPretError(err));
        } finally {
            setLoading(false);
        }
    }, [query, statusFilter, toast]);

    useEffect(() => {
        load();
    }, [load]);

    const toggleRoleId = (current: number[], roleId: number): number[] =>
        current.includes(roleId) ? current.filter((id) => id !== roleId) : [...current, roleId];

    const defaultRoleIdForProfil = (profil: PretProfil): number[] => {
        const targetCode = profil === 'DPS' ? 'METIER' : profil;
        const match = roles.find((r) => r.code.toUpperCase() === targetCode);
        return match ? [match.id] : [];
    };

    const openCreate = () => {
        setCreateForm({
            ...EMPTY_CREATE,
            structureCode: structures[0]?.code || '',
            niveauIntervention: 1,
            roleIds: defaultRoleIdForProfil('DPS'),
        });
        setCreateOpen(true);
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;
        if (createForm.roleIds.length === 0) {
            toast.warning('Rôle requis', 'Veuillez sélectionner au moins un rôle pour cet utilisateur.');
            return;
        }
        setSaving(true);
        try {
            const payload: CreatePretUserPayload = {
                ...createForm,
                structureCode: createForm.structureCode?.trim() || null,
                niveauIntervention: createForm.niveauIntervention ?? null,
            };
            const created = await pretUserApi.create(payload);
            toast.success(
                'Utilisateur créé',
                `Le compte « ${created.username} » (${created.roleNames.join(', ')}) est prêt à se connecter.`
            );
            setCreateOpen(false);
            setCreateForm(EMPTY_CREATE);
            await load();
        } catch (err) {
            toast.error('Création refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const openEdit = (u: PretUserItem) => {
        setEditTarget(u);
        setEditForm({
            nom: u.nom,
            prenom: u.prenom,
            email: u.email || '',
            profil: u.profil,
            structureCode: u.structureCode || '',
            niveauIntervention: u.niveauIntervention ?? null,
            roleIds: u.roleIds || [],
        });
    };

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editTarget || saving) return;
        if (editForm.roleIds.length === 0) {
            toast.warning('Rôle requis', 'Veuillez attribuer au moins un rôle à cet utilisateur.');
            return;
        }
        setSaving(true);
        try {
            const payload: UpdatePretUserPayload = {
                ...editForm,
                structureCode: editForm.structureCode?.trim() || null,
                niveauIntervention: editForm.niveauIntervention ?? null,
            };
            const updated = await pretUserApi.update(editTarget.id, payload);
            toast.success('Compte mis à jour', `Les modifications pour « ${updated.displayName} » ont été enregistrées.`);
            setEditTarget(null);
            await load();
            await refreshAccess();
        } catch (err) {
            toast.error('Mise à jour refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const handleResetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!resetTarget || saving) return;
        setSaving(true);
        try {
            await pretUserApi.resetPassword(resetTarget.id, newPassword);
            toast.success('Mot de passe réinitialisé', `Le mot de passe de « ${resetTarget.username} » a été modifié.`);
            setResetTarget(null);
            setNewPassword('');
        } catch (err) {
            toast.error('Réinitialisation refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const confirmToggle = async () => {
        if (!toggleTarget || saving) return;
        setSaving(true);
        try {
            const updated = toggleTarget.actif
                ? await pretUserApi.deactivate(toggleTarget.id)
                : await pretUserApi.activate(toggleTarget.id);
            toast.info(
                updated.actif ? 'Compte réactivé' : 'Compte désactivé',
                `Le compte « ${updated.username} » est désormais ${updated.actif ? 'actif' : 'désactivé'}.`
            );
            setToggleTarget(null);
            await load();
        } catch (err) {
            toast.error('Action impossible', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const renderRoleSelector = (selectedIds: number[], onToggle: (id: number) => void) => (
        <div className="pret-field full">
            <label>Rôles attribués ({selectedIds.length} sélectionné{selectedIds.length > 1 ? 's' : ''}) *</label>
            <div className="pret-role-checks">
                {roles.map((r) => {
                    const checked = selectedIds.includes(r.id);
                    return (
                        <label key={r.id} className={`pret-role-check-card${checked ? ' checked' : ''}`}>
                            <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => onToggle(r.id)}
                            />
                            <div>
                                <strong>{r.name}</strong>
                                <small>
                                    {r.permissions.length} permission{r.permissions.length > 1 ? 's' : ''}
                                </small>
                            </div>
                        </label>
                    );
                })}
            </div>
        </div>
    );

    const filteredUsers = users.filter((u) => {
        if (structureFilter === 'all') return true;
        if (structureFilter === '__NONE__') return !u.structureCode;
        return u.structureCode === structureFilter;
    });

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <h2>Utilisateurs Back-Office</h2>
                    <p>
                        Créez les comptes gestionnaires, rattachez-les à leur structure métier, définissez leur niveau
                        d’intervention (Niveau 1 ou Niveau 2) et attribuez leurs rôles.
                    </p>
                </div>
                <div className="pret-actions">
                    {canSeeRoles && (
                        <Link to="/backoffice/pret/roles" className="pret-btn secondary">
                            <PretIcon name="shield" size={15} /> Gérer les rôles
                        </Link>
                    )}
                    {canWrite && (
                        <button type="button" className="pret-btn" onClick={openCreate}>
                            <PretIcon name="plus" size={15} /> Créer un utilisateur
                        </button>
                    )}
                </div>
            </div>

            <div className="pret-table-wrap">
                <form
                    className="pret-toolbar"
                    onSubmit={(e) => {
                        e.preventDefault();
                        setQuery(searchInput.trim());
                    }}
                >
                    <div className="pret-field" style={{ flex: '1 1 240px' }}>
                        <label>Rechercher un utilisateur</label>
                        <input
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Nom, prénom, identifiant, matricule ou e-mail…"
                        />
                    </div>
                    <div className="pret-field" style={{ minWidth: 180 }}>
                        <label>État du compte</label>
                        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                            <option value="all">Tous les comptes</option>
                            <option value="active">Actifs uniquement</option>
                            <option value="inactive">Désactivés uniquement</option>
                        </select>
                    </div>
                    {structures.length > 0 && (
                        <div className="pret-field" style={{ minWidth: 210 }}>
                            <label>Structure métier</label>
                            <select value={structureFilter} onChange={(e) => setStructureFilter(e.target.value)}>
                                <option value="all">Toutes les structures</option>
                                <option value="__NONE__">Non rattachée / Transversale</option>
                                {structures.map((st) => (
                                    <option key={st.code} value={st.code}>
                                        {st.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    <button type="submit" className="pret-btn navy">
                        Rechercher
                    </button>
                    <button
                        type="button"
                        className="pret-btn secondary"
                        onClick={() => {
                            setSearchInput('');
                            setQuery('');
                            setStatusFilter('all');
                            setStructureFilter('all');
                        }}
                    >
                        Actualiser
                    </button>
                </form>

                <div className="pret-table-scroll">
                    <table className="pret-table">
                        <thead>
                            <tr>
                                <th>Utilisateur</th>
                                <th>Identifiant / E-mail</th>
                                <th>Matricule</th>
                                <th>Structure &amp; Niveau</th>
                                <th>Rôles attribués</th>
                                <th>État</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredUsers.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        <div className="pret-empty">
                                            <strong>
                                                {loading ? 'Chargement des utilisateurs…' : 'Aucun utilisateur trouvé'}
                                            </strong>
                                            Essayez un autre filtre ou cliquez sur « Créer un utilisateur ».
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredUsers.map((u) => (
                                    <tr key={u.id}>
                                        <td>
                                            <strong>{u.displayName}</strong>
                                        </td>
                                        <td>
                                            <span className="pret-code">{u.username}</span>
                                            <span className="pret-sub">{u.email || '—'}</span>
                                        </td>
                                        <td>{u.matricule}</td>
                                        <td>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                                                {u.structureLabel ? (
                                                    <span className="pret-badge navy">{u.structureLabel}</span>
                                                ) : (
                                                    <span className="pret-sub">
                                                        {u.profil === 'ADMIN' || u.profil === 'DAF'
                                                            ? 'Transversal (toutes structures)'
                                                            : 'Non rattachée'}
                                                    </span>
                                                )}
                                                {u.niveauIntervention ? (
                                                    <span
                                                        className={`pret-badge ${
                                                            u.niveauIntervention >= 2 ? 'success' : 'warning'
                                                        }`}
                                                    >
                                                        Niveau {u.niveauIntervention}
                                                        {u.niveauIntervention >= 2 ? ' · Envoi DAF' : ' · Instruction'}
                                                    </span>
                                                ) : null}
                                            </div>
                                        </td>
                                        <td>
                                            <div className="pret-actions" style={{ gap: 5 }}>
                                                {(u.roleNames && u.roleNames.length > 0 ? u.roleNames : [u.profilLibelle]).map(
                                                    (rn) => (
                                                        <span key={rn} className="pret-badge pink">
                                                            {rn}
                                                        </span>
                                                    )
                                                )}
                                            </div>
                                            <span className="pret-sub">Profil : {u.profil}</span>
                                        </td>
                                        <td>
                                            <span className={`pret-badge ${u.actif ? 'success' : 'danger'}`}>
                                                {u.actif ? 'Actif' : 'Désactivé'}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="pret-actions">
                                                {canWrite && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            className="pret-btn small secondary"
                                                            onClick={() => openEdit(u)}
                                                        >
                                                            <PretIcon name="edit" size={13} /> Gérer
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="pret-btn small secondary"
                                                            onClick={() => {
                                                                setResetTarget(u);
                                                                setNewPassword('');
                                                            }}
                                                            title="Réinitialiser le mot de passe"
                                                        >
                                                            <PretIcon name="key" size={13} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="pret-btn small ghost"
                                                            onClick={() => setToggleTarget(u)}
                                                        >
                                                            {u.actif ? 'Désactiver' : 'Activer'}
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

            {/* MODAL: CREATE USER */}
            <PretModal
                open={createOpen}
                title="Créer un compte utilisateur"
                subtitle="Renseignez les informations du collaborateur et sélectionnez ses rôles d’accès."
                size="lg"
                onClose={() => !saving && setCreateOpen(false)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={saving}
                            onClick={() => setCreateOpen(false)}
                        >
                            Annuler
                        </button>
                        <button type="submit" form="pret-create-user-form" className="pret-btn" disabled={saving}>
                            <PretIcon name="check" size={15} /> {saving ? 'Création…' : 'Créer le compte'}
                        </button>
                    </>
                }
            >
                <form id="pret-create-user-form" onSubmit={handleCreate}>
                    <div className="pret-formgrid">
                        <div className="pret-field">
                            <label>Prénom *</label>
                            <input
                                value={createForm.prenom}
                                onChange={(e) => setCreateForm({ ...createForm, prenom: e.target.value })}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Nom *</label>
                            <input
                                value={createForm.nom}
                                onChange={(e) => setCreateForm({ ...createForm, nom: e.target.value })}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Matricule *</label>
                            <input
                                value={createForm.matricule}
                                onChange={(e) => setCreateForm({ ...createForm, matricule: e.target.value })}
                                placeholder="ex: 100002"
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Identifiant de connexion *</label>
                            <input
                                value={createForm.username}
                                onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                                placeholder="ex: s.benali"
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Adresse e-mail</label>
                            <input
                                type="email"
                                value={createForm.email || ''}
                                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                                placeholder="prenom.nom@finances.gov.ma"
                            />
                        </div>
                        <div className="pret-field">
                            <label>Profil de rattachement *</label>
                            <select
                                value={createForm.profil}
                                onChange={(e) => {
                                    const nextProfil = e.target.value as PretProfil;
                                    setCreateForm({
                                        ...createForm,
                                        profil: nextProfil,
                                        roleIds: defaultRoleIdForProfil(nextProfil),
                                        structureCode:
                                            nextProfil === 'DPS'
                                                ? createForm.structureCode || structures[0]?.code || ''
                                                : '',
                                        niveauIntervention:
                                            nextProfil === 'DPS' ? createForm.niveauIntervention || 1 : null,
                                    });
                                }}
                            >
                                {PROFILS.map((p) => (
                                    <option key={p.value} value={p.value}>
                                        {p.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="pret-field">
                            <label>Structure métier de rattachement</label>
                            <select
                                value={createForm.structureCode || ''}
                                onChange={(e) => setCreateForm({ ...createForm, structureCode: e.target.value })}
                            >
                                <option value="">— Toutes / Accès transversal —</option>
                                {structures.map((st) => (
                                    <option key={st.code} value={st.code}>
                                        {st.label} ({st.code})
                                    </option>
                                ))}
                            </select>
                            <small style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                                Limite l’accès aux prestations et dossiers de cette structure.
                            </small>
                        </div>
                        <div className="pret-field">
                            <label>Niveau d’intervention métier</label>
                            <select
                                value={createForm.niveauIntervention ? String(createForm.niveauIntervention) : ''}
                                onChange={(e) =>
                                    setCreateForm({
                                        ...createForm,
                                        niveauIntervention: e.target.value ? Number(e.target.value) : null,
                                    })
                                }
                            >
                                {NIVEAUX_INTERVENTION.map((nv) => (
                                    <option key={nv.value || 'none'} value={nv.value}>
                                        {nv.label}
                                    </option>
                                ))}
                            </select>
                            <small style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                                Niveau 1 : validation individuelle · Niveau 2 : transmission unitaire ou par lot à la
                                DAF.
                            </small>
                        </div>
                        <div className="pret-field full">
                            <label>Mot de passe initial (min. 6 caractères) *</label>
                            <input
                                type="password"
                                minLength={6}
                                value={createForm.password}
                                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                                required
                            />
                        </div>

                        {renderRoleSelector(createForm.roleIds, (rid) =>
                            setCreateForm({ ...createForm, roleIds: toggleRoleId(createForm.roleIds, rid) })
                        )}
                    </div>
                </form>
            </PretModal>

            {/* MODAL: EDIT USER */}
            <PretModal
                open={Boolean(editTarget)}
                title={`Gérer le compte — ${editTarget?.displayName || ''}`}
                subtitle="Modifiez les informations du compte et ajustez les rôles attribués."
                size="lg"
                onClose={() => !saving && setEditTarget(null)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={saving}
                            onClick={() => setEditTarget(null)}
                        >
                            Annuler
                        </button>
                        <button type="submit" form="pret-edit-user-form" className="pret-btn" disabled={saving}>
                            <PretIcon name="check" size={15} /> {saving ? 'Enregistrement…' : 'Enregistrer'}
                        </button>
                    </>
                }
            >
                <form id="pret-edit-user-form" onSubmit={handleUpdate}>
                    <div className="pret-formgrid">
                        <div className="pret-field">
                            <label>Prénom *</label>
                            <input
                                value={editForm.prenom}
                                onChange={(e) => setEditForm({ ...editForm, prenom: e.target.value })}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Nom *</label>
                            <input
                                value={editForm.nom}
                                onChange={(e) => setEditForm({ ...editForm, nom: e.target.value })}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Adresse e-mail</label>
                            <input
                                type="email"
                                value={editForm.email || ''}
                                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Profil de rattachement *</label>
                            <select
                                value={editForm.profil}
                                onChange={(e) => setEditForm({ ...editForm, profil: e.target.value as PretProfil })}
                            >
                                {PROFILS.map((p) => (
                                    <option key={p.value} value={p.value}>
                                        {p.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="pret-field">
                            <label>Structure métier de rattachement</label>
                            <select
                                value={editForm.structureCode || ''}
                                onChange={(e) => setEditForm({ ...editForm, structureCode: e.target.value })}
                            >
                                <option value="">— Toutes / Accès transversal —</option>
                                {structures.map((st) => (
                                    <option key={st.code} value={st.code}>
                                        {st.label} ({st.code})
                                    </option>
                                ))}
                                {editForm.structureCode &&
                                    !structures.some((st) => st.code === editForm.structureCode) && (
                                        <option value={editForm.structureCode}>
                                            {editTarget?.structureLabel || editForm.structureCode} (inactive)
                                        </option>
                                    )}
                            </select>
                            <small style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                                Limite l’accès aux prestations et dossiers de cette structure.
                            </small>
                        </div>
                        <div className="pret-field">
                            <label>Niveau d’intervention métier</label>
                            <select
                                value={editForm.niveauIntervention ? String(editForm.niveauIntervention) : ''}
                                onChange={(e) =>
                                    setEditForm({
                                        ...editForm,
                                        niveauIntervention: e.target.value ? Number(e.target.value) : null,
                                    })
                                }
                            >
                                {NIVEAUX_INTERVENTION.map((nv) => (
                                    <option key={nv.value || 'none'} value={nv.value}>
                                        {nv.label}
                                    </option>
                                ))}
                            </select>
                            
                        </div>

                        {renderRoleSelector(editForm.roleIds, (rid) =>
                            setEditForm({ ...editForm, roleIds: toggleRoleId(editForm.roleIds, rid) })
                        )}
                    </div>
                </form>
            </PretModal>

            {/* MODAL: RESET PASSWORD */}
            <PretModal
                open={Boolean(resetTarget)}
                title={`Réinitialiser le mot de passe — ${resetTarget?.username || ''}`}
                size="sm"
                onClose={() => !saving && setResetTarget(null)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={saving}
                            onClick={() => setResetTarget(null)}
                        >
                            Annuler
                        </button>
                        <button type="submit" form="pret-reset-pw-form" className="pret-btn navy" disabled={saving}>
                            <PretIcon name="key" size={15} /> {saving ? 'Mise à jour…' : 'Réinitialiser'}
                        </button>
                    </>
                }
            >
                <form id="pret-reset-pw-form" onSubmit={handleResetPassword}>
                    <div className="pret-field">
                        <label>Nouveau mot de passe (min. 6 caractères) *</label>
                        <input
                            type="password"
                            minLength={6}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            required
                        />
                    </div>
                </form>
            </PretModal>

            <PretConfirmDialog
                open={Boolean(toggleTarget)}
                title={toggleTarget?.actif ? 'Désactiver ce compte ?' : 'Réactiver ce compte ?'}
                message={`Voulez-vous ${toggleTarget?.actif ? 'désactiver' : 'réactiver'} le compte « ${toggleTarget?.username} » ?`}
                confirmLabel={toggleTarget?.actif ? 'Désactiver' : 'Réactiver'}
                kind={toggleTarget?.actif ? 'warning' : 'info'}
                pending={saving}
                onCancel={() => setToggleTarget(null)}
                onConfirm={confirmToggle}
            />
        </div>
    );
};

export default PretUsersPage;
