import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/AuthContext';
import { PretAccessProvider, usePretAccess } from '../../hooks/pret/PretAccessContext';
import { PretIcon, type PretIconName } from '../../components/pret/PretIcon';
import { PretToastProvider } from '../../components/pret/PretToast';
import logoFos from '../../assets/logo_fos.png';
import '../../style/pret/pret.css';

interface NavItem {
    to: string;
    end?: boolean;
    label: string;
    icon: PretIconName;
    permission: string;
}

interface NavGroup {
    label: string;
    items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
    {
        label: 'Espace de travail',
        items: [
            { to: '/backoffice/pret', end: true, label: 'Vue d’ensemble', icon: 'grid', permission: 'dashboard:read' },
        ],
    },
    {
        label: 'Traitement métier',
        items: [
            { to: '/backoffice/pret/demandes', label: 'Demandes de prêt', icon: 'file', permission: 'requests:read' },
        ],
    },
    {
        label: 'Paramétrage',
        items: [
            { to: '/backoffice/pret/types', label: 'Types de prestation', icon: 'tag', permission: 'configuration:read' },
            {
                to: '/backoffice/pret/prestations',
                label: 'Prestations & versions',
                icon: 'layers',
                permission: 'configuration:read',
            },
            {
                to: '/backoffice/pret/parametres',
                label: 'Paramètres',
                icon: 'settings',
                permission: 'configuration:read',
            },
        ],
    },
    {
        label: 'Administration',
        items: [
            { to: '/backoffice/pret/utilisateurs', label: 'Utilisateurs', icon: 'users', permission: 'users:read' },
            { to: '/backoffice/pret/adherents', label: 'Adhérents', icon: 'members', permission: 'members:read' },
            { to: '/backoffice/pret/roles', label: 'Rôles & habilitations', icon: 'shield', permission: 'roles:read' },
        ],
    },
];

const PAGE_LABELS: Record<string, string> = {
    pret: 'Vue d’ensemble',
    demandes: 'Demandes de prêt',
    types: 'Types de prestation',
    prestations: 'Prestations & versions',
    parametres: 'Paramètres',
    profil: 'Mon profil',
    utilisateurs: 'Utilisateurs',
    adherents: 'Adhérents',
    roles: 'Rôles & habilitations',
};

