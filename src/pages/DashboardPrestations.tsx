/*
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    BiSun,
    BiCalendar,
    BiLaptop,
    BiChevronRight,
    BiUser,
    BiMenu,
    BiLock,
    BiLogOut,
} from 'react-icons/bi';

import { useAuth } from '../hooks/AuthContext';
import '../style/DashboardPrestations.css';

interface PrestationCard {
    id: string;
    titre: string;
    description: string;
    icone: React.ReactNode;
    route: string;
    disponible: boolean;
}

const DashboardPrestations: React.FC = () => {
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const [showUserMenu, setShowUserMenu] = useState(false);
    const [showChangePasswordModal, setShowChangePasswordModal] =
        useState(false);

    const prestations: PrestationCard[] = [
        {
            id: 'estivage-ete',
            titre: 'Estivage Été',
            description:
                'Gestion des dossiers, sélections et virements pour la saison estivale',
            icone: <BiSun size={32} />,
            route: '/backoffice',
            disponible: true,
        },
        {
            id: 'estivage-hors-ete',
            titre: 'Estivage Hors Été',
            description:
                'Gestion des dossiers pour les périodes hors saison estivale',
            icone: <BiCalendar size={32} />,
            route: '/backoffice/horsEte',
            disponible: true,
        },
        {
            id: 'subvention-pc',
            titre: 'Subvention PC',
            description:
                "Traitement des demandes de subvention pour l'achat d'un ordinateur ou d'une tablette",
            icone: <BiLaptop size={32} />,
            route: '/backoffice/subvention-pc',
            disponible: true,
        },
    ];

    /!**
     * Retourne le libellé du profil utilisateur
     *!/
    const getProfilLibelle = (profil?: string) => {
        switch (profil) {
            case 'ADMIN':
                return 'Administrateur';

            case 'DPS':
                return 'DPS';

            case 'DAF':
                return 'DAF';

            case 'GESTIONNAIRE':
                return 'Gestionnaire';

            default:
                return profil || 'Utilisateur';
        }
    };

    /!**
     * Déconnexion
     *!/
    const handleLogout = () => {
        setShowUserMenu(false);

        if (logout) {
            logout();
        }

        navigate('/login');
    };

    /!**
     * Ouvre le modal de changement de mot de passe
     *!/
    const handleChangePassword = () => {
        setShowUserMenu(false);
        setShowChangePasswordModal(true);
    };

    return (
        <div className="dashboard-page">

            {/!* =========================
          HEADER
      ========================== *!/}
            <div className="dashboard-header">

                <div className="row align-items-center">

                    {/!* Titre *!/}
                    <div className="col-md-8">
                        <h2>Tableau de bord des prestations</h2>

                        <p className="text-muted mb-0">
                            Bienvenue {user?.prenom} — sélectionnez une prestation à gérer
                        </p>
                    </div>

                    {/!* =========================
              MENU UTILISATEUR
          ========================== *!/}
                    <div className="col-md-4">
                        <div className="user-menu-container">

                            <div
                                className="user-info"
                                onClick={() => setShowUserMenu(!showUserMenu)}
                            >

                                <div className="user-avatar">
                                    <BiUser />
                                </div>

                                <div className="user-details">

                  <span className="user-name">
                    {user?.prenom} {user?.nom}
                  </span>

                                    <span className="user-profile">
                    {getProfilLibelle(user?.profil)}
                  </span>

                                </div>

                                <BiMenu className="menu-icon" />

                            </div>

                            {/!* Dropdown *!/}
                            {showUserMenu && (
                                <div className="user-dropdown">

                                    <div className="dropdown-header">
                                        <strong>
                                            {user?.prenom} {user?.nom}
                                        </strong>

                                        <small>
                                            {getProfilLibelle(user?.profil)}
                                        </small>
                                    </div>

                                    <div className="dropdown-divider" />

                                    <button
                                        type="button"
                                        className="dropdown-item"
                                        onClick={handleChangePassword}
                                    >
                                        <BiLock className="me-2" />
                                        Changer mot de passe
                                    </button>

                                    <button
                                        type="button"
                                        className="dropdown-item text-danger"
                                        onClick={handleLogout}
                                    >
                                        <BiLogOut className="me-2" />
                                        Déconnexion
                                    </button>

                                </div>
                            )}

                        </div>
                    </div>

                </div>
            </div>

            {/!* =========================
          PRESTATIONS
      ========================== *!/}
            <div className="prestations-grid">

                {prestations.map((p) => (

                    <div
                        key={p.id}
                        className={`prestation-card ${
                            !p.disponible
                                ? 'prestation-card-disabled'
                                : ''
                        }`}
                        onClick={() =>
                            p.disponible && navigate(p.route)
                        }
                    >

                        <div className="prestation-card-icon">
                            {p.icone}
                        </div>

                        <div className="prestation-card-content">

                            <h4>{p.titre}</h4>

                            <p>{p.description}</p>

                            {!p.disponible && (
                                <span className="badge-bientot">
                  Bientôt disponible
                </span>
                            )}

                        </div>

                        {p.disponible && (
                            <BiChevronRight
                                className="prestation-card-arrow"
                                size={24}
                            />
                        )}

                    </div>

                ))}

            </div>

            {/!* =========================
          MODAL CHANGEMENT MOT DE PASSE
      ========================== *!/}

            {showChangePasswordModal && (
                <div className="modal-overlay">

                    <div className="change-password-modal">

                        <div className="modal-header">
                            <h5>Changer mot de passe</h5>

                            <button
                                type="button"
                                className="btn-close"
                                onClick={() =>
                                    setShowChangePasswordModal(false)
                                }
                            />
                        </div>

                        <div className="modal-body">

                            {/!*
                Remplace cette partie par ton composant
                existant de changement de mot de passe.
              *!/}

                            <p>
                                Formulaire de changement de mot de passe
                            </p>

                        </div>

                    </div>

                </div>
            )}

        </div>
    );
};

export default DashboardPrestations;
*/
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    BiSun,
    BiCalendar,
    BiLaptop,
    BiChat,
    BiWallet,
    BiChevronRight,
    BiUser,
    BiMenu,
    BiLock,
    BiLogOut,
} from 'react-icons/bi';

