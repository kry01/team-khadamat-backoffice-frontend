import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { pretAdherentApi, pretPrestationApi, pretTypeApi, pretUserApi } from '../../api/pret/pretApi';
import { PretIcon } from '../../components/pret/PretIcon';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type { PretPrestationItem } from '../../model/pret/pretTypes';

const PretDashboardPage: React.FC = () => {
    const { access, loading: accessLoading, hasPermission } = usePretAccess();

    const canSeeConfig = hasPermission('configuration:read');
    const canSeeUsers = hasPermission('users:read');
    const canSeeMembers = hasPermission('members:read');
    const canSeeRoles = hasPermission('roles:read');
    const canSeeRequests = hasPermission('requests:read');

    const [loading, setLoading] = useState(true);
    const [typesCount, setTypesCount] = useState<number | null>(null);
    const [prestations, setPrestations] = useState<PretPrestationItem[]>([]);
    const [usersCount, setUsersCount] = useState<number | null>(null);
    const [adherentsCount, setAdherentsCount] = useState<number | null>(null);

    useEffect(() => {
        if (accessLoading) return;
        let active = true;

        const jobs: Promise<void>[] = [];
        if (canSeeConfig) {
            jobs.push(
                pretTypeApi.list().then((res) => {
                    if (active) setTypesCount(res.length);
                }).catch(() => undefined),
                pretPrestationApi.list().then((res) => {
                    if (active) setPrestations(res);
                }).catch(() => undefined)
            );
        }
        if (canSeeUsers) {
            jobs.push(
                pretUserApi.list().then((res) => {
                    if (active) setUsersCount(res.length);
                }).catch(() => undefined)
            );
        }
        if (canSeeMembers) {
            jobs.push(
                pretAdherentApi.list().then((res) => {
                    if (active) setAdherentsCount(res.length);
                }).catch(() => undefined)
            );
        }

        Promise.allSettled(jobs).finally(() => {
            if (active) setLoading(false);
        });

        return () => {
            active = false;
        };
    }, [accessLoading, canSeeConfig, canSeeUsers, canSeeMembers]);

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <h2>Vue d’ensemble — Module Prêts & Dons</h2>
                    <p>
                        Bienvenue {access?.displayName || ''} — retrouvez vos indicateurs et vos accès directs selon
                        vos habilitations.
                    </p>
                </div>
                {canSeeConfig && (
                    <div className="pret-actions">
                        <Link to="/backoffice/pret/prestations" className="pret-btn">
                            <PretIcon name="settings" size={15} /> Paramétrer les prêts
                        </Link>
                    </div>
                )}
            </div>

            <div className="pret-metrics">
                {canSeeRequests && (
                    <div className="pret-metric-card">
                        <div>
                            <div className="pret-metric-label">Demandes de prêt</div>
                            <div className="pret-metric-value">0</div>
                            <div className="pret-metric-sub">En attente d’instruction</div>
                        </div>
                        <span className="pret-metric-icon">
                            <PretIcon name="file" size={20} />
                        </span>
                    </div>
                )}

                {canSeeConfig && (
                    <>
                        <div className="pret-metric-card">
                            <div>
                                <div className="pret-metric-label">Types de prestation</div>
                                <div className="pret-metric-value">{loading ? '…' : typesCount ?? 0}</div>
                                <div className="pret-metric-sub">Pôles configurés</div>
                            </div>
                            <span className="pret-metric-icon">
                                <PretIcon name="tag" size={20} />
                            </span>
                        </div>

                        <div className="pret-metric-card">
                            <div>
                                <div className="pret-metric-label">Prestations Prêt / Don</div>
                                <div className="pret-metric-value">{loading ? '…' : prestations.length}</div>
                                <div className="pret-metric-sub">
                                    {prestations.filter((p) => p.active).length} active(s) au catalogue
                                </div>
                            </div>
                            <span className="pret-metric-icon">
                                <PretIcon name="layers" size={20} />
                            </span>
                        </div>
                    </>
                )}

                {canSeeUsers && (
                    <div className="pret-metric-card">
                        <div>
                            <div className="pret-metric-label">Utilisateurs Back-Office</div>
                            <div className="pret-metric-value">{loading ? '…' : usersCount ?? 0}</div>
                            <div className="pret-metric-sub">Comptes gestionnaires</div>
                        </div>
                        <span className="pret-metric-icon">
                            <PretIcon name="users" size={20} />
                        </span>
                    </div>
                )}

                {canSeeMembers && (
                    <div className="pret-metric-card">
                        <div>
                            <div className="pret-metric-label">Adhérents référencés</div>
                            <div className="pret-metric-value">{loading ? '…' : adherentsCount ?? 0}</div>
                            <div className="pret-metric-sub">Fiches actives</div>
                        </div>
                        <span className="pret-metric-icon">
                            <PretIcon name="members" size={20} />
                        </span>
                    </div>
                )}
            </div>

            <div className="pret-grid-2">
                {canSeeConfig ? (
                    <div className="pret-table-wrap">
                        <div className="pret-toolbar" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                            <h3 className="pret-panel-title">Catalogue des prestations</h3>
                            <Link to="/backoffice/pret/prestations" className="pret-btn small secondary">
                                Tout voir
                            </Link>
                        </div>
                        <div className="pret-table-scroll">
                            <table className="pret-table">
                                <thead>
                                    <tr>
                                        <th>Code & Intitulé</th>
                                        <th>Type</th>
                                        <th>Versions</th>
                                        <th>Statut</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {prestations.length === 0 ? (
                                        <tr>
                                            <td colSpan={4}>
                                                <div className="pret-empty">
                                                    <strong>
                                                        {loading ? 'Chargement…' : 'Aucune prestation configurée'}
                                                    </strong>
                                                    Créez d’abord un type de prestation puis votre première prestation.
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        prestations.slice(0, 6).map((p) => (
                                            <tr key={p.id}>
                                                <td>
                                                    <strong>{p.label}</strong>{' '}
                                                    <span className="pret-code">{p.code}</span>
                                                    {p.labelAr && <span className="pret-sub">{p.labelAr}</span>}
                                                </td>
                                                <td>{p.templateLabel}</td>
                                                <td>
                                                    {p.versions.map((v) => (
                                                        <span
                                                            key={v.id}
                                                            className="pret-badge warning"
                                                            style={{ marginRight: 4 }}
                                                        >
                                                            v{v.versionNumber} · {v.status}
                                                        </span>
                                                    ))}
                                                </td>
                                                <td>
                                                    <span className={`pret-badge ${p.active ? 'success' : 'danger'}`}>
                                                        {p.active ? 'Actif' : 'Désactivé'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : (
                    <div className="pret-panel pret-stack">
                        <h3 className="pret-panel-title">Derniers dossiers à traiter</h3>
                        <div className="pret-empty">
                            <strong>Aucun dossier en attente</strong>
                            Les demandes soumises par les adhérents apparaîtront ici pour instruction.
                        </div>
                    </div>
                )}

                <div className="pret-stack">
                    <div className="pret-panel">
                        <div className="pret-panel-head">
                            <h3 className="pret-panel-title">Accès rapides</h3>
                        </div>
                        <div className="pret-stack" style={{ gap: 10 }}>
                            {canSeeRequests && (
                                <Link to="/backoffice/pret/demandes" className="pret-btn secondary">
                                    <PretIcon name="file" size={15} /> Consulter les demandes de prêt
                                </Link>
                            )}
                            {canSeeMembers && (
                                <Link to="/backoffice/pret/adherents" className="pret-btn secondary">
                                    <PretIcon name="members" size={15} /> Gérer les adhérents
                                </Link>
                            )}
                            {canSeeUsers && (
                                <Link to="/backoffice/pret/utilisateurs" className="pret-btn secondary">
                                    <PretIcon name="users" size={15} /> Gérer les utilisateurs
                                </Link>
                            )}
                            {canSeeRoles && (
                                <Link to="/backoffice/pret/roles" className="pret-btn secondary">
                                    <PretIcon name="shield" size={15} /> Gérer les rôles & habilitations
                                </Link>
                            )}
                            {canSeeConfig && (
                                <>
                                    <Link to="/backoffice/pret/types" className="pret-btn secondary">
                                        <PretIcon name="tag" size={15} /> Gérer les types de prestation
                                    </Link>
                                    <Link to="/backoffice/pret/prestations" className="pret-btn navy">
                                        <PretIcon name="plus" size={15} /> Créer une prestation Prêt / Don
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="pret-panel">
                        <div className="pret-panel-head">
                            <h3 className="pret-panel-title">Votre espace connecté</h3>
                        </div>
                        <div className="pret-datalist">
                            <div>
                                <span>Utilisateur</span>
                                <strong>{access?.displayName || '—'}</strong>
                            </div>
                            <div>
                                <span>Rôles attribués</span>
                                <strong>{access?.roleNames?.join(', ') || '—'}</strong>
                            </div>
                            <div>
                                <span>Structure métier</span>
                                <strong>
                                    {access?.structureLabel ||
                                        (access?.profil === 'ADMIN' || access?.profil === 'DAF'
                                            ? 'Accès transversal (toutes structures)'
                                            : 'Non rattachée')}
                                </strong>
                            </div>
                            {access?.niveauIntervention && (
                                <div>
                                    <span>Niveau d’intervention</span>
                                    <strong>
                                        Niveau {access.niveauIntervention}
                                        {access.niveauIntervention === 2
                                            ? ' — Supervision & transmission DAF'
                                            : ' — Instruction & validation individuelle'}
                                    </strong>
                                </div>
                            )}
                            <div>
                                <span>Autorisations actives</span>
                                <strong>{access ? access.permissions.length : '—'}</strong>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PretDashboardPage;