const PretShell: React.FC = () => {
    const { user, logout } = useAuth();
    const { access, loading, hasPermission } = usePretAccess();
    const location = useLocation();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const menuRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!menuOpen) return;
        const onPointerDown = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setMenuOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [menuOpen]);

    useEffect(() => {
        setMenuOpen(false);
    }, [location.pathname]);

    const segments = location.pathname.split('/').filter(Boolean);
    const lastSegment = segments[segments.length - 1] || 'pret';
    const currentLabel =
        PAGE_LABELS[lastSegment] ||
        (segments.includes('types')
            ? 'Configuration du type de prestation'
            : segments.includes('prestations')
            ? 'Paramétrage de la prestation'
            : 'Module Prêt');

    const visibleGroups = NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => hasPermission(item.permission)),
    })).filter((group) => group.items.length > 0);

    const baseRoleLabel =
        access?.roleNames && access.roleNames.length > 0
            ? access.roleNames.join(', ')
            : user?.profil || 'Back-Office';
    const roleSubtitle = access?.niveauIntervention
        ? `${baseRoleLabel} · Niv. ${access.niveauIntervention}`
        : baseRoleLabel;

    return (
        <div className="pret-bo">
            <header className="pret-bo-header">
                <div className="pret-bo-brand">
                    <img src={logoFos} alt="FOS-MEF" className="pret-bo-brand-logo" />
                    <div>
                        <h1>Module Prêts & Dons — Back-Office</h1>
                        <small>Plateforme KHADAMAT · Espace de gestion</small>
                    </div>
                </div>
                <div className="pret-bo-header-actions">
                    <div className="pret-user-menu" ref={menuRef}>
                        <button
                            type="button"
                            className={`pret-user-trigger${menuOpen ? ' open' : ''}`}
                            onClick={() => setMenuOpen((v) => !v)}
                            aria-expanded={menuOpen}
                            aria-haspopup="menu"
                        >
                            <span className="pret-user-avatar" aria-hidden="true">
                                <PretIcon name="user" size={16} />
                            </span>
                            <span className="pret-user-meta">
                                <strong>
                                    {user?.prenom} {user?.nom}
                                </strong>
                                <small>{roleSubtitle}</small>
                            </span>
                            <span className="pret-user-caret">
                                <PretIcon name="chevronDown" size={14} />
                            </span>
                        </button>

                        {menuOpen && (
                            <div className="pret-user-dropdown" role="menu">
                                {(access?.structureLabel || access?.niveauIntervention) && (
                                    <>
                                        <div
                                            style={{
                                                padding: '8px 12px',
                                                fontSize: 12,
                                                color: 'var(--muted, #5C707C)',
                                                lineHeight: 1.4,
                                            }}
                                        >
                                            {access.structureLabel && (
                                                <div style={{ fontWeight: 600, color: 'var(--fos-navy, #025373)' }}>
                                                    {access.structureLabel}
                                                </div>
                                            )}
                                            {access.niveauIntervention && (
                                                <div>
                                                    Niveau d’intervention : <strong>Niveau {access.niveauIntervention}</strong>
                                                </div>
                                            )}
                                        </div>
                                        <div className="pret-user-dropdown-divider" />
                                    </>
                                )}
                                <button
                                    type="button"
                                    role="menuitem"
                                    className="pret-user-dropdown-item"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        navigate('/backoffice/pret/profil');
                                    }}
                                >
                                    <PretIcon name="user" size={15} />
                                    <span>Mon profil</span>
                                </button>
                                <div className="pret-user-dropdown-divider" />
                                <button
                                    type="button"
                                    role="menuitem"
                                    className="pret-user-dropdown-item danger"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        logout();
                                    }}
                                >
                                    <PretIcon name="logout" size={15} />
                                    <span>Déconnexion</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            <div className={`pret-bo-body${sidebarCollapsed ? ' collapsed' : ''}`}>
                <aside className={`pret-bo-sidebar${sidebarCollapsed ? ' collapsed' : ''}`}>
                    <div className="pret-sidebar-toggle-row">
                        <button
                            type="button"
                            className="pret-sidebar-toggle-btn"
                            onClick={() => setSidebarCollapsed((v) => !v)}
                            title={sidebarCollapsed ? 'Ouvrir le menu' : 'Réduire le menu'}
                            aria-label={sidebarCollapsed ? 'Ouvrir le menu' : 'Réduire le menu'}
                        >
                            <span
                                className={`pret-sidebar-toggle-icon${sidebarCollapsed ? ' rotated' : ''}`}
                            >
                                <PretIcon name="chevron" size={15} />
                            </span>
                        </button>
                    </div>

                    <nav aria-label="Menu Module Prêt">
                        {loading ? (
                            <div style={{ padding: '10px 12px', fontSize: 12.5, color: '#5C707C' }}>
                                {sidebarCollapsed ? '…' : 'Chargement du menu…'}
                            </div>
                        ) : (
                            visibleGroups.map((group) => (
                                <div key={group.label}>
                                    {!sidebarCollapsed && (
                                        <div className="pret-side-group">{group.label}</div>
                                    )}
                                    {group.items.map((item) => (
                                        <NavLink
                                            key={item.to}
                                            to={item.to}
                                            end={item.end}
                                            title={item.label}
                                            className={({ isActive }) =>
                                                `pret-side-link${isActive ? ' active' : ''}`
                                            }
                                        >
                                            <PretIcon name={item.icon} size={16} />
                                            <span>{item.label}</span>
                                        </NavLink>
                                    ))}
                                </div>
                            ))
                        )}
                    </nav>

                    <div className="pret-sidebar-bottom">
                        <Link
                            to="/backoffice"
                            className="pret-side-link"
                            title="Toutes les prestations"
                        >
                            <PretIcon name="back" size={16} />
                            <span>Toutes les prestations</span>
                        </Link>
                    </div>
                </aside>

                <main className="pret-bo-main">
                    <div className="pret-crumbs">
                        <Link to="/backoffice">Khadamat</Link>
                        <PretIcon name="chevron" size={14} />
                        <Link to="/backoffice/pret">Module Prêt</Link>
                        <PretIcon name="chevron" size={14} />
                        <span>{currentLabel}</span>
                    </div>
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

const PretLayout: React.FC = () => (
    <PretToastProvider>
        <PretAccessProvider>
            <PretShell />
        </PretAccessProvider>
    </PretToastProvider>
);

export default PretLayout;