import { useAuth } from '../hooks/AuthContext';
import '../style/DashboardPrestations.css';
import ChangePasswordModal from './ChangePasswordModal';

interface PrestationCard {
    id: string;
    titre: string;
    description: string;
    icone: React.ReactNode;
    route: string;
    disponible: boolean;
}

const DashboardPrestations: React.FC = () => {
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const [showUserMenu, setShowUserMenu] = useState(false);
    const [showChangePasswordModal, setShowChangePasswordModal] =
        useState(false);

    const prestations: PrestationCard[] = [
        {
            id: 'estivage-ete',
            titre: 'Estivage Été',
            description:
                'Gestion des dossiers, sélections et virements pour la saison estivale',
            icone: <BiSun size={32} />,
            route: '/backoffice/ete',
            disponible: true,
        },
        {
            id: 'estivage-hors-ete',
            titre: 'Estivage Hors Été',
            description:
                'Gestion des dossiers pour les périodes hors saison estivale',
            icone: <BiCalendar size={32} />,
            route: '/backoffice/horsEte',
            disponible: true,
        },
        {
            id: 'subvention-pc',
            titre: 'Subvention Achat PC',
            description:
                "Traitement des demandes de subvention pour l'achat d'un ordinateur ou d'une tablette",
            icone: <BiLaptop size={32} />,
            route: '/backoffice/subvention-pc',
            disponible: true,
        },
        {
            id: 'chatbot',
            titre: 'Assistant des adhérents',
            description:
                'Questions posées au chatbot, réponses à rédiger et statistiques',
            icone: <BiChat size={32} />,
            route: '/backoffice/chatbot',
            disponible: true,
        },
        {
            id: 'pret',
            titre: 'Prêts & Dons',
            description:
                'Paramétrage des types et prestations de prêt/don, demandes, utilisateurs et adhérents',
            icone: <BiWallet size={32} />,
            route: '/backoffice/pret',
            disponible: true,
        },
    ];

    /**
     * Retourne le libellé du profil utilisateur
     */
    const getProfilLibelle = (profil?: string) => {
        switch (profil) {
            case 'ADMIN':
                return 'Administrateur';

            case 'DPS':
                return 'DPS';

            case 'DAF':
                return 'DAF';

            case 'GESTIONNAIRE':
                return 'Gestionnaire';

            default:
                return profil || 'Utilisateur';
        }
    };

    /**
     * Déconnexion
     */
    const handleLogout = () => {
        setShowUserMenu(false);

        if (logout) {
            logout();
        }

        navigate('/login');
    };

    /**
     * Ouvre le modal de changement de mot de passe
     */
    const handleChangePassword = () => {
        setShowUserMenu(false);
        setShowChangePasswordModal(true);
    };

    return (
        <div className="dashboard-page">

            {/* =========================
          HEADER
      ========================== */}
            <div className="dashboard-header">

                <div className="row align-items-center">

                    {/* Titre */}
                    <div className="col-md-8">
                        <h2>Tableau de bord des prestations</h2>

                        <p className="text-muted mb-0">
                            Bienvenue {user?.nom} — sélectionnez une prestation à gérer
                        </p>
                    </div>

                    {/* =========================
              MENU UTILISATEUR
          ========================== */}
                    <div className="col-md-4">
                        <div className="user-menu-container">

                            <div
                                className="user-info"
                                onClick={() => setShowUserMenu(!showUserMenu)}
                            >

                                <div className="user-avatar">
                                    <BiUser />
                                </div>

                                <div className="user-details">

                                    <span className="user-name">
                                        {user?.prenom} {user?.nom}
                                    </span>

                                    <span className="user-profile">
                                        {getProfilLibelle(user?.profil)}
                                    </span>

                                </div>

                                <BiMenu className="menu-icon" />

                            </div>

                            {/* Dropdown */}
                            {showUserMenu && (
                                <div className="user-dropdown">

                                    <div className="dropdown-header">
                                        <strong>
                                            {user?.prenom} {user?.nom}
                                        </strong>

                                        <small>
                                            {getProfilLibelle(user?.profil)}
                                        </small>
                                    </div>

                                    <div className="dropdown-divider" />

                                    <button
                                        type="button"
                                        className="dropdown-item"
                                        onClick={handleChangePassword}
                                    >
                                        <BiLock className="me-2" />
                                        Changer mot de passe
                                    </button>

                                    <button
                                        type="button"
                                        className="dropdown-item text-danger"
                                        onClick={handleLogout}
                                    >
                                        <BiLogOut className="me-2" />
                                        Déconnexion
                                    </button>

                                </div>
                            )}

                        </div>
                    </div>

                </div>
            </div>

            {/* =========================
          PRESTATIONS
      ========================== */}
            <div className="prestations-grid">

                {prestations.map((p) => (

                    <div
                        key={p.id}
                        className={`prestation-card ${!p.disponible
                            ? 'prestation-card-disabled'
                            : ''
                            }`}
                        onClick={() =>
                            p.disponible && navigate(p.route)
                        }
                    >

                        <div className="prestation-card-icon">
                            {p.icone}
                        </div>

                        <div className="prestation-card-content">

                            <h4>{p.titre}</h4>

                            <p>{p.description}</p>

                            {!p.disponible && (
                                <span className="badge-bientot">
                                    Bientôt disponible
                                </span>
                            )}

                        </div>

                        {p.disponible && (
                            <BiChevronRight
                                className="prestation-card-arrow"
                                size={24}
                            />
                        )}

                    </div>

                ))}

            </div>

            <ChangePasswordModal
                isOpen={showChangePasswordModal}
                onClose={() => setShowChangePasswordModal(false)}
                userId={user?.id || 0}
                onSuccess={() => {
                    // Optionnel: actions après succès
                    console.log('Mot de passe changé avec succès');
                }}
            />

        </div>
    );
};

export default DashboardPrestations;
