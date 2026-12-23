import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { extractPretError, pretRoleApi } from '../../api/pret/pretApi';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretModal } from '../../components/pret/PretModal';
import { usePretToast } from '../../components/pret/PretToast';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type { PretPermissionItem, PretRoleItem } from '../../model/pret/pretTypes';

const PretRolesPage: React.FC = () => {
    const { hasPermission, refreshAccess } = usePretAccess();
    const toast = usePretToast();
    const canWrite = hasPermission('roles:write');
    const canAssignUsers = hasPermission('users:read');

    const [roles, setRoles] = useState<PretRoleItem[]>([]);
    const [catalog, setCatalog] = useState<PretPermissionItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [editName, setEditName] = useState('');
    const [editDesc, setEditDesc] = useState('');
    const [editPerms, setEditPerms] = useState<string[]>([]);

    // View mode: per-role editor vs Roles × Demande Blocks matrix
    const [viewMode, setViewMode] = useState<'roles' | 'matrix'>('roles');
    const [matrixPerms, setMatrixPerms] = useState<Record<number, string[]>>({});
    const [matrixDirtyIds, setMatrixDirtyIds] = useState<number[]>([]);

    // Create Role Modal
    const [createOpen, setCreateOpen] = useState(false);
    const [newCode, setNewCode] = useState('');
    const [newName, setNewName] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [newPerms, setNewPerms] = useState<string[]>(['dashboard:read']);

    const [deleteTarget, setDeleteTarget] = useState<PretRoleItem | null>(null);

    const groupedCatalog = useMemo(() => {
        const map = new Map<string, PretPermissionItem[]>();
        for (const p of catalog) {
            const list = map.get(p.groupName) || [];
            list.push(p);
            map.set(p.groupName, list);
        }
        return Array.from(map.entries());
    }, [catalog]);

    const blockPermissions = useMemo(
        () => catalog.filter((p) => p.code.startsWith('request:view:')),
        [catalog]
    );

    const syncMatrixFromRoles = useCallback((roleList: PretRoleItem[]) => {
        const next: Record<number, string[]> = {};
        for (const r of roleList) {
            next[r.id] = [...r.permissions];
        }
        setMatrixPerms(next);
        setMatrixDirtyIds([]);
    }, []);

    const load = useCallback(
        async (keepSelectedId?: number | null) => {
            setLoading(true);
            try {
                const [roleList, permList] = await Promise.all([
                    pretRoleApi.list(),
                    pretRoleApi.listPermissions(),
                ]);
                setRoles(roleList);
                setCatalog(permList);
                syncMatrixFromRoles(roleList);
                const nextId =
                    keepSelectedId && roleList.some((r) => r.id === keepSelectedId)
                        ? keepSelectedId
                        : roleList[0]?.id ?? null;
                setSelectedId(nextId);
            } catch (err) {
                toast.error('Chargement impossible', extractPretError(err));
            } finally {
                setLoading(false);
            }
        },
        [toast, syncMatrixFromRoles]
    );

    useEffect(() => {
        load();
    }, [load]);

    const selectedRole = useMemo(
        () => roles.find((r) => r.id === selectedId) || roles[0] || null,
        [roles, selectedId]
    );

    useEffect(() => {
        if (!selectedRole) return;
        setEditName(selectedRole.name);
        setEditDesc(selectedRole.description || '');
        setEditPerms(selectedRole.permissions);
    }, [selectedRole]);

    const togglePerm = (list: string[], code: string): string[] =>
        list.includes(code) ? list.filter((c) => c !== code) : [...list, code];

    const toggleGroup = (list: string[], groupItems: PretPermissionItem[]): string[] => {
        const codes = groupItems.map((i) => i.code);
        const allChecked = codes.every((c) => list.includes(c));
        if (allChecked) {
            return list.filter((c) => !codes.includes(c));
        }
        const merged = new Set([...list, ...codes]);
        return Array.from(merged);
    };

    const handleCreateRole = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canWrite || saving) return;
        setSaving(true);
        try {
            const created = await pretRoleApi.create({
                code: newCode.trim().toUpperCase(),
                name: newName.trim(),
                description: newDesc.trim(),
                permissions: newPerms,
            });
            toast.success('Rôle créé', `Le rôle « ${created.name} » (${created.permissions.length} autorisations) a été créé.`);
            setCreateOpen(false);
            setNewCode('');
            setNewName('');
            setNewDesc('');
            setNewPerms(['dashboard:read']);
            await load(created.id);
        } catch (err) {
            toast.error('Création impossible', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const handleSaveDetails = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedRole || !canWrite || saving) return;
        setSaving(true);
        try {
            const updated = await pretRoleApi.update(selectedRole.id, {
                name: editName.trim(),
                description: editDesc.trim(),
            });
            toast.success('Informations enregistrées', `Le rôle « ${updated.name} » a été mis à jour.`);
            await load(updated.id);
            await refreshAccess();
        } catch (err) {
            toast.error('Mise à jour refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const handleSavePermissions = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedRole || !canWrite || selectedRole.permissionsLocked || saving) return;
        setSaving(true);
        try {
            const updated = await pretRoleApi.savePermissions(selectedRole.id, editPerms);
            toast.success(
                'Habilitations enregistrées',
                `Le rôle « ${updated.name} » dispose désormais de ${updated.permissions.length} autorisation(s).`
            );
            await load(updated.id);
            await refreshAccess();
        } catch (err) {
            toast.error('Enregistrement refusé', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const toggleMatrixCell = (roleId: number, code: string) => {
        setMatrixPerms((prev) => {
            const current = prev[roleId] || [];
            const nextList = togglePerm(current, code);
            return { ...prev, [roleId]: nextList };
        });
        setMatrixDirtyIds((prev) => (prev.includes(roleId) ? prev : [...prev, roleId]));
    };

    const toggleMatrixRoleAllBlocks = (roleId: number) => {
        const codes = blockPermissions.map((b) => b.code);
        setMatrixPerms((prev) => {
            const current = prev[roleId] || [];
            const allChecked = codes.every((c) => current.includes(c));
            const nextList = allChecked
                ? current.filter((c) => !codes.includes(c))
                : Array.from(new Set([...current, ...codes]));
            return { ...prev, [roleId]: nextList };
        });
        setMatrixDirtyIds((prev) => (prev.includes(roleId) ? prev : [...prev, roleId]));
    };

    const handleSaveMatrix = async () => {
        if (!canWrite || saving || matrixDirtyIds.length === 0) return;
        setSaving(true);
        try {
            const targets = roles.filter((r) => matrixDirtyIds.includes(r.id) && !r.permissionsLocked);
            await Promise.all(
                targets.map((r) => pretRoleApi.savePermissions(r.id, matrixPerms[r.id] || []))
            );
            toast.success(
                'Visibilité des blocs enregistrée',
                `${targets.length} rôle${targets.length > 1 ? 's' : ''} mis à jour avec succès.`
            );
            await load(selectedId);
            await refreshAccess();
        } catch (err) {
            toast.error('Enregistrement refusé', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget || saving) return;
        setSaving(true);
        try {
            await pretRoleApi.delete(deleteTarget.id);
            toast.info('Rôle supprimé', `Le rôle « ${deleteTarget.name} » a été retiré.`);
            setDeleteTarget(null);
            await load(null);
        } catch (err) {
            toast.error('Suppression impossible', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <h2>Rôles & habilitations</h2>
                    <p>
                        Créez des rôles métier, sélectionnez précisément leurs permissions, puis attribuez-les aux
                        utilisateurs depuis l’écran Utilisateurs.
                    </p>
                </div>
                <div className="pret-actions">
                    {canAssignUsers && (
                        <Link to="/backoffice/pret/utilisateurs" className="pret-btn secondary">
                            <PretIcon name="users" size={15} /> Attribuer aux utilisateurs
                        </Link>
                    )}
                    {canWrite && (
                        <button
                            type="button"
                            className="pret-btn"
                            onClick={() => {
                                setNewCode('');
                                setNewName('');
                                setNewDesc('');
                                setNewPerms(['dashboard:read']);
                                setCreateOpen(true);
                            }}
                        >
                            <PretIcon name="plus" size={15} /> Créer un rôle
                        </button>
                    )}
                </div>
            </div>

            {!loading && blockPermissions.length > 0 && (
                <div className="pret-tabs" role="tablist" aria-label="Mode d'affichage des rôles">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={viewMode === 'roles'}
                        className={`pret-tab${viewMode === 'roles' ? ' active' : ''}`}
                        onClick={() => setViewMode('roles')}
                    >
                        <PretIcon name="shield" size={14} /> Permissions par rôle
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={viewMode === 'matrix'}
                        className={`pret-tab${viewMode === 'matrix' ? ' active' : ''}`}
                        onClick={() => setViewMode('matrix')}
                    >
                        <PretIcon name="eye" size={14} /> Blocs visibles par rôle
                        {matrixDirtyIds.length > 0 && (
                            <span className="pret-badge pink" style={{ marginLeft: 4 }}>
                                {matrixDirtyIds.length} modifié{matrixDirtyIds.length > 1 ? 's' : ''}
                            </span>
                        )}
                    </button>
                </div>
            )}

            {loading ? (
                <div className="pret-panel">Chargement des rôles et des habilitations…</div>
            ) : viewMode === 'matrix' ? (
                <div className="pret-panel pret-stack">
                    <div className="pret-panel-head" style={{ marginBottom: 0 }}>
                        <div>
                            <h3 className="pret-panel-title">Visibilité des blocs dans le traitement d’une demande</h3>
                            <span className="pret-sub">
                                Choisissez pour chaque rôle quels blocs sont affichés sur la page détail d’une demande.
                            </span>
                        </div>
                        {canWrite && (
                            <div className="pret-actions">
                                {matrixDirtyIds.length > 0 && (
                                    <button
                                        type="button"
                                        className="pret-btn small secondary"
                                        disabled={saving}
                                        onClick={() => syncMatrixFromRoles(roles)}
                                    >
                                        Rétablir
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="pret-btn small"
                                    disabled={saving || matrixDirtyIds.length === 0}
                                    onClick={handleSaveMatrix}
                                >
                                    <PretIcon name="check" size={14} />{' '}
                                    {saving ? 'Enregistrement…' : 'Enregistrer la matrice'}
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="pret-note">
                        Le bloc <strong>Avancement du workflow</strong> reste toujours visible pour tous les rôles afin
                        de suivre l’étape courante du dossier.
                    </div>

                    <div className="pret-table-scroll">
                        <table className="pret-table">
                            <thead>
                                <tr>
                                    <th style={{ minWidth: 260 }}>Bloc de la demande</th>
                                    {roles.map((role) => {
                                        const perms = matrixPerms[role.id] || [];
                                        const allChecked =
                                            blockPermissions.length > 0 &&
                                            blockPermissions.every((b) => perms.includes(b.code));
                                        const locked = !canWrite || role.permissionsLocked || saving;
                                        return (
                                            <th
                                                key={role.id}
                                                style={{ textAlign: 'center', minWidth: 130, verticalAlign: 'top' }}
                                            >
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        alignItems: 'center',
                                                        gap: 5,
                                                    }}
                                                >
                                                    <span style={{ color: 'var(--fos-navy)', fontWeight: 700 }}>
                                                        {role.name}
                                                    </span>
                                                    {role.permissionsLocked ? (
                                                        <span className="pret-badge">Protégé</span>
                                                    ) : (
                                                        !locked && (
                                                            <button
                                                                type="button"
                                                                className="pret-perm-toggle-all"
                                                                onClick={() => toggleMatrixRoleAllBlocks(role.id)}
                                                            >
                                                                {allChecked ? 'Tout masquer' : 'Tout afficher'}
                                                            </button>
                                                        )
                                                    )}
                                                </div>
                                            </th>
                                        );
                                    })}
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <strong>Avancement du workflow</strong>
                                        <span className="pret-sub">Toujours visible (obligatoire)</span>
                                    </td>
                                    {roles.map((role) => (
                                        <td key={role.id} style={{ textAlign: 'center' }}>
                                            <span className="pret-badge success">Toujours</span>
                                        </td>
                                    ))}
                                </tr>
                                {blockPermissions.map((block) => (
                                    <tr key={block.code}>
                                        <td>
                                            <strong>{block.label}</strong>
                                        </td>
                                        {roles.map((role) => {
                                            const perms = matrixPerms[role.id] || [];
                                            const checked = perms.includes(block.code);
                                            const locked = !canWrite || role.permissionsLocked || saving;
                                            return (
                                                <td key={role.id} style={{ textAlign: 'center' }}>
                                                    <button
                                                        type="button"
                                                        role="switch"
                                                        aria-checked={checked}
                                                        aria-label={`${block.label} — ${role.name}`}
                                                        className={`pret-switch${checked ? ' on' : ''}`}
                                                        disabled={locked}
                                                        onClick={() => toggleMatrixCell(role.id, block.code)}
                                                    >
                                                        <span className="pret-switch-knob" />
                                                    </button>
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                <div className="pret-role-layout">
                    <aside className="pret-role-sidebar" aria-label="Liste des rôles">
                        <div className="pret-panel-head" style={{ marginBottom: 4 }}>
                            <strong style={{ fontSize: 13, color: '#025373' }}>Rôles ({roles.length})</strong>
                        </div>
                        {roles.map((role) => (
                            <button
                                key={role.id}
                                type="button"
                                className={`pret-role-btn${selectedRole?.id === role.id ? ' active' : ''}`}
                                onClick={() => setSelectedId(role.id)}
                            >
                                <strong>{role.name}</strong>
                                <small>
                                    {role.permissions.length} permission{role.permissions.length > 1 ? 's' : ''} ·{' '}
                                    {role.assignedUsersCount} utilisateur{role.assignedUsersCount > 1 ? 's' : ''}
                                    {role.permissionsLocked ? ' · Protégé' : ''}
                                </small>
                            </button>
                        ))}
                    </aside>

                    {selectedRole ? (
                        <div className="pret-stack">
                            <div className="pret-panel">
                                <form onSubmit={handleSaveDetails} className="pret-stack">
                                    <div className="pret-panel-head" style={{ marginBottom: 0 }}>
                                        <div>
                                            <h3 className="pret-panel-title">
                                                {selectedRole.name}{' '}
                                                <span className="pret-code">{selectedRole.code}</span>
                                            </h3>
                                            <span className="pret-sub">
                                                Les autorisations de tous les rôles attribués à un utilisateur se
                                                cumulent.
                                            </span>
                                        </div>
                                        <div className="pret-actions">
                                            {canWrite && !selectedRole.systemRole && (
                                                <button
                                                    type="button"
                                                    className="pret-btn small ghost"
                                                    onClick={() => setDeleteTarget(selectedRole)}
                                                >
                                                    <PretIcon name="trash" size={14} /> Supprimer
                                                </button>
                                            )}
                                            {canWrite && (
                                                <button type="submit" className="pret-btn small navy" disabled={saving}>
                                                    <PretIcon name="check" size={14} /> Enregistrer les informations
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div className="pret-formgrid">
                                        <div className="pret-field">
                                            <label>Nom du rôle *</label>
                                            <input
                                                value={editName}
                                                onChange={(e) => setEditName(e.target.value)}
                                                disabled={!canWrite || saving}
                                                required
                                            />
                                        </div>
                                        <div className="pret-field">
                                            <label>Description</label>
                                            <input
                                                value={editDesc}
                                                onChange={(e) => setEditDesc(e.target.value)}
                                                disabled={!canWrite || saving}
                                                placeholder="Périmètre fonctionnel du rôle…"
                                            />
                                        </div>
                                    </div>
                                </form>
                            </div>

                            <div className="pret-panel">
                                <form onSubmit={handleSavePermissions} className="pret-stack">
                                    <div className="pret-panel-head" style={{ marginBottom: 0 }}>
                                        <div>
                                            <h3 className="pret-panel-title">Permissions du rôle</h3>
                                            <span className="pret-sub">
                                                {editPerms.length} autorisation{editPerms.length > 1 ? 's' : ''}{' '}
                                                sélectionnée{editPerms.length > 1 ? 's' : ''} sur {catalog.length}
                                            </span>
                                        </div>
                                        {canWrite && !selectedRole.permissionsLocked && (
                                            <div className="pret-actions">
                                                <button
                                                    type="button"
                                                    className="pret-btn small secondary"
                                                    disabled={saving}
                                                    onClick={() => setEditPerms(selectedRole.permissions)}
                                                >
                                                    Rétablir
                                                </button>
                                                <button type="submit" className="pret-btn small" disabled={saving}>
                                                    <PretIcon name="check" size={14} />{' '}
                                                    {saving ? 'Enregistrement…' : 'Enregistrer les permissions'}
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {selectedRole.permissionsLocked && (
                                        <div className="pret-note">
                                            Le rôle Administrateur dispose par défaut de l’ensemble des permissions et
                                            reste protégé afin de préserver l’administration de la plateforme.
                                        </div>
                                    )}

                                    <div className="pret-perm-groups">
                                        {groupedCatalog.map(([groupName, items]) => {
                                            const allChecked = items.every((i) => editPerms.includes(i.code));
                                            const locked = !canWrite || selectedRole.permissionsLocked || saving;
                                            return (
                                                <fieldset key={groupName} className="pret-perm-fieldset" disabled={locked}>
                                                    <div className="pret-perm-fieldset-head">
                                                        <strong>{groupName}</strong>
                                                        {!locked && (
                                                            <button
                                                                type="button"
                                                                className="pret-perm-toggle-all"
                                                                onClick={() => setEditPerms(toggleGroup(editPerms, items))}
                                                            >
                                                                {allChecked ? 'Tout décocher' : 'Tout cocher'}
                                                            </button>
                                                        )}
                                                    </div>
                                                    {items.map((perm) => (
                                                        <label key={perm.code} className="pret-perm-choice">
                                                            <input
                                                                type="checkbox"
                                                                checked={editPerms.includes(perm.code)}
                                                                onChange={() => setEditPerms(togglePerm(editPerms, perm.code))}
                                                            />
                                                            <span>{perm.label}</span>
                                                        </label>
                                                    ))}
                                                </fieldset>
                                            );
                                        })}
                                    </div>
                                </form>
                            </div>
                        </div>
                    ) : (
                        <div className="pret-panel">Sélectionnez un rôle à gauche ou créez un nouveau rôle.</div>
                    )}
                </div>
            )}

            {/* MODAL: CREATE CUSTOM ROLE */}
            <PretModal
                open={createOpen}
                title="Créer un nouveau rôle"
                subtitle="Définissez le nom du rôle et cochez les permissions qu’il accorde."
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
                        <button type="submit" form="pret-create-role-form" className="pret-btn" disabled={saving}>
                            <PretIcon name="check" size={15} /> {saving ? 'Création…' : 'Créer le rôle'}
                        </button>
                    </>
                }
            >
                <form id="pret-create-role-form" onSubmit={handleCreateRole} className="pret-stack">
                    <div className="pret-formgrid">
                        <div className="pret-field">
                            <label>Code unique (ex: RESPONSABLE_PRET, CMR) *</label>
                            <input
                                value={newCode}
                                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                                placeholder="ex: GESTIONNAIRE_SENIOR"
                                maxLength={50}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Nom du rôle *</label>
                            <input
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                placeholder="ex: Responsable Paramétrage Prêts"
                                maxLength={120}
                                required
                            />
                        </div>
                        <div className="pret-field full">
                            <label>Description</label>
                            <input
                                value={newDesc}
                                onChange={(e) => setNewDesc(e.target.value)}
                                placeholder="Décrivez brièvement le rôle et ses responsabilités…"
                                maxLength={500}
                            />
                        </div>
                    </div>

                    <div>
                        <div className="pret-panel-head" style={{ marginBottom: 10 }}>
                            <strong style={{ fontSize: 13.5, color: '#025373' }}>
                                Permissions accordées ({newPerms.length} sélectionnée{newPerms.length > 1 ? 's' : ''})
                            </strong>
                        </div>
                        <div className="pret-perm-groups">
                            {groupedCatalog.map(([groupName, items]) => {
                                const allChecked = items.every((i) => newPerms.includes(i.code));
                                return (
                                    <fieldset key={groupName} className="pret-perm-fieldset">
                                        <div className="pret-perm-fieldset-head">
                                            <strong>{groupName}</strong>
                                            <button
                                                type="button"
                                                className="pret-perm-toggle-all"
                                                onClick={() => setNewPerms(toggleGroup(newPerms, items))}
                                            >
                                                {allChecked ? 'Tout décocher' : 'Tout cocher'}
                                            </button>
                                        </div>
                                        {items.map((perm) => (
                                            <label key={perm.code} className="pret-perm-choice">
                                                <input
                                                    type="checkbox"
                                                    checked={newPerms.includes(perm.code)}
                                                    onChange={() => setNewPerms(togglePerm(newPerms, perm.code))}
                                                />
                                                <span>{perm.label}</span>
                                            </label>
                                        ))}
                                    </fieldset>
                                );
                            })}
                        </div>
                    </div>
                </form>
            </PretModal>

            <PretConfirmDialog
                open={Boolean(deleteTarget)}
                title="Supprimer ce rôle ?"
                message={`Voulez-vous supprimer le rôle « ${deleteTarget?.name} » ? Cette action est impossible si le rôle est encore attribué à des utilisateurs.`}
                confirmLabel="Supprimer"
                kind="danger"
                pending={saving}
                onCancel={() => setDeleteTarget(null)}
                onConfirm={confirmDelete}
            />
        </div>
    );
};

export default PretRolesPage;
