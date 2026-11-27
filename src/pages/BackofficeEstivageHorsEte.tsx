import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BiSearch,
  BiFilter,
  BiBuilding,
  BiFile,
  BiDetail,
  BiCalendar,
  BiRefresh,
  BiFolderOpen,
  BiUser,
  BiLogOut,
  BiLock,
  BiMenu,
  BiDownload,
  BiTime,
} from 'react-icons/bi';

import { useAuth } from '../hooks/AuthContext';
import AlertModal from '../components/AlertModal';
import ChangePasswordModal from './ChangePasswordModal';

import CentreEstivageApi from '../api/CentreEstivageApi';
import AppartementApi from '../api/AppartementApi';
import DossierEstivageHorsEteApi from '../api/DossierEstivageHorsEteApi';

import type { DossierEstivageHorsEte } from '../model/DossierEstivageHorsEte';

import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

import '../style/BackofficeEstivage.css';


const BackofficeEstivageHorsEte: React.FC = () => {
  const { user, logout } = useAuth();

  /*
   * ============================================================
   * ETAT
   * ============================================================
   */

  const [dossiers, setDossiers] = useState<DossierEstivageHorsEte[]>([]);
  const [filteredDossiers, setFilteredDossiers] =
    useState<DossierEstivageHorsEte[]>([]);

  const [centres, setCentres] = useState<any[]>([]);
  const [appartements, setAppartements] = useState<any[]>([]);

  const [loadingDossiers, setLoadingDossiers] = useState(true);
  const [loadingCentres, setLoadingCentres] = useState(true);
  const [loadingAppartements, setLoadingAppartements] = useState(true);

  const [selectedDossier, setSelectedDossier] =
    useState<DossierEstivageHorsEte | null>(null);

  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] =
    useState(false);

  const [showAlert, setShowAlert] = useState(false);

  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    type: 'info' as 'info' | 'warning' | 'success' | 'error',
  });

  /*
   * ============================================================
   * FILTRES
   * ============================================================
   */

  const [filters, setFilters] = useState({
    annee: '',
    centreId: '',
    statut: '',
    dateReservation: '',
    dateEntree: '',
    dateDepart: '',
    recherche: '',
  });

  /*
   * ============================================================
   * PAGINATION
   * ============================================================
   */

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  /*
   * ============================================================
   * ALERT
   * ============================================================
   */

  const showAlertModal = useCallback(
    (
      title: string,
      message: string,
      type: 'info' | 'warning' | 'success' | 'error'
    ) => {
      setAlertConfig({
        title,
        message,
        type,
      });

      setShowAlert(true);
    },
    []
  );

  /*
   * ============================================================
   * CHARGEMENT DES DOSSIERS
   * ============================================================
   */

  const fetchDossiers = useCallback(async () => {
    try {
      setLoadingDossiers(true);

      const response =
        await DossierEstivageHorsEteApi.getAllDossierEstivageHorsEtes();

      const data = response.data || [];

      setDossiers(data);
    } catch (error) {
      console.error(
        'Erreur lors du chargement des dossiers Hors Été :',
        error
      );

      showAlertModal(
        'Erreur',
        'Impossible de charger les dossiers Hors Été.',
        'error'
      );
    } finally {
      setLoadingDossiers(false);
    }
  }, [showAlertModal]);

  /*
   * ============================================================
   * CHARGEMENT DES CENTRES
   * ============================================================
   */

  const fetchCentres = useCallback(async () => {
    try {
      setLoadingCentres(true);

      const response =
        await CentreEstivageApi.getAllCentreEstivages();

      const data = response.data || [];

      const centresEstivage = data.filter(
        (centre: any) =>
          centre.typeLogement === 'Centre estivage'
      );

      setCentres(centresEstivage);
    } catch (error) {
      console.error(
        'Erreur lors du chargement des centres :',
        error
      );

      showAlertModal(
        'Erreur',
        'Impossible de charger les centres.',
        'error'
      );
    } finally {
      setLoadingCentres(false);
    }
  }, [showAlertModal]);

  /*
   * ============================================================
   * CHARGEMENT DES APPARTEMENTS
   * ============================================================
   *
   * Table source :
   * [fosmef_prestation].[dbo].[appartement]
   * (id, description, disponible, nb_places,
   *  numero_appartement, prix2, prix_haute_saison,
   *  centre_estivage_id, code)
   *
   * On récupère tous les appartements une seule fois,
   * puis on fait le lookup dossier.appartementId -> appartement.id
   * pour afficher numero_appartement au lieu de l'id brut.
   */

  const fetchAppartements = useCallback(async () => {
    try {
      setLoadingAppartements(true);

      // Récupérer tous les appartements une seule fois
      const allAppartementsResponse =
        await AppartementApi.getAllAppartements();

      const data = allAppartementsResponse.data || [];

      setAppartements(data);
    } catch (error) {
      console.error(
        'Erreur lors du chargement des appartements :',
        error
      );

      showAlertModal(
        'Erreur',
        'Impossible de charger les appartements.',
        'error'
      );
    } finally {
      setLoadingAppartements(false);
    }
  }, [showAlertModal]);

  /*
   * ============================================================
   * INITIALISATION
   * ============================================================
   */

  useEffect(() => {
    fetchDossiers();
    fetchCentres();
    fetchAppartements();
  }, [fetchDossiers, fetchCentres, fetchAppartements]);

  /*
   * ============================================================
   * UTILITAIRES RESERVATION
   * ============================================================
   */

  const getReservation = (dossier: any): any => {
    return dossier?.reservation || dossier?.reservations?.[0] || null;
  };

  /*
   * ============================================================
   * COMPARAISON DE DATE (jour exact, sans heure)
   * ============================================================
   */

  const isSameDay = (
    dateValue: any,
    targetDateStr: string
  ): boolean => {
    if (!dateValue) {
      return false;
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return false;
    }

    const target = new Date(targetDateStr);

    return (
      date.getFullYear() === target.getFullYear() &&
      date.getMonth() === target.getMonth() &&
      date.getDate() === target.getDate()
    );
  };

  const getCentre = (dossier: any): any => {
    const reservation = getReservation(dossier);

    return (
      reservation?.centre ||
      reservation?.appartement?.centre ||
      dossier?.centre ||
      dossier?.appartement?.centre ||
      null
    );
  };

  const getAppartement = (dossier: any): any => {
    const reservation = getReservation(dossier);

    return (
      reservation?.appartement ||
      dossier?.appartement ||
      null
    );
  };

  const getPeriode = (dossier: any): any => {
    const reservation = getReservation(dossier);

    return (
      reservation?.periode ||
      dossier?.periode ||
      null
    );
  };

  const getDuree = (dossier: any): number | string | null => {
    const reservation = getReservation(dossier);
    const periode = getPeriode(dossier);

    return (
      reservation?.duree ??
      periode?.duree ??
      dossier?.duree ??
      null
    );
  };

  const getCentreId = (dossier: any): number | null => {
    if (dossier?.centreId == null) {
      return null;
    }

    return Number(dossier.centreId);
  };

  const getCentreNom = (dossier: any): string => {
    const centreId = getCentreId(dossier);

    if (centreId == null) {
      return '-';
    }

    const centre = centres.find(
      (centre: any) => Number(centre.id) === centreId
    );

    return centre?.nom || '-';
  };

  const getAppartementNom = (dossier: any): string => {
    const appartement = getAppartement(dossier);

    return (
      appartement?.nom ||
      appartement?.numero ||
      appartement?.reference ||
      appartement?.libelle ||
      '-'
    );
  };

  /*
   * Lookup dossier.appartementId -> table appartement.id
   * Renvoie le "numero_appartement" (ou son équivalent
   * camelCase numeroAppartement) au lieu de l'id brut.
   */
  const getAppartementId = (dossier: any): number | null => {
    if (dossier?.appartementId == null) {
      return null;
    }

    return Number(dossier.appartementId);
  };

  const getAppartementNumero = (dossier: any): string => {
    const appartementId = getAppartementId(dossier);

    if (appartementId == null) {
      return '-';
    }

    const appartement = appartements.find(
      (appartement: any) =>
        Number(appartement.id) === appartementId
    );

    return (
      appartement?.numero_appartement ??
      appartement?.numeroAppartement ??
      '-'
    );
  };

  const getDureeLabel = (dossier: any): string => {
    const duree = getDuree(dossier);

    if (
      duree === null ||
      duree === undefined ||
      duree === ''
    ) {
      return '-';
    }

    return `${duree} jour${Number(duree) > 1 ? 's' : ''}`;
  };

  const getPeriodeLabel = (dossier: any): string => {
    const periode = getPeriode(dossier);

    if (!periode) {
      return '-';
    }

    if (periode.libelle) {
      return periode.libelle;
    }

    if (periode.nom) {
      return periode.nom;
    }

    if (periode.dateDebut && periode.dateFin) {
      return `${new Date(
        periode.dateDebut
      ).toLocaleDateString('fr-FR')} - ${new Date(
        periode.dateFin
      ).toLocaleDateString('fr-FR')}`;
    }

    return '-';
  };

  const getMontantTotalLabel = (dossier: any): string => {
    const montant = dossier?.montantTotal;
    return montant != null ? String(montant).replace('.', ',') : '';

    // if (
    //   montant === null ||
    //   montant === undefined ||
    //   montant === ''
    // ) {
    //   return '';
    // }

    // const valeur = Number(montant);

    // if (Number.isNaN(valeur)) {
    //   return String(montant);
    // }

    // return `${valeur.toLocaleString('fr-FR')} `;
  };

  const getServiceNettoyageLabel = (dossier: any): string => {
    const service = dossier?.serviceNettoyage;

    if (
      service === null ||
      service === undefined ||
      service === ''
    ) {
      return '-';
    }

    if (typeof service === 'boolean') {
      return service ? 'Oui' : 'Non';
    }

    if (typeof service === 'number') {
      return service === 1 ? 'Oui' : 'Non';
    }

    const valeur = service.toString().toLowerCase();

    if (['oui', 'true', '1', 'yes'].includes(valeur)) {
      return 'Oui';
    }

    if (['non', 'false', '0', 'no'].includes(valeur)) {
      return 'Non';
    }

    return service.toString();
  };

   const getStatusBadge = (statut: string) => {
    const statusMap: { [key: string]: { class: string, label: string } } = {
      'ENVOYE': { class: 'status-warning', label: 'Envoyé' },
      'SELECTIONNE': { class: 'status-primary', label: 'Sélectionné' },
      'REJETE': { class: 'status-danger', label: 'Rejeté' },
      'REJETE_APRES_SELECTION': { class: 'status-danger', label: 'Rejeté Après sélection' },
      'REJETE_AVANT_SELECTION': { class: 'status-danger', label: 'Rejeté avant sélection' },
      'REJETE_ADHERENT': { class: 'status-danger', label: 'Rejeté par l\'adhérent' },
      'REJET_DEFINITIF': { class: 'status-danger', label: 'Rejet définitif' },
      'REJET_SANS_BENEFICE': { class: 'status-danger', label: 'Rejeté sans bénéfice' },
      'REJET_AVEC_BENEFICE': { class: 'status-danger', label: 'Rejeté avec bénéfice' },
      'REJET_POUR_RESCAN': { class: 'status-danger', label: 'Rejeté pour rescan' },
      'VISE': { class: 'status-success', label: 'Visé' },
      'VIRE': { class: 'status-success', label: 'Viré' },
      'PAYE': { class: 'status-success', label: 'Payé' },
      'DOCS_ENVOYES': { class: 'status-info', label: 'Documents envoyés' },
      'RESCAN': { class: 'status-info', label: 'Documents rescannés' },
      'REJETE_POUR_RESCAN': { class: 'status-danger', label: 'Rejeté pour rescan' },
      'VALIDE': { class: 'status-success', label: 'Validé' },
      'NON_PAYE': { class: 'status-danger', label: 'Non payé' },
    };
    const status = statusMap[statut] || { class: 'status-default', label: statut };
    return <span className={`status-badge ${status.class}`}>{status.label}</span>;
  };

  const getActifRetraiteLabel = (dossier: any): string => {
    const type = dossier?.actifRetraite;

    if (!type) {
      return '-';
    }

    const valeur = type.toString().trim().toUpperCase();

    if (valeur === 'ACT') {
      return 'Actif';
    }

    if (valeur === 'RET') {
      return 'Retraité';
    }

    return type.toString();
  };

  /*
   * ============================================================
   * FILTRES
   * ============================================================
   */

  useEffect(() => {
    let result = [...dossiers];

    if (filters.annee) {
      result = result.filter(
        (dossier: any) =>
          Number(dossier.annee) === Number(filters.annee)
      );
    }

    if (filters.centreId) {
      const centreId = Number(filters.centreId);

      result = result.filter(
        (dossier: any) =>
          getCentreId(dossier) === centreId
      );
    }

    if (filters.statut) {
      result = result.filter(
        (dossier: any) =>
          dossier.dernierStatut === filters.statut
      );
    }

    if (filters.dateReservation) {
      result = result.filter((dossier: any) =>
        isSameDay(dossier.dateCreation, filters.dateReservation)
      );
    }

    if (filters.dateEntree) {
      result = result.filter((dossier: any) =>
        isSameDay(dossier.dateEntree, filters.dateEntree)
      );
    }

    if (filters.dateDepart) {
      result = result.filter((dossier: any) =>
        isSameDay(dossier.dateDepart, filters.dateDepart)
      );
    }

    if (filters.recherche.trim()) {
      const recherche =
        filters.recherche.trim().toLowerCase();

      result = result.filter((dossier: any) => {
        const numeroDossier =
          dossier.numeroDossier?.toString().toLowerCase() || '';

        const matricule =
          dossier.matricule?.toString().toLowerCase() || '';

        const nomPrenom =
          dossier.nomPrenom?.toString().toLowerCase() || '';

        const centre =
          getCentreNom(dossier).toLowerCase();

        const appartement =
          getAppartementNom(dossier).toLowerCase();

        return (
          numeroDossier.includes(recherche) ||
          matricule.includes(recherche) ||
          nomPrenom.includes(recherche) ||
          centre.includes(recherche) ||
          appartement.includes(recherche)
        );
      });
    }

    setFilteredDossiers(result);
    setCurrentPage(1);
  }, [dossiers, filters]);

  /*
   * ============================================================
   * ANNÉES DISPONIBLES
   * ============================================================
   */

  const annees = useMemo(() => {
    const values = dossiers
      .map((dossier: any) => dossier.annee)
      .filter(
        (annee: any) =>
          annee !== null &&
          annee !== undefined
      )
      .map((annee: any) => Number(annee));

    return [...new Set(values)].sort((a, b) => b - a);
  }, [dossiers]);

  /*
   * ============================================================
   * STATISTIQUES (basées sur TOUS les dossiers, hors filtres)
   * ============================================================
   */

  const nombreReservationsPayees = useMemo(() => {
    return dossiers.filter(
      (dossier: any) => dossier.dernierStatut === 'PAYE'
    ).length;
  }, [dossiers]);

  /*
   * ============================================================
   * PAGINATION
   * ============================================================
   */

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredDossiers.length / itemsPerPage
    )
  );

  const paginatedDossiers =
    filteredDossiers.slice(
      (currentPage - 1) * itemsPerPage,
      currentPage * itemsPerPage
    );

  /*
   * ============================================================
   * RESET FILTRES
   * ============================================================
   */

  const resetFilters = () => {
    setFilters({
      annee: '',
      centreId: '',
      statut: '',
      dateReservation: '',
      dateEntree: '',
      dateDepart: '',
      recherche: '',
    });

    setCurrentPage(1);
  };

  /*
   * ============================================================
   * EXPORT EXCEL
   * ============================================================
   */

  const exportDossiers = () => {
    try {
      if (filteredDossiers.length === 0) {
        showAlertModal(
          'Information',
          'Aucun dossier à exporter.',
          'warning'
        );

        return;
      }

      const data = filteredDossiers.map(
        (dossier: any) => ({
          'N° Dossier':
            dossier.numeroDossier || '',

          Matricule:
            dossier.matricule || '',

          'Nom complet':
            dossier.nomPrenom || '',

          Centre:
            getCentreNom(dossier),

          Appartement:
            getAppartementNumero(dossier),

          'Date de réservation':
            dossier.dateCreation
              ? new Date(
                dossier.dateCreation
              ).toLocaleDateString('fr-FR')
              : '',

          'Date entrée':
            dossier.dateEntree
              ? new Date(
                dossier.dateEntree
              ).toLocaleDateString('fr-FR')
              : '',

          'Date départ':
            dossier.dateDepart
              ? new Date(
                dossier.dateDepart
              ).toLocaleDateString('fr-FR')
              : '',

          'Montant total':
            getMontantTotalLabel(dossier),

          'Service nettoyage':
            getServiceNettoyageLabel(dossier),

          'Type': getActifRetraiteLabel(dossier),
          Statut:
            dossier.dernierStatut || '',
        })
      );

      const workbook =
        XLSX.utils.book_new();

      const worksheet =
        XLSX.utils.json_to_sheet(data);

      XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        'Dossiers Hors Ete'
      );

      const excelBuffer =
        XLSX.write(workbook, {
          bookType: 'xlsx',
          type: 'array',
        });

      const blob = new Blob(
        [excelBuffer],
        {
          type:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }
      );

      const date =
        new Date()
          .toISOString()
          .split('T')[0];

      saveAs(
        blob,
        `dossiers_estivage_hors_ete_${date}.xlsx`
      );

      showAlertModal(
        'Succès',
        `${data.length} dossier(s) exporté(s) avec succès.`,
        'success'
      );
    } catch (error) {
      console.error(
        'Erreur lors de l’export Excel :',
        error
      );

      showAlertModal(
        'Erreur',
        'Une erreur est survenue lors de l’export Excel.',
        'error'
      );
    }
  };

  /*
   * ============================================================
   * RAFRAÎCHIR
   * ============================================================
   */

  const refreshData = async () => {
    await Promise.all([
      fetchDossiers(),
      fetchCentres(),
      fetchAppartements(),
    ]);
  };

  /*
   * ============================================================
   * LOGOUT
   * ============================================================
   */

  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  /*
   * ============================================================
   * PROFIL
   * ============================================================
   */

  const getProfilLibelle = (
    profil?: string
  ) => {
    switch (profil) {
      case 'ADMIN':
        return 'Administrateur';

      case 'DPS':
        return 'DPS';

      case 'DAF':
        return 'DAF';

      case 'CONSULTATION':
        return 'Consultation';

      default:
        return profil || '';
    }
  };

  /*
   * ============================================================
   * HEADER
   * ============================================================
   */

  const renderHeader = () => (
    <div className="backoffice-header">
      <div className="container-fluid">
        <div className="row align-items-center">

          <div className="col-md-8">
            <h1>
              <BiFile className="me-2" />
              Gestion des dossiers d'estivage hors été
            </h1>

            <p className="text-muted mb-0">
              Consultation des réservations
              d'appartements
            </p>
          </div>

          <div className="col-md-4">
            <div className="user-menu-container">

              <div
                className="user-info"
                onClick={() =>
                  setShowUserMenu(!showUserMenu)
                }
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

              {showUserMenu && (
                <div className="user-dropdown">

                  <div className="dropdown-header">
                    <strong>
                      {user?.prenom} {user?.nom}
                    </strong>
                  </div>

                  <div className="dropdown-divider" />

                  <button
                    className="dropdown-item"
                    onClick={() =>
                      setShowChangePasswordModal(true)
                    }
                  >
                    <BiLock className="me-2" />
                    Changer mot de passe
                  </button>

                  <button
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
    </div>
  );

  /*
   * ============================================================
   * STATISTIQUES
   * ============================================================
   */

  const renderStats = () => (
    <div className="stats-cards">
      <div className="container-fluid">
        <div className="row">

          <div className="col-md-4">
            <div className="stat-card">

              <div className="stat-icon bg-primary">
                <BiFile />
              </div>

              <div className="stat-content">
                <h3>
                  {loadingDossiers
                    ? '...'
                    : dossiers.length}
                </h3>

                <p>Total des demandes </p>
              </div>

            </div>
          </div>

          <div className="col-md-4">
            <div className="stat-card">

              <div className="stat-icon bg-success">
                <BiCalendar />
              </div>

              <div className="stat-content">
                <h3>
                  {loadingDossiers
                    ? '...'
                    : nombreReservationsPayees}
                </h3>
                <p>Les réservations payées</p>
              </div>

            </div>
          </div>

        </div>
      </div>
    </div>
  );

  /*
   * ============================================================
   * FILTRES
   * ============================================================
   */

  const renderFilters = () => (
    <div className="filters-section">
      <div className="container-fluid">

        <div className="card">

          <div className="card-header">
            <BiFilter className="me-2" />
            Filtres des réservations
          </div>

          <div className="card-body">

            <div className="row g-3">

              {/* Année */}
              <div className="col-md-3">
                <label className="form-label fw-semibold">
                  Année
                </label>

                <select
                  className="form-select"
                  value={filters.annee}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      annee: e.target.value,
                    })
                  }
                >
                  <option value="">
                    Toutes les années
                  </option>

                  {annees.map((annee) => (
                    <option
                      key={annee}
                      value={annee}
                    >
                      {annee}
                    </option>
                  ))}
                </select>
              </div>

              {/* Centre */}
              <div className="col-md-3">
                <label className="form-label fw-semibold">
                  <BiBuilding className="me-1" />
                  Centre
                </label>

                <select
                  className="form-select"
                  value={filters.centreId}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      centreId:
                        e.target.value,
                    })
                  }
                >
                  <option value="">
                    Tous les centres
                  </option>

                  {centres.map(
                    (centre: any) => (
                      <option
                        key={centre.id}
                        value={centre.id}
                      >
                        {centre.nom}
                        {centre.ville
                          ? ` - ${centre.ville}`
                          : ''}
                      </option>
                    )
                  )}
                </select>
              </div>

              {/* Statut */}
              <div className="col-md-3">
                <label className="form-label fw-semibold">
                  Statut
                </label>

                <select
                  className="form-select"
                  value={filters.statut}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      statut: e.target.value,
                    })
                  }
                >
                  <option value="">
                    Tous les statuts
                  </option>

                  <option value="NON_PAYE">
                    NON_PAYE
                  </option>

                  <option value="ENVOYE">
                    ENVOYE
                  </option>

                  <option value="PAYE">
                    PAYE
                  </option>
                </select>
              </div>

              {/* Date de réservation */}
              <div className="col-md-3">
                <label className="form-label fw-semibold">
                  <BiCalendar className="me-1" />
                  Date de réservation
                </label>

                <input
                  type="date"
                  className="form-control"
                  value={filters.dateReservation}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      dateReservation: e.target.value,
                    })
                  }
                />
              </div>

              {/* dateEntree */}
              <div className="col-md-3">
                <label className="form-label fw-semibold">
                  <BiCalendar className="me-1" />
                  dateEntree
                </label>

                <input
                  type="date"
                  className="form-control"
                  value={filters.dateEntree}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      dateEntree: e.target.value,
                    })
                  }
                />
              </div>

              {/* dateDepart */}
              <div className="col-md-3">
                <label className="form-label fw-semibold">
                  <BiCalendar className="me-1" />
                  dateDepart
                </label>

                <input
                  type="date"
                  className="form-control"
                  value={filters.dateDepart}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      dateDepart: e.target.value,
                    })
                  }
                />
              </div>

              {/* Recherche */}
              <div className="col-md-3">
                <label className="form-label fw-semibold">
                  Recherche
                </label>

                <div className="input-group">

                  <span className="input-group-text">
                    <BiSearch />
                  </span>

                  <input
                    type="text"
                    className="form-control"
                    placeholder="N° dossier, matricule, nom..."
                    value={filters.recherche}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        recherche:
                          e.target.value,
                      })
                    }
                  />

                </div>
              </div>

            </div>

            <div className="d-flex justify-content-end mt-3">

              <button
                className="btn btn-outline-secondary"
                onClick={resetFilters}
              >
                Réinitialiser les filtres
              </button>

            </div>

          </div>
        </div>
      </div>
    </div>
  );

  /*
   * ============================================================
   * TABLEAU DES DOSSIERS
   * ============================================================
   */

  const renderDossiers = () => (
    <div className="dossiers-table-section">

      <div className="container-fluid">

        <div className="card">

          <div className="card-header">

            <div className="d-flex justify-content-between align-items-center">

              <div>
                <strong>
                  Réservations Hors Été
                </strong>

                <span className="badge bg-primary ms-2">
                  {filteredDossiers.length}
                </span>
              </div>

              <div className="d-flex gap-2">

                <button
                  className="btn btn-outline-primary"
                  onClick={refreshData}
                  disabled={loadingDossiers}
                >
                  <BiRefresh className="me-1" />
                  Actualiser
                </button>

                <button
                  className="btn btn-outline-success"
                  onClick={exportDossiers}
                  disabled={
                    filteredDossiers.length === 0
                  }
                >
                  <BiDownload className="me-1" />
                  Export Excel
                </button>

              </div>

            </div>

          </div>

          <div className="card-body">

            {loadingDossiers ? (

              <div className="text-center py-5">

                <div
                  className="spinner-border text-primary"
                  role="status"
                />

                <p className="mt-3">
                  Chargement des réservations...
                </p>

              </div>

            ) : (

              <div className="table-responsive">

                <table className="table table-hover align-middle">

                  <thead>
                    <tr>
                      <th>N° Dossier</th>
                      <th>Matricule</th>
                      <th>Nom complet</th>
                      <th>Centre</th>
                      <th>Date réservation</th>
                      <th>Date entrée</th>
                      <th>Date départ</th>
                      <th>Statut</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>

                    {paginatedDossiers.length === 0 ? (

                      <tr>

                        <td
                          colSpan={9}
                          className="text-center py-5"
                        >

                          <BiFolderOpen
                            size={48}
                            className="text-muted mb-3"
                          />

                          <h5 className="text-muted">
                            Aucun dossier trouvé
                          </h5>

                          <p className="text-muted mb-0">
                            Aucune réservation ne
                            correspond aux filtres
                            sélectionnés.
                          </p>

                        </td>

                      </tr>

                    ) : (

                      paginatedDossiers.map(
                        (dossier: any) => (

                          <tr
                            key={dossier.id}
                          >

                            <td className="fw-bold">
                              {dossier.numeroDossier ||
                                '-'}
                            </td>

                            <td>
                              {dossier.matricule ||
                                '-'}
                            </td>

                            <td>
                              {dossier.nomPrenom ||
                                '-'}
                            </td>

                            <td>
                              <span className="badge bg-light text-dark">
                                <BiBuilding className="me-1" />
                                {getCentreNom(
                                  dossier
                                )}
                              </span>
                            </td>

                            <td>
                              {dossier.dateCreation
                                ? new Date(
                                  dossier.dateCreation
                                ).toLocaleDateString(
                                  'fr-FR'
                                )
                                : '-'}
                            </td>

                            <td>
                              {dossier.dateEntree
                                ? new Date(
                                  dossier.dateEntree
                                ).toLocaleDateString(
                                  'fr-FR'
                                )
                                : '-'}
                            </td>

                            <td>
                              {dossier.dateDepart
                                ? new Date(
                                  dossier.dateDepart
                                ).toLocaleDateString(
                                  'fr-FR'
                                )
                                : '-'}
                            </td>

                            <td>
                              <span>
                                {getStatusBadge(dossier.dernierStatut) ||
                                  'Réservé'}
                              </span>
                            </td>

                            <td>

                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary"
                                title="Voir les détails"
                                onClick={() => {
                                  setSelectedDossier(
                                    dossier
                                  );

                                  setShowDetailsModal(
                                    true
                                  );
                                }}
                              >
                                <BiDetail />
                              </button>

                            </td>

                          </tr>

                        )
                      )

                    )}

                  </tbody>

                </table>

              </div>

            )}

            {/* Pagination */}
            {!loadingDossiers &&
              filteredDossiers.length > 0 && (
                <div className="d-flex justify-content-between align-items-center mt-3">

                  <span className="text-muted">
                    Page {currentPage} sur{' '}
                    {totalPages}
                  </span>

                  <div className="btn-group">

                    <button
                      className="btn btn-outline-primary"
                      disabled={
                        currentPage === 1
                      }
                      onClick={() =>
                        setCurrentPage(
                          (page) =>
                            Math.max(
                              1,
                              page - 1
                            )
                        )
                      }
                    >
                      Précédent
                    </button>

                    <button
                      className="btn btn-outline-primary"
                      disabled={
                        currentPage ===
                        totalPages
                      }
                      onClick={() =>
                        setCurrentPage(
                          (page) =>
                            Math.min(
                              totalPages,
                              page + 1
                            )
                        )
                      }
                    >
                      Suivant
                    </button>

                  </div>

                </div>
              )}

          </div>
        </div>
      </div>
    </div>
  );

  /*
   * ============================================================
   * RENDER
   * ============================================================
   */

  return (
    <div className="backoffice-estivage">

      {renderHeader()}

      {renderStats()}

      {renderFilters()}

      {renderDossiers()}

      {showDetailsModal &&
        selectedDossier && (
          <div
            className="modal fade show"
            style={{
              display: 'block',
              backgroundColor:
                'rgba(0,0,0,0.5)',
            }}
          >

            <div className="modal-dialog modal-xl modal-dialog-centered">

              <div className="modal-content">

                <div className="modal-header">

                  <h5 className="modal-title">
                    <BiFile className="me-2" />
                    Détails de la réservation
                  </h5>

                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => {
                      setShowDetailsModal(
                        false
                      );
                      setSelectedDossier(
                        null
                      );
                    }}
                  />

                </div>

                <div className="modal-body">

                  <div className="row g-3">

                    <div className="col-md-4">
                      <label className="form-label fw-semibold">
                        N° Dossier
                      </label>

                      <div className="form-control bg-light">
                        {selectedDossier.numeroDossier ||
                          '-'}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold">
                        Matricule
                      </label>

                      <div className="form-control bg-light">
                        {selectedDossier.matricule ||
                          '-'}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold">
                        Nom complet
                      </label>

                      <div className="form-control bg-light">
                        {selectedDossier.nomPrenom ||
                          '-'}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold">
                        Centre
                      </label>

                      <div className="form-control bg-light">
                        {getCentreNom(
                          selectedDossier
                        )}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold">
                        Appartement
                      </label>

                      <div className="form-control bg-light">
                        {getAppartementNumero(
                          selectedDossier
                        )}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold">
                        Nombre de personnes
                      </label>

                      <div className="form-control bg-light">
                        {(selectedDossier as any)
                          .nbPersonnes ??
                          '-'}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold">
                        Date de réservation
                      </label>

                      <div className="form-control bg-light">
                        {selectedDossier.dateCreation
                          ? new Date(
                            selectedDossier.dateCreation
                          ).toLocaleDateString(
                            'fr-FR'
                          )
                          : '-'}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold">
                        Date entrée
                      </label>

                      <div className="form-control bg-light">
                        {selectedDossier.dateEntree
                          ? new Date(
                            selectedDossier.dateEntree
                          ).toLocaleDateString(
                            'fr-FR'
                          )
                          : '-'}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold">
                        Date départ
                      </label>

                      <div className="form-control bg-light">
                        {selectedDossier.dateDepart
                          ? new Date(
                            selectedDossier.dateDepart
                          ).toLocaleDateString(
                            'fr-FR'
                          )
                          : '-'}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold">
                        Montant total
                      </label>

                      <div className="form-control bg-light">
                        {getMontantTotalLabel(
                          selectedDossier
                        )} DH
                      </div>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold">
                        Service nettoyage
                      </label>

                      <div className="form-control bg-light">
                        {getServiceNettoyageLabel(
                          selectedDossier
                        )}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label fw-semibold">
                        Statut
                      </label>

                      <div className="form-control bg-light">
                      {getStatusBadge(selectedDossier.dernierStatut || '')}
                      </div>
                    </div>

                  </div>


                </div>

                <div className="modal-footer">

                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setShowDetailsModal(
                        false
                      );
                      setSelectedDossier(
                        null
                      );
                    }}
                  >
                    Fermer
                  </button>

                </div>

              </div>

            </div>

          </div>
        )}

      <AlertModal
        isOpen={showAlert}
        onClose={() =>
          setShowAlert(false)
        }
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        confirmText="Fermer"
      />

      <ChangePasswordModal
        isOpen={
          showChangePasswordModal
        }
        onClose={() =>
          setShowChangePasswordModal(false)
        }
        userId={user?.id || 0}
        onSuccess={() =>
          console.log(
            'Mot de passe changé avec succès'
          )
        }
      />

    </div>
  );
};

export default BackofficeEstivageHorsEte;