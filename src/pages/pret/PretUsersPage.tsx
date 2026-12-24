import React, { useCallback, useEffect, useMemo, useState } from 'react';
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

function deriveProfilFromRole(roleId: number | null, roles: PretRoleItem[]): PretProfil {
    if (!roleId) return 'DPS';
    const picked = roles.find((r) => r.id === roleId);
    if (!picked) return 'DPS';
    const root = picked.parentRoleId ? roles.find((r) => r.id === picked.parentRoleId) || picked : picked;
    const code = (root.code || '').toUpperCase();
    if (code === 'ADMIN') return 'ADMIN';
    if (code === 'DAF') return 'DAF';
    if (code === 'CONSULTATION') return 'CONSULTATION';
    return 'DPS';
}

interface CreateFormState {
    matricule: string;
    nom: string;
    prenom: string;
    username: string;
    password: string;
    email: string;
    roleId: string;
}

interface EditFormState {
    nom: string;
    prenom: string;
    email: string;
    roleId: string;
}

const EMPTY_CREATE: CreateFormState = {
    matricule: '',
    nom: '',
    prenom: '',
    username: '',
    password: '',
    email: '',
    roleId: '',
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
    const [createForm, setCreateForm] = useState<CreateFormState>(EMPTY_CREATE);

    const [editTarget, setEditTarget] = useState<PretUserItem | null>(null);
    const [editForm, setEditForm] = useState<EditFormState>({
        nom: '',
        prenom: '',
        email: '',
        roleId: '',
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

    const roleGroups = useMemo(() => {
        const parents = roles.filter((r) => !r.parentRoleId);
        return parents.map((parent) => ({
            parent,
            subRoles: roles.filter((r) => r.parentRoleId === parent.id),
        }));
    }, [roles]);

    const roleById = useMemo(() => {
        const map = new Map<number, PretRoleItem>();
        roles.forEach((r) => map.set(r.id, r));
        return map;
    }, [roles]);

    const openCreate = () => {
        // Default to first created sub-role if available, otherwise METIER or first role
        const firstSub = roles.find((r) => Boolean(r.parentRoleId));
        const metier = roles.find((r) => r.code.toUpperCase() === 'METIER');
        const defaultRole = firstSub || metier || roles[0] || null;
        setCreateForm({
            ...EMPTY_CREATE,
            roleId: defaultRole ? String(defaultRole.id) : '',
        });
        setCreateOpen(true);
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;
        const selectedRoleId = createForm.roleId ? Number(createForm.roleId) : null;
        if (!selectedRoleId) {
            toast.warning('Profil requis', 'Veuillez sélectionner un profil (rôle ou sous-rôle) pour cet utilisateur.');
            return;
        }
        setSaving(true);
        try {
            const payload: CreatePretUserPayload = {
                matricule: createForm.matricule.trim(),
                nom: createForm.nom.trim(),
                prenom: createForm.prenom.trim(),
                username: createForm.username.trim(),
                password: createForm.password,
                email: createForm.email.trim() || undefined,
                profil: deriveProfilFromRole(selectedRoleId, roles),
                roleIds: [selectedRoleId],
                structureCode: null,
                niveauIntervention: null,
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
        const primaryRoleId = u.roleIds && u.roleIds.length > 0 ? String(u.roleIds[0]) : '';
        setEditForm({
            nom: u.nom,
            prenom: u.prenom,
            email: u.email || '',
            roleId: primaryRoleId,
        });
    };

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editTarget || saving) return;
        const selectedRoleId = editForm.roleId ? Number(editForm.roleId) : null;
        if (!selectedRoleId) {
            toast.warning('Profil requis', 'Veuillez sélectionner un profil (rôle ou sous-rôle) pour cet utilisateur.');
            return;
        }
        setSaving(true);
        try {
            const payload: UpdatePretUserPayload = {
                nom: editForm.nom.trim(),
                prenom: editForm.prenom.trim(),
                email: editForm.email.trim() || undefined,
                profil: deriveProfilFromRole(selectedRoleId, roles),
                roleIds: [selectedRoleId],
                structureCode: null,
                niveauIntervention: null,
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

    const getUserStructureCodes = (u: PretUserItem): string[] => {
        const codes = new Set<string>();
        if (u.structureCode) codes.add(u.structureCode.toUpperCase());
        (u.roleIds || []).forEach((rid) => {
            const sc = roleById.get(rid)?.structureCode;
            if (sc) codes.add(sc.toUpperCase());
        });
        return Array.from(codes);
    };

    const getUserStructureLabels = (u: PretUserItem): string[] => {
        const labels = new Set<string>();
        if (u.structureLabel) labels.add(u.structureLabel);
        (u.roleIds || []).forEach((rid) => {
            const sl = roleById.get(rid)?.structureLabel;
            if (sl) labels.add(sl);
        });
        return Array.from(labels);
    };

    const filteredUsers = users.filter((u) => {
        if (structureFilter === 'all') return true;
        const codes = getUserStructureCodes(u);
        if (structureFilter === '__NONE__') return codes.length === 0;
        return codes.includes(structureFilter.toUpperCase());
    });

    const renderProfilSelector = (value: string, onChange: (val: string) => void) => {
        const picked = value ? roleById.get(Number(value)) || null : null;
        return (
            <div className="pret-field full">
                <label>Profil (Rôle / Sous-rôle) *</label>
                <select value={value} onChange={(e) => onChange(e.target.value)} required>
                    <option value="">— Sélectionner un profil —</option>
                    {roleGroups.map(({ parent, subRoles }) => (
                        <optgroup key={parent.id} label={parent.name}>
                            <option value={String(parent.id)}>
                                {parent.name}
                                {parent.structureLabel ? ` — ${parent.structureLabel}` : ' (Rôle principal)'} ·{' '}
                                {parent.permissions.length} perm.
                            </option>
                            {subRoles.map((sub) => (
                                <option key={sub.id} value={String(sub.id)}>
                                    ↳ {sub.name}
                                    {sub.structureLabel ? ` — ${sub.structureLabel}` : ' — Toutes structures'} ·{' '}
                                    {sub.permissions.length} perm.
                                </option>
                            ))}
                        </optgroup>
                    ))}
                </select>

                {picked && (
                    <div className="pret-note" style={{ marginTop: 8, padding: '10px 14px', fontSize: 12.5 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                            <strong>{picked.name}</strong>
                            {picked.parentRoleName && (
                                <span className="pret-badge pink">Sous-rôle de {picked.parentRoleName}</span>
                            )}
                            <span className="pret-badge navy">
                                Structure : {picked.structureLabel || 'Toutes les structures'}
                            </span>
                            <span className="pret-badge">
                                {picked.permissions.length} autorisation{picked.permissions.length > 1 ? 's' : ''}
                            </span>
                            {picked.permissions.includes('business:send_daf') && (
                                <span className="pret-badge success">Envoi DAF autorisé</span>
                            )}
                        </div>
                        {picked.description && (
                            <div style={{ marginTop: 4, color: 'var(--muted)' }}>{picked.description}</div>
                        )}
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <h2>Utilisateurs Back-Office</h2>
                    
                </div>
                <div className="pret-actions">
                    {canSeeRoles && (
                        <Link to="/backoffice/pret/roles" className="pret-btn secondary">
                            <PretIcon name="shield" size={15} /> Gérer les rôles &amp; sous-rôles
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
                                <option value="__NONE__">Transversale (toutes structures)</option>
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
                                <th>Profil attribué</th>
                                <th>Structure métier</th>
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
                                filteredUsers.map((u) => {
                                    const structLabels = getUserStructureLabels(u);
                                    const assignedRoleObjs = (u.roleIds || [])
                                        .map((rid) => roleById.get(rid))
                                        .filter((r): r is PretRoleItem => Boolean(r));
                                    return (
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
                                                <div className="pret-actions" style={{ gap: 5, flexWrap: 'wrap' }}>
                                                    {(u.roleNames && u.roleNames.length > 0
                                                        ? u.roleNames
                                                        : [u.profilLibelle]
                                                    ).map((rn) => (
                                                        <span key={rn} className="pret-badge pink">
                                                            {rn}
                                                        </span>
                                                    ))}
                                                </div>
                                                {assignedRoleObjs.some((r) => r.parentRoleName) && (
                                                    <span className="pret-sub">
                                                        Sous-rôle de{' '}
                                                        {assignedRoleObjs
                                                            .map((r) => r.parentRoleName)
                                                            .filter(Boolean)
                                                            .join(', ')}
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        gap: 4,
                                                        alignItems: 'flex-start',
                                                    }}
                                                >
                                                    {structLabels.length > 0 ? (
                                                        structLabels.map((lbl) => (
                                                            <span key={lbl} className="pret-badge navy">
                                                                {lbl}
                                                            </span>
                                                        ))
                                                    ) : (
                                                        <span className="pret-sub">
                                                            {u.profil === 'ADMIN' || u.profil === 'DAF'
                                                                ? 'Transversal (toutes structures)'
                                                                : 'Non rattachée'}
                                                        </span>
                                                    )}
                                                </div>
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
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MODAL: CREATE USER */}
            <PretModal
                open={createOpen}
                title="Créer un compte utilisateur"
                subtitle="Renseignez les informations du collaborateur et choisissez son profil (rôle ou sous-rôle)."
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
                                value={createForm.email}
                                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                                placeholder="prenom.nom@finances.gov.ma"
                            />
                        </div>
                        <div className="pret-field">
                            <label>Mot de passe initial (min. 6 caractères) *</label>
                            <input
                                type="password"
                                minLength={6}
                                value={createForm.password}
                                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                                required
                            />
                        </div>

                        {renderProfilSelector(createForm.roleId, (val) =>
                            setCreateForm({ ...createForm, roleId: val })
                        )}
                    </div>
                </form>
            </PretModal>

            {/* MODAL: EDIT USER */}
            <PretModal
                open={Boolean(editTarget)}
                title={`Gérer le compte — ${editTarget?.displayName || ''}`}
                subtitle="Modifiez les informations du compte et le profil (rôle ou sous-rôle) attribué."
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
                        <div className="pret-field full">
                            <label>Adresse e-mail</label>
                            <input
                                type="email"
                                value={editForm.email}
                                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                            />
                        </div>

                        {renderProfilSelector(editForm.roleId, (val) =>
                            setEditForm({ ...editForm, roleId: val })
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
