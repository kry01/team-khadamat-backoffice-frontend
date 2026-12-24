import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { extractPretError, pretReferentielApi, pretRoleApi } from '../../api/pret/pretApi';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretModal } from '../../components/pret/PretModal';
import { usePretToast } from '../../components/pret/PretToast';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type { PretPermissionItem, PretReferentielItem, PretRoleItem } from '../../model/pret/pretTypes';

function slugifyRoleCode(name: string, parentCode?: string): string {
    const clean = name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
    if (!clean) return '';
    const raw = parentCode ? `${parentCode}_${clean}` : clean;
    return raw.slice(0, 50);
}

const PretRolesPage: React.FC = () => {
    const { hasPermission, refreshAccess } = usePretAccess();
    const toast = usePretToast();
    const canWrite = hasPermission('roles:write');
    const canAssignUsers = hasPermission('users:read');

    const [roles, setRoles] = useState<PretRoleItem[]>([]);
    const [catalog, setCatalog] = useState<PretPermissionItem[]>([]);
    const [structures, setStructures] = useState<PretReferentielItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [editName, setEditName] = useState('');
    const [editDesc, setEditDesc] = useState('');
    const [editStructureCode, setEditStructureCode] = useState('');
    const [editPerms, setEditPerms] = useState<string[]>([]);

    // View mode: per-role editor vs Roles × Demande Blocks matrix
    const [viewMode, setViewMode] = useState<'roles' | 'matrix'>('roles');
    const [matrixPerms, setMatrixPerms] = useState<Record<number, string[]>>({});
    const [matrixDirtyIds, setMatrixDirtyIds] = useState<number[]>([]);

    // Create Role / Sub-role Modal
    const [createOpen, setCreateOpen] = useState(false);
    const [createParentRole, setCreateParentRole] = useState<PretRoleItem | null>(null);
    const [newCode, setNewCode] = useState('');
    const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
    const [newName, setNewName] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [newStructureCode, setNewStructureCode] = useState('');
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

    const topLevelRoles = useMemo(() => roles.filter((r) => !r.parentRoleId), [roles]);

    const subRolesByParent = useMemo(() => {
        const map = new Map<number, PretRoleItem[]>();
        for (const r of roles) {
            if (r.parentRoleId) {
                const list = map.get(r.parentRoleId) || [];
                list.push(r);
                map.set(r.parentRoleId, list);
            }
        }
        return map;
    }, [roles]);

    // Ordered list for matrix columns (each big role followed immediately by its sub-roles)
    const orderedRoles = useMemo(() => {
        const out: PretRoleItem[] = [];
        for (const parent of topLevelRoles) {
            out.push(parent);
            const children = subRolesByParent.get(parent.id) || [];
            out.push(...children);
        }
        // Append any orphan role defensively
        for (const r of roles) {
            if (!out.some((x) => x.id === r.id)) out.push(r);
        }
        return out;
    }, [topLevelRoles, subRolesByParent, roles]);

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
                const [roleList, permList, structList] = await Promise.all([
                    pretRoleApi.list(),
                    pretRoleApi.listPermissions(),
                    pretReferentielApi.listStructures().catch(() => [] as PretReferentielItem[]),
                ]);
                setRoles(roleList);
                setCatalog(permList);
                setStructures(structList);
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
        setEditStructureCode(selectedRole.structureCode || '');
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

    const openCreateModal = (parent: PretRoleItem | null) => {
        setCreateParentRole(parent);
        setNewCode('');
        setCodeManuallyEdited(false);
        setNewName('');
        setNewDesc('');
        setNewStructureCode(parent?.structureCode || '');
        setNewPerms(parent ? [...parent.permissions] : ['dashboard:read']);
        setCreateOpen(true);
    };

    const handleCreateRole = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canWrite || saving) return;
        const finalCode = (newCode.trim() || slugifyRoleCode(newName, createParentRole?.code)).toUpperCase();
        if (finalCode.length < 2) {
            toast.warning('Code requis', 'Veuillez renseigner un nom ou un code valide pour le rôle.');
            return;
        }
        setSaving(true);
        try {
            const created = await pretRoleApi.create({
                code: finalCode,
                name: newName.trim(),
                description: newDesc.trim(),
                permissions: newPerms,
                parentRoleId: createParentRole ? createParentRole.id : null,
                structureCode: newStructureCode.trim() || null,
            });
            toast.success(
                createParentRole ? 'Sous-rôle créé' : 'Rôle créé',
                `Le ${createParentRole ? 'sous-rôle' : 'rôle'} « ${created.name} » (${created.permissions.length} autorisations) a été créé.`
            );
            setCreateOpen(false);
            setCreateParentRole(null);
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
                structureCode: selectedRole.permissionsLocked ? null : editStructureCode.trim() || null,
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
                    <h2>Rôles &amp; habilitations</h2>
                    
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
                            onClick={() => openCreateModal(null)}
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
                                Choisissez pour chaque rôle ou sous-rôle quels blocs sont affichés sur la page détail
                                d’une demande.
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

                    <div className="pret-table-scroll">
                        <table className="pret-table">
                            <thead>
                                <tr>
                                    <th style={{ minWidth: 260 }}>Bloc de la demande</th>
                                    {orderedRoles.map((role) => {
                                        const perms = matrixPerms[role.id] || [];
                                        const allChecked =
                                            blockPermissions.length > 0 &&
                                            blockPermissions.every((b) => perms.includes(b.code));
                                        const locked = !canWrite || role.permissionsLocked || saving;
                                        return (
                                            <th
                                                key={role.id}
                                                style={{ textAlign: 'center', minWidth: 145, verticalAlign: 'top' }}
                                            >
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        alignItems: 'center',
                                                        gap: 4,
                                                    }}
                                                >
                                                    <span style={{ color: 'var(--fos-navy)', fontWeight: 700 }}>
                                                        {role.parentRoleId ? '↳ ' : ''}
                                                        {role.name}
                                                    </span>
                                                    {role.structureLabel && (
                                                        <span className="pret-badge navy" style={{ fontSize: 10.5 }}>
                                                            {role.structureLabel}
                                                        </span>
                                                    )}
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
                                    {orderedRoles.map((role) => (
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
                                        {orderedRoles.map((role) => {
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
                        {topLevelRoles.map((parent) => {
                            const children = subRolesByParent.get(parent.id) || [];
                            return (
                                <div key={parent.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                        <button
                                            type="button"
                                            className={`pret-role-btn${selectedRole?.id === parent.id ? ' active' : ''}`}
                                            onClick={() => setSelectedId(parent.id)}
                                        >
                                            <div className="pret-spread" style={{ alignItems: 'center', gap: 6 }}>
                                                <strong>{parent.name}</strong>
                                                {children.length > 0 && (
                                                    <span className="pret-badge" style={{ fontSize: 10.5 }}>
                                                        {children.length} sous-rôle{children.length > 1 ? 's' : ''}
                                                    </span>
                                                )}
                                            </div>
                                            {parent.structureLabel && (
                                                <span
                                                    className="pret-badge navy"
                                                    style={{ alignSelf: 'flex-start', fontSize: 10.5, marginTop: 2 }}
                                                >
                                                    {parent.structureLabel}
                                                </span>
                                            )}
                                            <small>
                                                {parent.permissions.length} permission
                                                {parent.permissions.length > 1 ? 's' : ''} ·{' '}
                                                {parent.assignedUsersCount} utilisateur
                                                {parent.assignedUsersCount > 1 ? 's' : ''}
                                                {parent.permissionsLocked ? ' · Protégé' : ''}
                                            </small>
                                        </button>

                                        {/* Sub-roles indented inside this big role */}
                                        {(children.length > 0 || canWrite) && (
                                            <div
                                                style={{
                                                    marginLeft: 14,
                                                    paddingLeft: 10,
                                                    borderLeft: '2px solid #D3E3EC',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: 5,
                                                }}
                                            >
                                                {children.map((sub) => (
                                                    <button
                                                        key={sub.id}
                                                        type="button"
                                                        className={`pret-role-btn${selectedRole?.id === sub.id ? ' active' : ''
                                                            }`}
                                                        style={{ padding: '8px 10px' }}
                                                        onClick={() => setSelectedId(sub.id)}
                                                    >
                                                        <strong style={{ fontSize: 13 }}>{sub.name}</strong>
                                                        {sub.structureLabel ? (
                                                            <span
                                                                className="pret-badge navy"
                                                                style={{
                                                                    alignSelf: 'flex-start',
                                                                    fontSize: 10.5,
                                                                    marginTop: 2,
                                                                }}
                                                            >
                                                                {sub.structureLabel}
                                                            </span>
                                                        ) : (
                                                            <span
                                                                className="pret-badge"
                                                                style={{
                                                                    alignSelf: 'flex-start',
                                                                    fontSize: 10.5,
                                                                    marginTop: 2,
                                                                }}
                                                            >
                                                                Toutes structures
                                                            </span>
                                                        )}
                                                        <small>
                                                            {sub.permissions.length} perm. · {sub.assignedUsersCount}{' '}
                                                            util.
                                                        </small>
                                                    </button>
                                                ))}
                                                {canWrite && (
                                                    <button
                                                        type="button"
                                                        className="pret-btn small secondary"
                                                        style={{
                                                            justifyContent: 'flex-start',
                                                            fontSize: 12,
                                                            padding: '5px 10px',
                                                        }}
                                                        onClick={() => openCreateModal(parent)}
                                                    >
                                                        <PretIcon name="plus" size={12} /> Ajouter un sous-rôle
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </aside>

                    {selectedRole ? (
                        <div className="pret-stack">
                            <div className="pret-panel">
                                <form onSubmit={handleSaveDetails} className="pret-stack">
                                    <div className="pret-panel-head" style={{ marginBottom: 0 }}>
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                                <h3 className="pret-panel-title" style={{ margin: 0 }}>
                                                    {selectedRole.name}{' '}
                                                    <span className="pret-code">{selectedRole.code}</span>
                                                </h3>
                                                {selectedRole.parentRoleName && (
                                                    <span className="pret-badge pink">
                                                        Sous-rôle de : {selectedRole.parentRoleName}
                                                    </span>
                                                )}
                                                {selectedRole.structureLabel && (
                                                    <span className="pret-badge navy">
                                                        Structure : {selectedRole.structureLabel}
                                                    </span>
                                                )}
                                            </div>
                                            <span className="pret-sub">
                                                Les autorisations et les structures métier de tous les rôles attribués à
                                                un utilisateur se cumulent.
                                            </span>
                                        </div>
                                        <div className="pret-actions">
                                            {canWrite && !selectedRole.parentRoleId && (
                                                <button
                                                    type="button"
                                                    className="pret-btn small secondary"
                                                    onClick={() => openCreateModal(selectedRole)}
                                                >
                                                    <PretIcon name="plus" size={14} /> Créer un sous-rôle
                                                </button>
                                            )}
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
                                        {!selectedRole.permissionsLocked && (
                                            <div className="pret-field full">
                                                <label>Structure métier associée à ce rôle</label>
                                                <select
                                                    value={editStructureCode}
                                                    onChange={(e) => setEditStructureCode(e.target.value)}
                                                    disabled={!canWrite || saving}
                                                >
                                                    <option value="">
                                                        Aucune
                                                    </option>
                                                    {structures.map((st) => (
                                                        <option key={st.code} value={st.code}>
                                                            {st.label} ({st.code})
                                                        </option>
                                                    ))}
                                                    {editStructureCode &&
                                                        !structures.some((st) => st.code === editStructureCode) && (
                                                            <option value={editStructureCode}>
                                                                {selectedRole.structureLabel || editStructureCode}
                                                            </option>
                                                        )}
                                                </select>
                                                <small style={{ color: 'var(--muted)', fontSize: 12 }}>
                                                    Les utilisateurs affectés à ce rôle ne verront que les prestations
                                                    et demandes relevant de cette structure métier.
                                                </small>
                                            </div>
                                        )}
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
                                            Le rôle Administrateur principal dispose par défaut de l’ensemble des
                                            permissions et reste protégé. Pour créer un{' '}
                                            <strong>sous-administrateur</strong> avec des permissions personnalisées ou
                                            limité à une structure métier, cliquez sur{' '}
                                            <strong>« + Créer un sous-rôle »</strong>.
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

            {/* MODAL: CREATE CUSTOM ROLE OR SUB-ROLE */}
            <PretModal
                open={createOpen}
                title={
                    createParentRole
                        ? `Créer un sous-rôle dans « ${createParentRole.name} »`
                        : 'Créer un nouveau rôle'
                }
                subtitle={
                    createParentRole
                        ? 'Nommez votre sous-rôle, rattachez-le à une structure métier et personnalisez librement ses permissions.'
                        : 'Définissez le nom du rôle, sa structure métier éventuelle et cochez les permissions qu’il accorde.'
                }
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
                            <PretIcon name="check" size={15} />{' '}
                            {saving ? 'Création…' : createParentRole ? 'Créer le sous-rôle' : 'Créer le rôle'}
                        </button>
                    </>
                }
            >
                <form id="pret-create-role-form" onSubmit={handleCreateRole} className="pret-stack">
                    <div className="pret-formgrid">
                        <div className="pret-field">
                            <label>{createParentRole ? 'Nom du sous-rôle *' : 'Nom du rôle *'}</label>
                            <input
                                value={newName}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setNewName(val);
                                    if (!codeManuallyEdited) {
                                        setNewCode(slugifyRoleCode(val, createParentRole?.code));
                                    }
                                }}
                                placeholder={
                                    createParentRole?.code === 'ADMIN'
                                        ? 'ex: Sous-Admin Logement'
                                        : 'ex: Gestionnaire Prêts Sociaux'
                                }
                                maxLength={120}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Code unique *</label>
                            <input
                                value={newCode}
                                onChange={(e) => {
                                    setCodeManuallyEdited(true);
                                    setNewCode(e.target.value.toUpperCase());
                                }}
                                placeholder="Généré automatiquement depuis le nom"
                                maxLength={50}
                                required
                            />
                        </div>
                        <div className="pret-field full">
                            <label>Structure métier associée</label>
                            <select
                                value={newStructureCode}
                                onChange={(e) => setNewStructureCode(e.target.value)}
                            >
                                <option value="">Toutes les structures</option>
                                {structures.map((st) => (
                                    <option key={st.code} value={st.code}>
                                        {st.label} ({st.code})
                                    </option>
                                ))}
                            </select>
                            <small style={{ color: 'var(--muted)', fontSize: 12 }}>
                                Les utilisateurs affectés à ce rôle ne verront que les prestations et dossiers relevant
                                de la structure choisie.
                            </small>
                        </div>
                        <div className="pret-field full">
                            <label>Description</label>
                            <input
                                value={newDesc}
                                onChange={(e) => setNewDesc(e.target.value)}
                                placeholder="Décrivez brièvement le périmètre et les responsabilités…"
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
                message={`Voulez-vous supprimer le rôle « ${deleteTarget?.name} » ? Cette action est impossible si le rôle possède des sous-rôles ou est encore attribué à des utilisateurs.`}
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
