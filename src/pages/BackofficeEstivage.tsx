// BackofficeEstivage.tsx (version avec gestion des profils)
import React, { useCallback, useEffect, useState } from 'react';
import {
  BiSearch, BiFilter, BiCheckCircle,
  BiXCircle, BiTime, BiBuilding, BiFile,
  BiChevronLeft, BiChevronRight, BiDetail,
  BiMoney, BiInfoCircle, BiCalendarCheck,
  BiCalendar, BiCreditCard,
  BiUser, BiLogOut, BiLock, BiMenu,
  BiFolderOpen,
  BiError,
  BiCalendarWeek,
  BiCheck,
  BiRefresh,
  BiChevronsRight,
  BiChevronsLeft,
  BiLoader,
  BiSolidCheckCircle,
  BiDownload
} from 'react-icons/bi';
import { useAuth } from '../hooks/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import AlertModal from '../components/AlertModal';
import CentreEstivageApi from '../api/CentreEstivageApi';
import '../style/BackofficeEstivage.css';
import type { DossierEstivageEte } from '../model/DossierEstivageEte';
import ModalDossierDetails from './ModalDossierDetails';
import ModalAttribution from './ModalAttribution';
import ModalRejet from './ModalRejet';
import ClassificationApi from '../api/ClassificationApi';
import EstivagePrestationApi from '../api/EstivagePrestationApi';
import type { OVData } from '../components/OVGenerator';
import { useOVGeneration } from '../hooks/useOVGeneration';
import type { PhaseDossier } from '../model/PhaserDossierEstivage';
import FactureApi from '../api/FactureApi';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import ChangePasswordModal from './ChangePasswordModal';
import PhaseApi from '../api/PhaseApi';
import type { Periode } from '../model/Periode';
import type { Appartement } from '../model/Appartement';
import PeriodeApi from '../api/PeriodeApi';
import AppartementApi from '../api/AppartementApi';
import ReservationApi from '../api/ReservationApi';
import DossierEstivageEteApi from '../api/DossierEstivageApi';
import SnapshotAdherentApi from '../api/SnapshotAdherentApi';
import OrdreVirementUnlApi from '../api/OrdreVirementUnlApi';
import ModalDateVirement from './ModalDateVirement';
import ModalJustifPaiement from './uploadJustifPaiement';
import AdherentApi from '../api/AdherentApi';
import ModalExtourne from '../components/ModalExtourne';
export type TypeRejet = 'REJETE_AVANT_SELECTION' | 'REJETE_ADHERENT' | 'REJET_SANS_BENEFICE' | 'REJET_AVEC_BENEFICE' | 'REJET_DEFINITIF';
interface ExportStatData {
  type: string;
  nom: string;
  places: number;
  scoreMin: number;
  scoreMax: number;

}

const BackofficeEstivage: React.FC = () => {
  const { user, logout } = useAuth();
  const {
    canRejectOrSelect,
    canGenerateOV,
    canExport,
    isAdmin,
    isDPS,
    isDAF,
    isConsultation
  } = usePermissions();

  // États existants
  const [dossiers, setDossiers] = useState<DossierEstivageEte[]>([]);
  const [filteredDossiers, setFilteredDossiers] = useState<DossierEstivageEte[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingDossiers, setLoadingDossiers] = useState(true);
  const [selectedDossier, setSelectedDossier] = useState<DossierEstivageEte | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showAttributionModal, setShowAttributionModal] = useState(false);
  const [showRejetModal, setShowRejetModal] = useState(false);
  const [showAlert, setShowAlert] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [activeTab, setActiveTab] = useState('dossiers');
  const [phases, setPhases] = useState<PhaseDossier[]>([]);
  const [anciensOrdres, setAnciensOrdres] = useState<OVData[]>([]);
  const [dossiersSelectionnes, setDossiersSelectionnes] = useState<string[]>([]);
  const [peutGenererMasse, setPeutGenererMasse] = useState(false);

  const ovGeneration = useOVGeneration('ESTIVAGE_ETE_2026', '2026');

  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    type: 'info' as 'info' | 'warning' | 'success' | 'error',
  });

  // Filtres
  const [filters, setFilters] = useState({
    annee: new Date().getFullYear(),
    statut: 'TOUS',
    recherche: '',
    typeDossier: 'TOUS',
    centreId: '',
    locationId: '',
    factureId: '',
    scoreMin: '',
    scoreMax: '',
    typeAdherent: 'TOUS', // Ajouter cette ligne

  });

  // Statistiques
  const [stats, setStats] = useState({
    total: 0,
    enAttente: 0,
    valides: 0,
    attribues: 0,
    refuses: 0,
    vises: 0,
    vires: 0,
    payes: 0,
    docsEnvoyes: 0,
    rescan: 0,
  });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  // Liste des années
  const annees = dossiers.reduce((acc: number[], dossier) => {
    if (dossier.annee && !acc.includes(dossier.annee)) {
      acc.push(dossier.annee);
    }
    return acc;
  }, []).sort((a, b) => b - a);

  // Centres disponibles
  const [centres, setCentres] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [factures, setFactures] = useState<any[]>([]);
  const [prestation, setPrestation] = useState<any>();
  const [disponibiliteCentre, setDisponibiliteCentre] = useState<any>(null);
  const [disponibiliteAppartements, setDisponibiliteAppartements] = useState<Appartement[]>([]);
  const [disponibilitePeriodes, setDisponibilitePeriodes] = useState<Periode[]>([]);
  const [selectedCentreForDispo, setSelectedCentreForDispo] = useState<number | null>(null);
  const [loadingDisponibilite, setLoadingDisponibilite] = useState(false);
  // const [showDisponibiliteModal, setShowDisponibiliteModal] = useState(false);
  const [terminerPhaseLoading, setTerminerPhaseLoading] = useState(false);
  const [showModalDateVirement, setShowModalDateVirement] = useState(false);
  const [selectedOV, setSelectedOV] = useState<OVData | null>(null);
  const [showJustifPaiementModal, setShowJustifPaiementModal] = useState(false);
  // Effet pour charger les données initiales
  useEffect(() => {
    fetchDossiers();
    fetchCentres();
    fetchPrestation();
    fetchFactures();
    fetchPhases();
  }, [filters.annee]);

  const refreshData = () => {
    fetchDossiers();
    fetchCentres();
    fetchPrestation();
    fetchFactures();
    fetchPhases();
    applyFilters();
    calculateStats();
  };
  // Effet pour appliquer les filtres
  useEffect(() => {
    applyFilters();
    calculateStats();
  }, [dossiers, filters]);

  const showAlertModal = useCallback((title: string, message: string, type: 'info' | 'warning' | 'success' | 'error') => {
    setAlertConfig({ title, message, type });
    setShowAlert(true);
  }, []);


  const fetchDossiers = async () => {
    try {
      setLoadingDossiers(true);
      const response = await DossierEstivageEteApi.getAllDossierEstivageEtes();
      setDossiers(response.data);
      setFilteredDossiers(response.data);
      setTotalPages(Math.ceil(response.data.length / itemsPerPage));
    } catch (error) {
      console.error('Erreur chargement dossiers:', error);
      showAlertModal('Erreur', 'Impossible de charger les dossiers', 'error');
    } finally {
      setLoadingDossiers(false);
    }
  };
  const [showPDFDropdown, setShowPDFDropdown] = useState(false);
  const fetchPhases = async () => {
    try {
      setLoading(true);
      const response = await PhaseApi.getAllphases();
      setPhases(response.data);
    } catch (error) {
      console.error('Erreur chargement phases:', error);
      showAlertModal('Erreur', 'Impossible de charger les phases', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchCentres = async () => {
    try {
      const response = await CentreEstivageApi.getAllCentreEstivages();
      setCentres(response.data.filter((c: any) => c.typeLogement === 'Centre estivage'));
      setLocations(response.data.filter((c: any) => c.typeLogement === 'Location'));
    } catch (error) {
      console.error('Erreur chargement centres:', error);
    }
  };

  const fetchFactures = async () => {
    try {
      const response = await FactureApi.getAllFactures();
      setFactures(response.data);
    } catch (error) {
      console.error('Erreur chargement factures:', error);
    }
  };

  const fetchPrestation = async () => {
    try {
      const response = await EstivagePrestationApi.getEstivagePrestationByTemplate(3);
      setPrestation(response.data);
    } catch (error) {
      console.error('Erreur chargement prestation:', error);
    }
  };

  const applyFilters = () => {
    let filtered = [...dossiers];

    if (filters.statut !== 'TOUS') {
      filtered = filtered.filter(d => d.dernierStatut === filters.statut);
    }

    if (filters.typeAdherent !== 'TOUS') {
      filtered = filtered.filter(d => {
        const type = d.actifRetraite?.toLowerCase();
        if (filters.typeAdherent === 'ACTIF') {
          return type === 'act' || type === 'actif';
        } else if (filters.typeAdherent === 'RETRAITE') {
          return type === 'ret' || type === 'retraite';
        } else if (filters.typeAdherent === 'AYANT_DROIT') {
          return type === 'dcd';
        }
        return true;
      });
    }

    if (filters.annee) {
      filtered = filtered.filter(d => d.annee === filters.annee);
    }

    // IMPORTANT: Filtrer par le choix ATTRIBUÉ, pas n'importe quel choix
    if (filters.typeDossier !== 'TOUS') {
      if (filters.typeDossier === 'CENTRE') {
        filtered = filtered.filter(d =>
          d.choix?.some(c => c.statut === 'ATTRIBUE' && c.centre?.typeLogement === 'Centre estivage')
        );
      } else if (filters.typeDossier === 'LOCATION') {
        filtered = filtered.filter(d =>
          d.choix?.some(c => c.statut === 'ATTRIBUE' && c.centre?.typeLogement === 'Location')
        );
      } else if (filters.typeDossier === 'FACTURE') {
        filtered = filtered.filter(d =>
          d.choix?.some(c => c.statut === 'ATTRIBUE' && c.facture)
        );
      }
    }

    // Filtrer par centre attribué
    if (filters.centreId) {
      filtered = filtered.filter(d =>
        d.choix?.some(c => c.statut === 'ATTRIBUE' && c.centre?.id === parseInt(filters.centreId))
      );
    }

    // Filtrer par location attribuée
    if (filters.locationId) {
      filtered = filtered.filter(d =>
        d.choix?.some(c => c.statut === 'ATTRIBUE' && c.centre?.id === parseInt(filters.locationId))
      );
    }

    // Filtrer par facture attribuée
    if (filters.factureId) {
      filtered = filtered.filter(d =>
        d.choix?.some(c => c.statut === 'ATTRIBUE' && c.facture?.id === parseInt(filters.factureId))
      );
    }

    if (filters.scoreMin) {
      filtered = filtered.filter(d => (d.score || 0) >= parseFloat(filters.scoreMin));
    }
    if (filters.scoreMax) {
      filtered = filtered.filter(d => (d.score || 0) <= parseFloat(filters.scoreMax));
    }

    if (filters.recherche) {
      const searchLower = filters.recherche.toLowerCase();
      filtered = filtered.filter(d =>
        d.numeroDossier?.toLowerCase().includes(searchLower) ||
        d.matricule?.toString().includes(searchLower) ||
        d.nomPrenom?.toLowerCase().includes(searchLower) ||
        d.dernierStatut?.toLowerCase().includes(searchLower) ||
        d.score?.toString().includes(searchLower)
      );
    }

    setFilteredDossiers(filtered);
    setTotalPages(Math.ceil(filtered.length / itemsPerPage));
    setCurrentPage(1);
  };

  const calculateStats = () => {
    const stats = {
      total: dossiers.length,
      enAttente: dossiers.filter(d => d.dernierStatut === 'ENVOYE').length,
      valides: dossiers.filter(d => d.dernierStatut === 'VALIDE').length,
      attribues: dossiers.filter(d => d.dernierStatut === 'SELECTIONNE').length,
      refuses: dossiers.filter(d =>
        ['REJETE', 'REJETE_APRES_SELECTION', 'REJETE_ADHERENT', 'REJETE_AVANT_SELECTION', 'REJET_SANS_BENEFICE', 'REJET_AVEC_BENEFICE', 'REJET_POUR_RESCAN', 'REJET_DEFINITIF'].
          includes(d.dernierStatut || '')
      ).length,
      vires: dossiers.filter(d => d.dernierStatut === 'VIRE').length,
      vises: dossiers.filter(d => d.dernierStatut === 'VISE').length,
      payes: dossiers.filter(d => d.dernierStatut === 'PAYE').length,
      termines: dossiers.filter(d => d.dernierStatut === 'TERMINE').length,
      docsEnvoyes: dossiers.filter(d => d.dernierStatut === 'DOCS_ENVOYES').length,
      rescan: dossiers.filter(d => d.dernierStatut === 'RESCAN').length,
    };
    setStats(stats);
  };

  const handleAttribuer = async (dossierId: number, centreId: number, periode?: string) => {
    try {
      console.log(`Attribuer centre ${centreId} pour dossier ${dossierId} et période ${periode}`);
      showAlertModal('Succès', 'Centre attribué avec succès', 'success');
      setShowAttributionModal(false);
      fetchDossiers();
    } catch (error) {
      showAlertModal('Erreur', "Erreur lors de l'attribution", 'error');
    }
  };

  const handleRejeter = async (
    dossierId: number,
    motif: string,
    typeRejet: TypeRejet,
    fichier?: File
  ) => {
    try {
      switch (typeRejet) {
        case 'REJETE_ADHERENT':
          await DossierEstivageEteApi.rejeterDossierByAdherent(dossierId, motif);
          showAlertModal('Succès', 'Annulation adhérent enregistrée', 'success');
          break;

        case 'REJET_SANS_BENEFICE': {
          const formData = new FormData();
          formData.append('motif', motif);
          formData.append('fichier', fichier!);
          await DossierEstivageEteApi.rejeterDossierSansBenefice(dossierId, formData);
          showAlertModal('Succès', 'Dossier rejeté sans bénéfice', 'success');
          break;
        }
        case 'REJET_AVEC_BENEFICE': {
          const formData = new FormData();
          formData.append('motif', motif);
          formData.append('fichier', fichier!);
          await DossierEstivageEteApi.rejeterDossierAvecbenefice(dossierId, formData);
          showAlertModal('Succès', 'Dossier rejeté avec bénéfice', 'success');
          break;
        } case 'REJET_DEFINITIF': {
          await DossierEstivageEteApi.rejeterDossierDefinitif(dossierId, motif);
          showAlertModal('Succès', 'Dossier rejeté définitivement', 'success');
          break;
        }

        case 'REJETE_AVANT_SELECTION':
        default:
          await DossierEstivageEteApi.rejeterDossier(dossierId, motif);
          showAlertModal('Succès', 'Dossier rejeté', 'success');
          break;
      }

      setShowRejetModal(false);
      setSelectedDossier(null);
      fetchDossiers();
    } catch (error: any) {
      const message =
        typeRejet === 'REJETE_ADHERENT' && error?.response?.status === 406
          ? "Maximum de demandes de rejet atteint"
          : typeRejet === 'REJET_SANS_BENEFICE' && error?.response?.status === 406
            ? "Erreur lors du rejet sans bénéfice"
            : "Erreur lors du rejet";
      showAlertModal('Erreur', message, 'error');
    }
  };

  const handleSelectionChange = async (selected: string[]) => {
    setDossiersSelectionnes(selected);
    if (selected.length > 0) {
      const peut = await ovGeneration.verifierOVMasse(selected);
      setPeutGenererMasse(peut);
    } else {
      setPeutGenererMasse(false);
    }
  };
  const [dossierAExtourner, setDossierAExtourner] = useState<DossierEstivageEte | null>(null);
  // État pour le modal de confirmation
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [confirmationConfig, setConfirmationConfig] = useState<{
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    onConfirm: () => void;
    onCancel?: () => void;
    type?: 'info' | 'warning' | 'success' | 'error';
  } | null>(null);

  // Fonction pour ouvrir le modal de confirmation
  const openConfirmationModal = (
    title: string,
    message: string,
    onConfirm: () => void,
    options?: {
      confirmText?: string;
      cancelText?: string;
      onCancel?: () => void;
      type?: 'info' | 'warning' | 'success' | 'error';
    }
  ) => {
    setConfirmationConfig({
      title,
      message,
      onConfirm,
      onCancel: options?.onCancel,
      confirmText: options?.confirmText || 'Confirmer',
      cancelText: options?.cancelText || 'Annuler',
      type: options?.type || 'warning'
    });
    setShowConfirmationModal(true);
  };
  const handleUpdateDateVirement = async (ordreVirementId: string, dateVirement: Date) => {
    await OrdreVirementUnlApi.updateDateVirementOrdreVirementUnl(ordreVirementId, { dateVirement });
    setShowModalDateVirement(false);
    setSelectedOV(null);
    showAlertModal('Succès', 'Date de virement mise à jour avec succès', 'success');
    chargerAnciensOrdres();
  };

  const handleUploadJustifPaiement = async (dossier: DossierEstivageEte, fichier: File) => {
    if (dossier.id === undefined || dossier.id === null) {
      showAlertModal('Erreur', 'Identifiant du dossier invalide.', 'error');
      return;
    }

    await DossierEstivageEteApi.uploadJustifPaiement(dossier.id, fichier);
    setShowJustifPaiementModal(false);
    setSelectedDossier(null);
    showAlertModal('Succès', 'Fiche incident / Justificatif de paiement téléchargé avec succès', 'success');
    fetchDossiers();
  };


  // Composant Modal de Confirmation
  const ConfirmationModal = () => {
    if (!showConfirmationModal || !confirmationConfig) return null;

    const { title, message, confirmText, cancelText, onConfirm, onCancel, type } = confirmationConfig;

    // Couleurs selon le type
    const getHeaderColor = () => {
      switch (type) {
        case 'success': return '#28a745';
        case 'error': return '#dc3545';
        case 'info': return '#17a2b8';
        case 'warning':
        default: return '#17a2b8';
      }
    };

    const getIcon = () => {
      switch (type) {
        case 'success':
          return <BiCheckCircle size={24} className="text-white" />;
        case 'error':
          return <BiXCircle size={24} className="text-white" />;
        case 'info':
          return <BiInfoCircle size={24} className="text-white" />;
        case 'warning':
        default:
          return <BiError size={24} className="text-white" />;
      }
    };

    return (
      <div
        className="modal fade show"
        style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setShowConfirmationModal(false);
            onCancel?.();
          }
        }}
      >
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            {/* En-tête */}
            <div className="modal-header" style={{ background: getHeaderColor() }}>
              <div className="d-flex align-items-center">
                {getIcon()}
                <h5 className="modal-title text-white ms-2">{title}</h5>
              </div>
              <button
                type="button"
                className="btn-close btn-close-white"
                onClick={() => {
                  setShowConfirmationModal(false);
                  onCancel?.();
                }}
              />
            </div>

            {/* Corps */}
            <div className="modal-body py-4">
              <div className="text-center">
                {/* Icône principale */}
                <div className="mb-3">
                  {type === 'warning' && <BiError size={48} className="text-warning" />}
                  {type === 'info' && <BiInfoCircle size={48} className="text-info" />}
                  {type === 'success' && <BiCheckCircle size={48} className="text-success" />}
                  {type === 'error' && <BiXCircle size={48} className="text-danger" />}
                </div>

                {/* Message */}
                <p className="lead mb-0">{message}</p>
              </div>
            </div>

            {/* Pied */}
            <div className="modal-footer justify-content-center border-0 pt-0">
              <button
                type="button"
                className="btn btn-secondary px-4"
                onClick={() => {
                  setShowConfirmationModal(false);
                  onCancel?.();
                }}
              >
                {cancelText}
              </button>
              <button
                type="button"
                className={`btn px-4 text-white ${type === 'warning' ? 'btn-primary' :
                  type === 'error' ? 'btn-danger' :
                    type === 'success' ? 'btn-success' :
                      'btn-primary'
                  }`}
                onClick={() => {
                  onConfirm();
                  setShowConfirmationModal(false);
                }}
              >
                {confirmText}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };



  // Utilisation du modal de confirmation
  const handleEnvoiDAF = async () => {
    try {
      const anneeCourante = new Date().getFullYear();

      // Filtrer les dossiers avec facture 'allocation saison été' et statut 'SELECTIONNE' pour l'année courante
      const dossiersAvecFactureSansFacture = filteredDossiers.filter(dossier => {
        if (dossier.dernierStatut !== 'SELECTIONNE' || dossier.annee !== anneeCourante) {
          return false;
        }
        const choixAttribue = dossier.choix?.find(c => c.statut === 'ATTRIBUE');
        return choixAttribue?.facture && choixAttribue.facture.typeFacture?.toLowerCase() === 'allocation saison été';
      });

      if (dossiersAvecFactureSansFacture.length === 0) {
        showAlertModal('Information', 'Aucun dossier avec facture "allocation saison été" à viser', 'info');
        return;
      }

      // Ouvrir le modal de confirmation
      openConfirmationModal(
        'Confirmation',
        `Voulez-vous envoyer ${dossiersAvecFactureSansFacture.length} dossier(s) "allocation saison été" à la DAF ?`,
        async () => {
          // Code d'envoi à la DAF
          showAlertModal('Traitement en cours', `Envoi à la DAF de ${dossiersAvecFactureSansFacture.length} dossier(s)...`, 'info');

          let successCount = 0;
          const errors: string[] = [];

          for (const dossier of dossiersAvecFactureSansFacture) {
            try {
              await DossierEstivageEteApi.viserDossier(dossier.id!);
              successCount++;
            } catch (error) {
              console.error(`Erreur pour le dossier ${dossier.id}:`, error);
              errors.push(`Dossier ${dossier.numeroDossier}: ${error instanceof Error ? error.message : 'Erreur inconnue'}`);
            }
          }

          if (successCount > 0) {
            showAlertModal('Succès', `${successCount} dossier(s) visé(s) avec succès`, 'success');

            if (typeof fetchDossiers === 'function') {
              await fetchDossiers();
            }
          }

          if (errors.length > 0) {
            showAlertModal('Attention', `Échecs: ${errors.join('\n')}`, 'warning');
          }
        },
        {
          confirmText: 'Oui, envoyer',
          cancelText: 'Non, annuler',
          type: 'warning'
        }
      );

    } catch (error) {
      console.error('Erreur lors de l\'envoi à la DAF:', error);
      showAlertModal('Erreur', 'Une erreur est survenue', 'error');
    }
  };

  const handleEnvoiDAFRembFacture = async () => {
    try {
      const anneeCourante = new Date().getFullYear();

      // Filtrer les dossiers avec facture 'remboursement avec facture' et statut 'SELECTIONNE' pour l'année courante
      const dossiersAvecFactureSansFacture = filteredDossiers.filter(dossier => {
        if (dossier.dernierStatut !== 'VALIDE' || dossier.annee !== anneeCourante) {
          return false;
        }
        const choixAttribue = dossier.choix?.find(c => c.statut === 'ATTRIBUE');
        return choixAttribue?.facture && choixAttribue.facture.typeFacture?.toLowerCase() === 'remboursement avec facture';
      });

      if (dossiersAvecFactureSansFacture.length === 0) {
        showAlertModal('Information', 'Aucun dossier avec facture "remboursement avec facture" à viser', 'info');
        return;
      }

      // Ouvrir le modal de confirmation
      openConfirmationModal(
        'Confirmation',
        `Voulez-vous envoyer ${dossiersAvecFactureSansFacture.length} dossier(s) "remboursement avec facture" à la DAF ?`,
        async () => {
          // Code d'envoi à la DAF
          showAlertModal('Traitement en cours', `Envoi à la DAF de ${dossiersAvecFactureSansFacture.length} dossier(s)...`, 'info');

          let successCount = 0;
          const errors: string[] = [];

          for (const dossier of dossiersAvecFactureSansFacture) {
            try {
              await DossierEstivageEteApi.viserDossier(dossier.id!);
              successCount++;
            } catch (error) {
              console.error(`Erreur pour le dossier ${dossier.id}:`, error);
              errors.push(`Dossier ${dossier.numeroDossier}: ${error instanceof Error ? error.message : 'Erreur inconnue'}`);
            }
          }

          if (successCount > 0) {
            showAlertModal('Succès', `${successCount} dossier(s) visé(s) avec succès`, 'success');

            if (typeof fetchDossiers === 'function') {
              await fetchDossiers();
            }
          }

          if (errors.length > 0) {
            showAlertModal('Attention', `Échecs: ${errors.join('\n')}`, 'warning');
          }
        },
        {
          confirmText: 'Oui, envoyer',
          cancelText: 'Non, annuler',
          type: 'warning'
        }
      );

    } catch (error) {
      console.error('Erreur lors de l\'envoi à la DAF:', error);
      showAlertModal('Erreur', 'Une erreur est survenue', 'error');
    }
  };

  const handleGenererOVMasse = async () => {
    if (dossiersSelectionnes.length < 4) {
      showAlertModal(
        'Attention',
        'La génération d\'OV de masse nécessite au moins 4 dossiers.',
        'warning'
      );
      return;
    }
    const typeRemboursement = dossiersSelectionnes
      .map(id => filteredDossiers.find(dossier => dossier.id?.toString() === id))
      .flatMap(dossier => dossier?.choix ?? [])
      .find((c: any) => c.statut === 'ATTRIBUE' && c.facture?.typeFacture)
      ?.facture?.typeFacture ?? '';

    const success = await ovGeneration.genererOV(dossiersSelectionnes, 'en masse', false, typeRemboursement);

    if (success) {
      showAlertModal('Succès', 'OV de masse généré avec succès', 'success');
      chargerAnciensOrdres();
      fetchDossiers();
      setDossiersSelectionnes([]);
      setPeutGenererMasse(false);
    } else if (ovGeneration.error) {
      showAlertModal('Erreur', ovGeneration.error, 'error');
    }
  };

  const [showOVIndividuelModal, setShowOVIndividuelModal] = useState(false);
  const [dossierPourOV, setDossierPourOV] = useState<any>(null);
  const [ribActuel, setRibActuel] = useState<string | null>(null);
  const handleGenererOVIndividuel = async (dossier: any) => {
    setDossierPourOV(dossier);
    setShowOVIndividuelModal(true);
    const adherent = await AdherentApi.getAdherentsByNumPpr(dossier.matricule);
    if (adherent && adherent.data && adherent.data.rib) {
      setRibActuel(adherent.data.rib);
    } else {
      setRibActuel(null);
    }
  };

  const confirmerGenererOVIndividuel = async () => {
    if (!dossierPourOV) return;
    const typeRemboursement = dossierPourOV.choix
      ?.find((c: any) => c.statut === "ATTRIBUE" && c.facture?.typeFacture)
      ?.facture?.typeFacture;

    setShowOVIndividuelModal(false);

    if (dossierPourOV.extourne && !ribActuel) {
      showAlertModal('Erreur', "Impossible de récupérer le RIB actuel de l'adhérent.", 'error');
      return;
    }

    const success = await ovGeneration.genererOV(
      [dossierPourOV.id!.toString()],
      'individuel',
      dossierPourOV.extourne,
      typeRemboursement
    );
    if (success) {
      showAlertModal('Succès', 'OV individuel généré avec succès', 'success');
      chargerAnciensOrdres();
      fetchDossiers();
    } else if (ovGeneration.error) {
      showAlertModal('Erreur', ovGeneration.error, 'error');
    }
    setDossierPourOV(null);
    setRibActuel(null);
  };

  const chargerAnciensOrdres = async () => {
    const ordres = await ovGeneration.getAnciensOrdres();
    setAnciensOrdres(ordres);
  };

  useEffect(() => {
    if (activeTab === 'virements') {
      chargerAnciensOrdres();
    }
  }, [activeTab]);

  const handleTypeChange = (type: string) => {
    setFilters({
      ...filters,
      typeDossier: type,
      centreId: '',
      locationId: '',
      factureId: ''
    });
  };

  const chargerPeriodes = async (typeLogement: string) => {
    try {
      const response = await PeriodeApi.getPeriodesEteByTypeLogement(
        new Date().getFullYear(),
        typeLogement
      );
      const periodesEte = response.data.filter((p: Periode) => {
        const date = new Date(p?.dateEntree!);
        return date.getFullYear() === 2026 && date.getMonth() >= 5 && date.getMonth() <= 8;
      }).slice(0, 10);
      setDisponibilitePeriodes(periodesEte);
    } catch (error) {
      console.error('Erreur chargement périodes:', error);
    }
  };

  // Fonction pour charger les disponibilités d'un centre
  const chargerDisponibilitesCentre = async (centreId: number) => {
    setLoadingDisponibilite(true);
    try {
      const centreRes = await CentreEstivageApi.getCentreEstivageById(centreId);
      setDisponibiliteCentre(centreRes.data);

      const appartementsRes = await AppartementApi.getByCentreEstivage(centreId);
      setDisponibiliteAppartements(appartementsRes.data);

      if (centreRes) {
        await chargerPeriodes(centreRes.data.typeLogement);
        setSelectedCentreForDispo(centreId);
      }
    } catch (error) {
      console.error('Erreur chargement disponibilités:', error);
      showAlertModal('Erreur', 'Impossible de charger les disponibilités', 'error');
    } finally {
      setLoadingDisponibilite(false);
    }
  };

  // Fonction pour vérifier la disponibilité d'un appartement
  const verifierDisponibilite = async (appartementId: number, periodeId: number): Promise<boolean> => {
    try {
      const response = await ReservationApi.checkDisponibilite(appartementId, periodeId);
      return response.data;
    } catch (error) {
      console.error("Erreur vérification disponibilité:", error);
      return false;
    }
  };

  // Fonction pour terminer la phase active et lancer la suivante
  const handleTerminerPhase = async () => {
    console.log("handleTerminerPhase appelée");

    const phaseActive = phases.find(p => p.statut === "EN_COURS");
    console.log("phaseActive trouvée:", phaseActive);

    if (!phaseActive) {
      console.log("Aucune phase active, affichage modal info");
      showAlertModal('Information', 'Aucune phase active à terminer', 'info');
      return;
    }

    console.log("Phase active trouvée, préparation de la confirmation");

    // Vérifier si la date de début de la phase suivante est atteinte
    const phaseSuivante = phases.find(p => p.nom === "PHASE3");
    const aujourdHui = new Date();
    const dateDebutPhaseSuivante = phaseSuivante ? new Date(phaseSuivante.dateDebut!) : null;

    const messageConfirmation = dateDebutPhaseSuivante && aujourdHui < dateDebutPhaseSuivante
      ? `La phase suivante (${phaseSuivante?.nom}) est prévue pour commencer le ${dateDebutPhaseSuivante.toLocaleDateString('fr-FR')}. Voulez-vous vraiment terminer la phase actuelle et lancer la phase suivante avant la date prévue ?`
      : `Voulez-vous terminer la phase "${phaseActive.nom}" et lancer la phase suivante ?`;

    openConfirmationModal(
      'Terminer la phase',
      messageConfirmation,
      async () => {
        setTerminerPhaseLoading(true);
        try {
          console.log("chgt phase");

          await PhaseApi.activerPhaseSuivante(prestation.id);
          await fetchPhases();
          showAlertModal('Succès', `Phase "${phaseActive.nom}" terminée avec succès`, 'success');
        } catch (error) {
          console.error('Erreur lors de la terminaison de phase:', error);
          showAlertModal('Erreur', 'Erreur lors de la terminaison de la phase', 'error');
        } finally {
          setTerminerPhaseLoading(false);
        }
      },
      {
        confirmText: 'Oui, terminer la phase',
        cancelText: 'Annuler',
        type: 'warning'
      }
    );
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
    };
    const status = statusMap[statut] || { class: 'status-default', label: statut };
    return <span className={`status-badge ${status.class}`}>{status.label}</span>;
  };

  const paginatedDossiers = filteredDossiers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Fonction pour vérifier s'il y a des dossiers avec statut ENVOYE
  const hasDossiersEnvoyes = filteredDossiers.some(dossier =>
    dossier.dernierStatut === 'ENVOYE' && dossier.annee === new Date().getFullYear()
  );

  // Version modifiée de lancerSelection avec confirmation
  const lancerSelection = (isClassification: boolean) => async () => {
    try {
      if (isClassification) {
        // Vérifier d'abord s'il y a des dossiers ENVOYEs
        const dossiersEnvoyes = filteredDossiers.filter(d =>
          d.dernierStatut === 'ENVOYE' && d.annee === new Date().getFullYear()
        );

        if (dossiersEnvoyes.length === 0) {
          showAlertModal(
            'Information',
            'Aucun dossier avec le statut ENVOYE trouvé. La sélection ne peut pas être lancée.',
            'warning'
          );
          return;
        }

        // Ouvrir le modal de confirmation
        openConfirmationModal(
          'Lancer la sélection',
          `Vous êtes sur le point de lancer la sélection pour ${dossiersEnvoyes.length} dossier(s) avec le statut ENVOYE.\n\nCette action est irréversible. Voulez-vous continuer ?`,
          async () => {
            try {
              showAlertModal('Traitement en cours', 'Lancement de la sélection, merci de patienter...', 'info');
              const result = await ClassificationApi.postClassifcation(filters.annee);
              setDossiers(result.data);

              showAlertModal('Succès', 'Sélection terminée avec succès', 'success');
              fetchDossiers();
              fetchPhases();
            } catch (error) {
              console.error('Erreur lors de la sélection:', error);
              showAlertModal('Erreur', 'Erreur lors du lancement de sélection', 'error');
            }
          },
          {
            confirmText: 'Oui, lancer la sélection',
            cancelText: 'Non, annuler',
            type: 'warning'
          }
        );
      }
    } catch (error) {
      showAlertModal('Erreur', 'Erreur lors du lancement de sélection', 'error');
    }
  };

  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  // Rendu du header avec informations utilisateur
  const renderHeader = () => (
    <div className="backoffice-header">
      <div className="container-fluid">
        <div className="row align-items-center">
          <div className="col-md-6">
            <h1>
              <BiFile className="me-2" />
              Gestion des dossiers d'estivage
            </h1>
            <p className="text-muted">
              {isAdmin && "Administrateur - Accès total"}
              {isDPS && "Division Prestations Sociales - Gestion des sélections et rejets"}
              {isDAF && "Division Administrative et Financière - Gestion des OV"}
              {isConsultation && "Mode Consultation - Visualisation uniquement"}
            </p>
          </div>
          <div className="col-md-6">
            <div className="user-menu-container">
              <div className="user-info" onClick={() => setShowUserMenu(!showUserMenu)}>
                <div className="user-avatar">
                  <BiUser />
                </div>
                <div className="user-details">
                  <span className="user-name">{user?.prenom} {user?.nom}</span>
                  <span className="user-profile">{getProfilLibelle(user?.profil)}</span>
                </div>
                <BiMenu className="menu-icon" />
              </div>

              {showUserMenu && (
                <div className="user-dropdown">
                  <div className="dropdown-header">
                    <strong>{user?.prenom} {user?.nom}</strong>
                  </div>
                  <div className="dropdown-divider"></div>
                  <button className="dropdown-item" onClick={() => setShowChangePasswordModal(true)}>
                    <BiLock className="me-2" />
                    Changer mot de passe
                  </button>
                  <button className="dropdown-item text-danger" onClick={handleLogout}>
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

  const getProfilLibelle = (profil?: string) => {
    switch (profil) {
      case 'ADMIN': return 'Administrateur';
      case 'DPS': return 'DPS';
      case 'DAF': return 'DAF';
      case 'CONSULTATION': return 'Consultation';
      default: return profil;
    }
  };

  // Version modifiée de renderDossiersTab avec gestion des permissions
  const renderDossiersTab = () => (
    <div className="table-responsive">
      {loadingDossiers ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="mt-3">Chargement des dossiers...</p>
        </div>
      ) :


        <table className="table table-hover">
          <thead>
            <tr>
              <th>N° Dossier</th>
              <th>Matricule</th>
              <th>Nom complet</th>
              <th>Score</th>
              <th>Date de création</th>
              <th>Choix</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedDossiers.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-5">
                  <div className="d-flex flex-column align-items-center justify-content-center">
                    <BiFolderOpen size={48} className="text-muted mb-3" />
                    <h5 className="text-muted">Aucun dossier trouvé</h5>
                    <p className="text-muted mb-0">
                      Il n'y a actuellement aucun dossier à afficher dans cette catégorie.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedDossiers.map(dossier => (
                <tr key={dossier.id}>
                  <td className="fw-bold">{dossier.numeroDossier}</td>
                  <td>{dossier.matricule}</td>
                  <td>{dossier.nomPrenom}</td>

                  <td className="fw-bold text-primary">{dossier.score?.toFixed(2)}</td>
                  <td>
                    {dossier.dateCreation ? new Date(dossier.dateCreation).toLocaleDateString('fr-FR') : 'N/A'}
                  </td>
                  <td>
                    <span className="choix-badge">
                      {dossier.choix?.filter(c => c.statut === 'ATTRIBUE')[0]?.centre ? dossier.choix?.filter(c => c.statut === 'ATTRIBUE')[0]?.centre?.nom :
                        dossier.choix?.filter(c => c.statut === 'ATTRIBUE')[0]?.facture ? dossier.choix?.filter(c => c.statut === 'ATTRIBUE')[0]?.facture?.typeFacture : '-'}
                    </span>
                  </td>
                  <td>{getStatusBadge(dossier.dernierStatut || '')}</td>
                  <td>
                    <div className="btn-group btn-group-sm">
                      {/* Voir détails - tout le monde peut voir */}
                      <button
                        className="btn btn-outline-primary"
                        onClick={() => {
                          setSelectedDossier(dossier);
                          setShowDetailsModal(true);
                        }}
                        title="Voir détails"
                      >
                        <BiDetail />
                      </button>

                      {/* Générer OV - seulement ADMIN et DAF */}
                      {canGenerateOV && dossier.dernierStatut === 'VISE' && (
                        <button
                          className="btn btn-outline-success"
                          onClick={() => handleGenererOVIndividuel(dossier)}
                          title="Générer OV individuel"
                        >
                          <BiMoney />
                        </button>
                      )}

                      {/* Rejeter - seulement ADMIN et DPS */}
                      {canRejectOrSelect && (dossier.dernierStatut === 'ENVOYE' || dossier.dernierStatut === 'SELECTIONNE' || dossier.dernierStatut === 'PAYE' || dossier.dernierStatut === 'RESCAN') && (
                        <button
                          className="btn btn-outline-danger"
                          onClick={() => {
                            setSelectedDossier(dossier);
                            setShowRejetModal(true);
                          }}
                          title="Rejeter"
                        >
                          <BiXCircle />
                        </button>
                      )}
                      {/* Justificatif de paiement / décalage */}
                      {(!dossier.justifPaiement) && (
                        <button
                          className={'btn btn-outline-success'}
                          onClick={() => {
                            setSelectedDossier(dossier);
                            setShowJustifPaiementModal(true);
                          }}
                          title={"Ajouter une fiche incident / un justificatif de paiement"}
                        >
                          <BiFile />
                        </button>
                      )}
                      {dossier.dernierStatut === 'VIRE' && canGenerateOV && (
                        <button
                          className={'btn btn-outline-primary'}
                          title={"Extourner le virement"}
                          onClick={() => setDossierAExtourner(dossier)}
                        >
                          <BiRefresh />
                        </button>
                      )}

                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      }

      {/* Boutons - Masqués si aucun dossier */}
      {
        paginatedDossiers.length > 0 && (
          <div className="card-footer text-end d-flex justify-content-end gap-2">
            {/* Lancer la sélection - seulement ADMIN et DPS */}
            {canRejectOrSelect && phases.filter(p => p.code === 'PHASE1' && p.active && p.statut === "EN_COURS").length > 0 && (
            <button
              className={`btn me-2 ${hasDossiersEnvoyes
                ? 'btn-outline-primary'
                : 'btn-outline-primary disabled'
                }`}
              onClick={hasDossiersEnvoyes ? lancerSelection(true) : undefined}
              disabled={!hasDossiersEnvoyes}
              title={!hasDossiersEnvoyes ? "Aucun dossier avec statut ENVOYE disponible" : ""}
            >
              Lancer la sélection
              {hasDossiersEnvoyes && (
                <span className="badge bg-primary ms-2">
                  {filteredDossiers.filter(d => d.dernierStatut === 'ENVOYE' && d.annee === new Date().getFullYear()).length}
                </span>
              )}
            </button>
          )}

            {canRejectOrSelect && (
              <button
                onClick={handleEnvoiDAF}
                className="btn btn-outline-primary me-2"
                disabled={!filteredDossiers.some(d =>
                  d.dernierStatut === 'SELECTIONNE' &&
                  d.choix?.some(c =>
                    c.statut === 'ATTRIBUE' &&
                    c.facture?.typeFacture?.toLowerCase() === 'allocation saison été'
                  )
                )}
              >
                <div className="d-flex align-items-center">
                  <span>Envoyer à la DAF (allocation saison été)</span>

                  {filteredDossiers.filter(d =>
                    d.dernierStatut === 'SELECTIONNE' &&
                    d.choix?.some(c =>
                      c.statut === 'ATTRIBUE' &&
                      c.facture?.typeFacture === 'Allocation saison été'
                    )
                  ).length > 0 && (
                      <span className="ms-2 rounded-pill px-2 py-0.5 text-xs fw-bold">
                        {
                          filteredDossiers.filter(d =>
                            d.dernierStatut === 'SELECTIONNE' &&
                            d.choix?.some(c =>
                              c.statut === 'ATTRIBUE' &&
                              c.facture?.typeFacture?.toLowerCase() === 'allocation saison été'
                            )
                          ).length
                        }
                      </span>
                    )}
                </div>
              </button>
            )}

            {canRejectOrSelect && (
              <button
                onClick={handleEnvoiDAFRembFacture}
                className="btn btn-outline-primary me-2"
                disabled={!filteredDossiers.some(d =>
                  d.dernierStatut === 'VALIDE' &&
                  d.choix?.some(c =>
                    c.statut === 'ATTRIBUE' &&
                    c.facture?.typeFacture?.toLowerCase() === 'remboursement avec facture'
                  )
                )}
              >
                <div className="d-flex align-items-center">
                  <span>Envoyer à la DAF (Remboursement avec facture)</span>

                  {filteredDossiers.filter(d =>
                    d.dernierStatut === 'VALIDE' &&
                    d.choix?.some(c =>
                      c.statut === 'ATTRIBUE' &&
                      c.facture?.typeFacture === 'Remboursement avec facture'
                    )
                  ).length > 0 && (
                      <span className="ms-2 rounded-pill px-2 py-0.5 text-xs fw-bold">
                        {
                          filteredDossiers.filter(d =>
                            d.dernierStatut === 'VALIDE' &&
                            d.choix?.some(c =>
                              c.statut === 'ATTRIBUE' &&
                              c.facture?.typeFacture?.toLowerCase() === 'remboursement avec facture'
                            )
                          ).length
                        }
                      </span>
                    )}
                </div>
              </button>
            )}

            {/* Exports - tout le monde peut exporter selon la règle métier */}
            {canExport && (
              <>
                <button
                  className="btn btn-outline-primary me-2 d-flex align-items-center gap-2"
                  onClick={exportDossiersComplets}
                >
                  Export Excel
                </button>

                {/* <div className="custom-dropdown">
                <button
                  className="btn btn-outline-primary dropdown-toggle"
                  type="button"
                  onClick={() => setShowPDFDropdown(!showPDFDropdown)}
                >
                  <BiFile className="me-2" />
                  Listes globales (PDF)
                </button>

                {showPDFDropdown && (
                  <div className="custom-dropdown-menu">
                    <div className="dropdown-header">Actifs</div>
                    <button
                      className="dropdown-item"
                      onClick={() => {
                        setShowPDFDropdown(false);
                        exportFichiersSpecifiquesPDF('ACTIF', 'dossiers');
                      }}
                    >
                      Liste globale des résultats
                    </button>
                    <button
                      className="dropdown-item"
                      onClick={() => {
                        setShowPDFDropdown(false);
                        exportFichiersSpecifiquesPDF('ACTIF', 'statistiques');
                      }}
                    >
                      Liste du scoring par centre/location/remboursement/allocation
                    </button>
                    <div className="dropdown-divider"></div>
                    <div className="dropdown-header">
                      Retraités et Ayants droit
                    </div>
                    <button
                      className="dropdown-item"
                      onClick={() => {
                        setShowPDFDropdown(false);
                        exportFichiersSpecifiquesPDF('RETRAITE', 'dossiers');
                      }}
                    >
                      Liste globale des résultats
                    </button>

                    <button
                      className="dropdown-item"
                      onClick={() => {
                        setShowPDFDropdown(false);
                        exportFichiersSpecifiquesPDF('RETRAITE', 'statistiques');
                      }}
                    >
                      Liste du scoring par centre/location/remboursement/allocation
                    </button>

                  </div>
                )}
              </div> */}
              </>
            )}
          </div>
        )
      }




      {/* Modal de confirmation pour OV individuel */}
      {
        showOVIndividuelModal && dossierPourOV && (
          <div className="modal fade show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content">
                <div className="modal-header" style={{ background: '#009bb4' }}>
                  <h5 className="modal-title text-white">
                    <BiInfoCircle className="me-2" />
                    Confirmation génération OV individuel
                  </h5>
                  <button type="button" className="btn-close text-white" onClick={() => {
                    setShowOVIndividuelModal(false);
                    setDossierPourOV(null);
                    setRibActuel(null);
                  }}></button>
                </div>
                <div className="modal-body">
                  <p className="fw-bold mb-3">Vous êtes sur le point de générer un OV individuel pour :</p>
                  <div className="card bg-light">
                    <div className="card-body">
                      <table className="table table-sm table-borderless mb-0">
                        <tbody>
                          <tr>
                            <th className="ps-0 align-middle" style={{ width: '120px' }}>N° Dossier :</th>
                            <td className="fw-bold align-middle">{dossierPourOV.numeroDossier}</td>
                          </tr>
                          <tr>
                            <th className="ps-0 align-middle">Matricule :</th>
                            <td className="align-middle">{dossierPourOV.matricule}</td>
                          </tr>
                          <tr>
                            <th className="ps-0 align-middle">Nom complet :</th>
                            <td className="align-middle">{dossierPourOV.nomPrenom}</td>
                          </tr>
                          <tr>
                            <th className="ps-0 align-middle">Statut :</th>
                            <td className="ps-0 align-middle">{getStatusBadge(dossierPourOV.dernierStatut || '')}</td>
                          </tr>
                          <tr>
                            <th className="ps-0 align-middle">Montant à virer :</th>
                            <td className="fw-bold text-primary ps-0 align-middle">{dossierPourOV.montantVire?.toFixed(2)}</td>
                          </tr>
                          {dossierPourOV.extourne && (
                            <>
                              <tr>
                                <th className="ps-0 align-middle">État dossier:</th>
                                <td className="align-middle">
                                  <span className="badge bg-warning">Dossier Extourné</span>
                                </td>
                              </tr>
                              <tr>
                                <th className="ps-0 align-middle">RIB ancien :</th>
                                <td className="align-middle">
                                  <span className="badge bg-warning">{dossierPourOV.rib}</span>
                                </td>
                              </tr>
                              <tr>
                                <th className="ps-0 align-middle">RIB actuel :</th>
                                <td className="align-middle">
                                  <span className={`badge ${ribActuel === dossierPourOV.rib ? 'bg-danger' : 'bg-success'}`}>
                                    {ribActuel}
                                  </span>
                                </td>
                              </tr>
                            </>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {dossierPourOV.extourne && ribActuel === dossierPourOV.rib && (
                    <div className="alert alert-warning mt-3 mb-0">
                      <BiInfoCircle className="me-2" />
                      <strong>Attention :</strong> Le RIB actuel est identique à l'ancien RIB. La génération de l'OV est bloquée.
                    </div>
                  )}

                  <div className="alert alert-info mt-3 mb-0">
                    <BiInfoCircle className="me-2" />
                    <strong>Note :</strong> Aucun fichier UNL ne sera généré pour un OV individuel.
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setShowOVIndividuelModal(false);
                      setDossierPourOV(null);
                      setRibActuel(null);
                    }}
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={dossierPourOV.extourne && ribActuel === dossierPourOV.rib}
                    onClick={confirmerGenererOVIndividuel}
                  >
                    <BiMoney className="me-2" />
                    Confirmer la génération
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      }
    </div >
  );

  // Version modifiée de renderVirementsTab avec vérification des permissions
  const renderVirementsTab = () => {
    if (!canGenerateOV) {
      return (
        <div className="alert alert-warning">
          <BiLock className="me-2" size={24} />
          <strong>Accès restreint</strong>
          <p className="mb-0 mt-2">
            Vous n'avez pas les permissions nécessaires pour accéder à la gestion des ordres de virement.
            Cette section est réservée aux profils ADMIN et DAF.
          </p>
        </div>
      );
    }
    const getMontantDossier = (dossier: DossierEstivageEte): number => {
      const choixAttribue = dossier.choix?.find(c => c.statut === 'ATTRIBUE');
      const estAllocationSaisonEte =
        choixAttribue?.facture?.typeFacture?.toLowerCase() === 'allocation saison été';

      if (estAllocationSaisonEte) {
        return choixAttribue?.facture?.montant || 0;
      }
      return dossier.montantVire || 0;
    };
    return (
      <div>
        {/* Contenu existant de renderVirementsTab */}
        {ovGeneration.loading && (
          <div className="text-center py-3">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Génération en cours...</span>
            </div>
            <p className="mt-2">Génération des documents en cours...</p>
          </div>
        )}

        {dossiers.filter(d => d.dernierStatut === 'VISE' && !d.extourne).length >= 4 &&
          dossiersSelectionnes.length > 0 && !ovGeneration.loading && (() => {
            const montantTotalSelection = dossiers
              .filter(d => dossiersSelectionnes.includes(d.id!.toString()))
              .reduce((sum, d) => sum + getMontantDossier(d), 0);

            const depassePlafond = montantTotalSelection > 1_000_000;
            const peutGenerer = peutGenererMasse && dossiersSelectionnes.length >= 4 && !depassePlafond;

            return (
              <div className={`alert ${peutGenerer ? 'alert-success' : 'alert-warning'} mb-3 d-flex align-items-center`}>
                <i className="me-2">{peutGenerer ? '✓' : '⚠'}</i>
                <span className="flex-grow-1">
                  {dossiersSelectionnes.length} dossier(s) sélectionné(s) — Montant total :{' '}
                  <strong>{montantTotalSelection.toLocaleString('fr-FR')} Dh</strong>
                  {depassePlafond
                    ? ' - Le montant total dépasse le plafond autorisé de 1 000 000 Dh'
                    : peutGenererMasse && dossiersSelectionnes.length >= 4
                      ? ' - Tous visés et sans doublons de RIB'
                      : ' - ' + (dossiersSelectionnes.length < 4
                        ? 'Minimum 4 dossiers requis'
                        : 'Présence de RIB en double ou dossiers non visés')}
                </span>
                {peutGenerer && (
                  <button
                    className="btn btn-success ms-3"
                    onClick={handleGenererOVMasse}
                    disabled={ovGeneration.loading}
                  >
                    {ovGeneration.loading ? 'Génération...' : 'Générer OV de masse'}
                  </button>
                )}
              </div>
            );
          })()}

        {/* Sélection des dossiers */}
        {dossiers.filter(d => d.dernierStatut === 'VISE' && !d.extourne).length >= 4 && (
          <div className="mb-4">
            <h6 className="mb-3">Sélectionner les dossiers pour OV de masse</h6>
            <select
              multiple
              className="form-select"
              style={{ height: '150px' }}
              onChange={(e) => {
                const selected = Array.from(e.target.selectedOptions, option => option.value);
                handleSelectionChange(selected);
              }}
              disabled={ovGeneration.loading}
            >
              {dossiers
                .filter(d => d.dernierStatut === 'VISE' && !d.extourne)
                .map(dossier => (
                  <option key={dossier.id} value={dossier.id}>
                    {dossier.numeroDossier} - {dossier.nomPrenom}
                  </option>
                ))}
            </select>
            <small className="text-muted">
              Maintenez Ctrl pour sélectionner plusieurs dossiers (minimum 4 requis)
            </small>
          </div>
        )}

        {/* Liste des anciens ordres */}
        <h6 className="mb-3">Anciens ordres de virement</h6>
        <div className="list-group">
          <table className="table">
            <thead>
              <tr>
                <th>Numéro OV</th>
                <th>Type OV</th>
                <th>Date génération</th>
                <th>Ordre de virement</th>
                <th>Fichier bancaire</th>
                <th>Type remboursement</th>
                <th>Date de virement</th>
              </tr>
            </thead>
            <tbody>
              {anciensOrdres
                .sort((a, b) => new Date(b.dateGenerationOv).getTime() - new Date(a.dateGenerationOv).getTime())
                .map(ordre => (
                  <tr key={ordre._id}>
                    <td>{ordre.ref}</td>
                    <td>{ordre.typeOV}</td>
                    <td>{new Date(ordre.dateGenerationOv).toLocaleDateString('fr-FR')}</td>
                    <td>
                      <button
                        onClick={() => ovGeneration.telechargerFichier(ordre, 'OV')}
                        className="btn btn-sm btn-outline-primary"
                      >
                        {ordre.fichierOV}
                      </button>
                    </td>
                    <td>
                      {ordre.typeOV === 'en masse' && (
                        <button
                          onClick={() => ovGeneration.telechargerFichier(ordre, 'UNL')}
                          className="btn btn-sm btn-outline-success"
                        >
                          {ordre.fichierUNL}
                        </button>
                      )}
                    </td>
                    <td>{ordre.typeRemboursement}</td>
                    <td>
                      {ordre.dateVirementOv ? new Date(ordre.dateVirementOv).toLocaleDateString('fr-FR') : (
                        <button
                          onClick={() => {
                            setSelectedOV(ordre);
                            setShowModalDateVirement(true);
                          }}
                          className="btn btn-sm btn-outline-primary me-2"
                        >
                          <BiCalendarCheck className="me-1" />
                          Ajouter
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {anciensOrdres.length === 0 && !ovGeneration.loading && (
          <div className="text-center py-4 text-muted">
            <BiMoney size={40} className="mb-2" />
            <p>Aucun ordre de virement disponible</p>
          </div>
        )}
      </div>
    );
  };


  type Statut = "DISPONIBLE" | "INDISPONIBLE" | "BLOQUE";

  const PeriodesTableau = ({ appartements }: { appartements: Appartement[] }) => {
    const [disponibilites, setDisponibilites] = useState<{ [key: string]: Statut }>({});

    useEffect(() => {
      const chargerDisponibilites = async () => {
        const newDisponibilites: { [key: string]: Statut } = {};

        for (const app of appartements) {
          for (const periode of disponibilitePeriodes) {
            const key = `${app.id}-${periode.id}`;

            // 🔴 Appartement désactivé → BLOQUÉ
            if (!app.disponible) {
              newDisponibilites[key] = "BLOQUE";
            } else {
              const estDisponible = await verifierDisponibilite(app.id!, periode.id!);
              newDisponibilites[key] = estDisponible ? "DISPONIBLE" : "INDISPONIBLE";
            }
          }
        }

        setDisponibilites(newDisponibilites);
      };

      chargerDisponibilites();
    }, [appartements, disponibilitePeriodes]);

    const formatDate = (dateStr: Date) => {
      const date = new Date(dateStr);
      return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
    };

    const getDisponibiliteColor = (appartementId: number, periodeId: number) => {
      const key = `${appartementId}-${periodeId}`;
      const statut = disponibilites[key];

      if (!statut) return "#f5f5f5";

      switch (statut) {
        case "DISPONIBLE":
          return "#d4edda";
        case "INDISPONIBLE":
          return "#f8d7da";
        case "BLOQUE":
          return "#d6d8db";
        default:
          return "#f5f5f5";
      }
    };

    const getDisponibiliteText = (appartementId: number, periodeId: number) => {
      const key = `${appartementId}-${periodeId}`;
      const statut = disponibilites[key];

      if (!statut) return "…";

      switch (statut) {
        case "DISPONIBLE":
          return "✓";
        case "INDISPONIBLE":
          return "✗";
        case "BLOQUE":
          return "⛔";
        default:
          return "…";
      }
    };

    const getBadgeColor = (statut?: Statut) => {
      switch (statut) {
        case "DISPONIBLE":
          return "#28a745";
        case "INDISPONIBLE":
          return "#dc3545";
        case "BLOQUE":
          return "#6c757d";
        default:
          return "#adb5bd";
      }
    };

    return (
      <div style={{ overflowX: "auto", maxHeight: "500px", overflowY: "auto" }}>
        <table
          style={{
            fontSize: "0.7rem",
            minWidth: "500px",
            width: "100%",
            borderCollapse: "collapse",
            backgroundColor: "#fff",
          }}
        >
          <thead>
            <tr>
              <th
                style={{
                  padding: "0.5rem 0.25rem",
                  position: "sticky",
                  top: 0,
                  backgroundColor: "#f8f9fa",
                  borderBottom: "2px solid #dee2e6",
                  minWidth: "90px",
                  textAlign: "left",
                }}
              >
                Appartement
              </th>

              {disponibilitePeriodes.map((periode) => (
                <th
                  key={periode.id}
                  style={{
                    padding: "0.5rem 0.25rem",
                    position: "sticky",
                    top: 0,
                    backgroundColor: "#f8f9fa",
                    borderBottom: "2px solid #dee2e6",
                    textAlign: "center",
                    minWidth: "70px",
                  }}
                >
                  <div style={{ fontWeight: 600 }}>{periode.libelle}</div>
                  <div style={{ fontSize: "0.6rem", color: "#6c757d" }}>
                    {formatDate(periode.dateEntree!)} - {formatDate(periode.dateDepart!)}
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {appartements.map((appart) => (
              <tr key={appart.id}>
                <td
                  style={{
                    padding: "0.4rem 0.25rem",
                    borderBottom: "1px solid #dee2e6",
                    fontWeight: 500,
                    border: "1px solid #adb1b4",
                  }}
                >
                  <div style={{ fontWeight: 600 }}>
                    {appart.numeroAppartement}
                  </div>

                  <div style={{ fontSize: "0.6rem", color: "#6c757d" }}>
                    {appart.nbPlaces} pers.
                  </div>

                  {/* 🔴 Badge global si appartement bloqué */}
                  {!appart.disponible && (
                    <div
                      style={{
                        marginTop: "3px",
                        fontSize: "0.6rem",
                        color: "#fff",
                        backgroundColor: "#6c757d",
                        display: "inline-block",
                        padding: "2px 6px",
                        borderRadius: "4px",
                      }}
                    >
                      Bloqué
                    </div>
                  )}
                </td>

                {disponibilitePeriodes.map((periode) => {
                  const key = `${appart.id}-${periode.id}`;
                  const statut = disponibilites[key];
                  const bgColor = getDisponibiliteColor(appart.id!, periode.id!);
                  const text = getDisponibiliteText(appart.id!, periode.id!);

                  return (
                    <td
                      key={periode.id}
                      style={{
                        padding: "0.4rem 0.25rem",
                        textAlign: "center",
                        backgroundColor: bgColor,
                        fontSize: "0.85rem",
                        fontWeight: 500,
                        border: "1px solid #adb1b4",
                        cursor: statut === "BLOQUE" ? "not-allowed" : "pointer",
                      }}
                      title={
                        statut === "BLOQUE"
                          ? "Appartement désactivé"
                          : statut === "INDISPONIBLE"
                            ? "Déjà réservé"
                            : "Disponible"
                      }
                    >
                      <span
                        style={{
                          display: "inline-block",
                          width: "24px",
                          height: "24px",
                          lineHeight: "24px",
                          borderRadius: "4px",
                          backgroundColor: getBadgeColor(statut),
                          color: "#fff",
                          fontSize: "0.75rem",
                        }}
                      >
                        {text}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        {/* ✅ Légende */}
        <div
          style={{
            display: "flex",
            gap: "1rem",
            marginTop: "0.75rem",
            padding: "0.5rem",
            fontSize: "0.7rem",
            backgroundColor: "#f8f9fa",
            borderRadius: "6px",
            justifyContent: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span
              style={{
                width: "16px",
                height: "16px",
                backgroundColor: "#d4edda",
                display: "inline-block",
                borderRadius: "3px",
              }}
            ></span>
            Disponible
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span
              style={{
                width: "16px",
                height: "16px",
                backgroundColor: "#f8d7da",
                display: "inline-block",
                borderRadius: "3px",
              }}
            ></span>
            Non disponible
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span
              style={{
                width: "16px",
                height: "16px",
                backgroundColor: "#d6d8db",
                display: "inline-block",
                borderRadius: "3px",
              }}
            ></span>
            Bloqué
          </div>
        </div>
      </div>
    );
  };
  // Modifier renderPrestationsTab pour ajouter le bouton de terminaison de phase
  const renderPrestationsTab = () => (
    <div className="container-fluid px-0">
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div>
          <h4 className="text-primary fw-bold mb-2">
            {prestation?.titre}
          </h4>
          <p className="text-secondary mb-0">
            {prestation?.description}
          </p>
        </div>

        {/* Bouton pour terminer la phase active */}
        {phases.some(p => p.statut === "EN_COURS") && (isAdmin || isDPS) && (
          <button
            className="btn btn-primary"
            onClick={handleTerminerPhase}
            disabled={terminerPhaseLoading}
          >
            {terminerPhaseLoading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2"></span>
                Traitement...
              </>
            ) : (
              <>
                <BiCheck className="me-2" />
                Terminer la phase active
              </>
            )}
          </button>
        )}
      </div>

      <div className="card border-0 shadow-sm rounded-4">
        <div className="card-body p-4">
          <div className="row g-4">
            <div className="col-lg-8">
              <div className="row g-3 mb-4">
                <div className="col-md-6">
                  <div className="border rounded-4 p-3 h-100 bg-light-subtle">
                    <div className="d-flex align-items-center mb-2">
                      <BiCalendar className="text-primary me-2" size={18} />
                      <span className="small text-muted fw-semibold">Date de début</span>
                    </div>
                    <div className="fw-bold">
                      {prestation?.dateDebut
                        ? new Date(prestation.dateDebut).toLocaleDateString('fr-FR', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })
                        : 'Non définie'}
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="border rounded-4 p-3 h-100 bg-light-subtle">
                    <div className="d-flex align-items-center mb-2">
                      <BiCalendarCheck className="text-success me-2" size={18} />
                      <span className="small text-muted fw-semibold">Date de fin</span>
                    </div>
                    <div className="fw-bold">
                      {prestation?.dateFin
                        ? new Date(prestation.dateFin).toLocaleDateString('fr-FR', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })
                        : 'Non définie'}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h6 className="fw-bold mb-3">Étapes de la prestation</h6>
                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Nom</th>
                        <th>Statut</th>
                        <th>Date Début</th>
                        <th>Date Fin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {phases.map((phase) => (
                        <tr key={phase.id}>
                          <td>{phase.nom}</td>
                          <td>
                            <span className={`badge ${phase.statut === "EN_COURS" ? 'bg-success' : phase.statut === "TERMINE" ? 'bg-secondary' : 'bg-warning'}`}>
                              {phase.statut === "EN_COURS" ? 'En cours' : phase.statut === "TERMINE" ? 'Terminé' : "En attente"}
                            </span>
                          </td>
                          <td>
                            {phase.dateDebut
                              ? new Date(phase.dateDebut).toLocaleDateString('fr-FR')
                              : '-'}
                          </td>
                          <td>
                            {phase.dateFin
                              ? new Date(phase.dateFin).toLocaleDateString('fr-FR')
                              : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="col-lg-4">
              <div className="card border-0 shadow-sm rounded-4 overflow-hidden h-100">
                <img
                  src="/images/centre_estivage.jpg"
                  alt="Prestation estivage"
                  className="img-fluid h-100 object-fit-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderDisponibilitesTab = () => (
    <div>
      <div className="row mb-4">
        <div className="col-md-6">
          <label className="form-label fw-semibold">
            <BiBuilding className="me-2" />
            Sélectionner un centre ou une location
          </label>
          <select
            className="form-select"
            onChange={(e) => {
              if (e.target.value) {
                chargerDisponibilitesCentre(parseInt(e.target.value));
              }
            }}
            value={selectedCentreForDispo || ''}
          >
            <option value="">-- Choisir un centre/location --</option>
            <optgroup label="Centres d'estivage">
              {centres.map(centre => (
                <option key={centre.id} value={centre.id}>
                  {centre.nom} - {centre.ville}
                </option>
              ))}
            </optgroup>
            <optgroup label="Locations">
              {locations.map(location => (
                <option key={location.id} value={location.id}>
                  {location.nom} - {location.ville}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

      {loadingDisponibilite && (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Chargement...</span>
          </div>
          <p className="mt-3">Chargement des disponibilités...</p>
        </div>
      )}

      {!loadingDisponibilite && disponibiliteAppartements.length === 0 && selectedCentreForDispo && (
        <div className="alert alert-info">
          <BiInfoCircle className="me-2" />
          Aucun appartement trouvé pour ce centre/location.
        </div>
      )}

      {!loadingDisponibilite && disponibiliteAppartements.length > 0 && (
        <div className="card">
          <div className="card-header bg-light">
            <h5 className="mb-0">
              <BiCalendarWeek className="me-2" />
              Disponibilités - {disponibiliteCentre?.nom}
            </h5>
            <small className="text-muted">
              {disponibiliteCentre?.ville}, {disponibiliteCentre?.region}
            </small>
          </div>
          <div className="card-body">
            <PeriodesTableau appartements={disponibiliteAppartements} />
          </div>
        </div>
      )}
    </div>
  );

  // Fonctions d'export (à garder telles quelles)
  // const exportDossiersComplets = async () => {
  //   try {
  //     showAlertModal('Export en cours', 'Préparation du fichier Excel...', 'info');

  //     // Résoudre toutes les promesses en parallèle avec Promise.all
  //     const dataToExport = await Promise.all(
  //       filteredDossiers.map(async (dossier) => {
  //         // Récupérer les informations de l'adhérent
  //         let adherent: any = {};
  //         try {
  //           const response = await AdherentApi.getAdherentsByNumPpr(dossier.matricule);
  //           adherent = response.data || {};
  //         } catch (error) {
  //           console.warn(`Impossible de récupérer l'adhérent pour le matricule ${dossier.matricule}`, error);
  //         }

  //         // Récupérer l'attribution (choix avec statut ATTRIBUE)
  //         const attribution = dossier.choix?.find(c => c.statut === 'ATTRIBUE');

  //         // Calculer l'âge si non disponible
  //         const calculerAge = (dateNaissance?: string) => {
  //           if (dossier.age) return dossier.age;
  //           if (!dateNaissance) return 0;
  //           const age = (new Date(prestation.dateRef!).getTime() - new Date(adherent?.date_naissance).getTime()) /
  //             (1000 * 60 * 60 * 24 * 365.25);

  //           return age;
  //         };

  //         // Formater les choix sous forme de texte
  //         const formatChoix = (choix: any[]) => {
  //           if (!choix || choix.length === 0) return '';
  //           return choix.map((c, index) => {
  //             if (c.centre) {
  //               return `${index + 1}. ${c.centre.nom || ''} (${c.centre.typeLogement || ''})${c.statut === 'ATTRIBUE' ? ' - ATTRIBUÉ' : ''}`;
  //             } else if (c.facture) {
  //               return `${index + 1}. ${c.facture.typeFacture || ''} - ${c.facture.montant || 0} Dhs${c.statut === 'ATTRIBUE' ? ' - ATTRIBUÉ' : ''}`;
  //             }
  //             return '';
  //           }).join(' | ');
  //         };

  //         return {
  //           'Matricule': dossier.matricule || '',
  //           'Numéro de dossier': dossier.numeroDossier || '',
  //           'Nom de l\'adhérent': adherent.nom_adherent?.toUpperCase() || '',
  //           'Prénom de l\'adhérent': adherent.prenom_adherent || '',
  //           'Date de création': dossier.dateCreation ? new Date(dossier.dateCreation).toLocaleDateString('fr-FR') : '',
  //           'Statut': dossier.dernierStatut || '',
  //           'Scoring': dossier.score || 0,
  //           'Choix': formatChoix(dossier.choix || []),
  //           'Choix affecté': attribution?.centre ? attribution?.centre.nom : attribution?.facture?.typeFacture || '',

  //           'Catégorie adhérent': dossier.actifRetraite || '',
  //           'Position': adherent.position?.pos || '',
  //           'Date de naissance': dossier.dateNaissance ? new Date(dossier.dateNaissance).toLocaleDateString('fr-FR') : '',
  //           'Région': adherent.region || '',
  //           'Nom de la prestation': prestation?.titre || 'Estivage été 2026',
  //           'Montant de la facture': attribution?.facture?.montant || '',
  //           // 'Date d\'entrée': attribution?.dateDebut ? new Date(attribution.dateDebut).toLocaleDateString('fr-FR') : '',
  //           // 'Date de sortie': attribution?.dateFin ? new Date(attribution.dateFin).toLocaleDateString('fr-FR') : '',
  //           // 'Rang': dossier.rang || '',
  //           'Nombre d\'enfant': dossier.nbEnfants || 0,
  //           'Âge': dossier.age || calculerAge(dossier.dateNaissance),
  //           'Ancienneté': dossier.anciennete || '',
  //           'Nombre de bénéfices': dossier.nbBenefice || '',
  //           'Dernière année de bénéfice': dossier.anneeDernierBenefice || '',
  //           // 'Appartement': dossier.appartement || '',
  //           'Date de référence de calcul': dossier.dateRef ? new Date(dossier.dateRef).toLocaleDateString('fr-FR') : '',
  //           'Echelle': adherent.echelle || '',
  //           'Sexe': adherent.genre || '',
  //           'Direction': adherent.direction || '',
  //           'RIB': dossier.rib || '',
  //           'Email': dossier.email || '',
  //           'Téléphone': dossier.telephone || '',
  //           'Lieu du travail': adherent.lieu_travail || '',
  //           'Date du recrutement': dossier.dateRecrutement ? new Date(dossier.dateRecrutement).toLocaleDateString('fr-FR') : '',
  //           // 'Montant viré': dossier.montantVire || '',
  //           //'Période d\'estivage': attribution?.periode || ''
  //         };
  //       })
  //     );

  //     // Vérifier qu'il y a des données
  //     if (dataToExport.length === 0) {
  //       showAlertModal('Information', 'Aucune donnée à exporter', 'warning');
  //       return;
  //     }

  //     // Créer le workbook et la worksheet
  //     const wb = XLSX.utils.book_new();
  //     const ws = XLSX.utils.json_to_sheet(dataToExport);

  //     // Ajuster la largeur des colonnes
  //     const colWidths = [];
  //     const firstRow = dataToExport[0] || {};
  //     for (let i = 0; i < Object.keys(firstRow).length; i++) {
  //       colWidths.push({ wch: 25 }); // Largeur de colonne de 25 caractères
  //     }
  //     ws['!cols'] = colWidths;

  //     // Ajouter la worksheet au workbook
  //     XLSX.utils.book_append_sheet(wb, ws, 'Dossiers Estivage');

  //     // Générer le fichier Excel
  //     const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  //     const data = new Blob([excelBuffer], { type: 'application/octet-stream' });

  //     // Télécharger le fichier
  //     const date = new Date().toISOString().split('T')[0];
  //     saveAs(data, `dossiers_estivage_${date}.xlsx`);

  //     showAlertModal('Succès', `Export Excel terminé avec succès (${dataToExport.length} dossiers)`, 'success');
  //   } catch (error) {
  //     console.error('Erreur export Excel:', error);
  //     showAlertModal('Erreur', 'Erreur lors de l\'export Excel', 'error');
  //   }
  // };

  const exportDossiersComplets = async () => {
    try {
      showAlertModal('Export en cours', 'Préparation du fichier Excel...', 'info');
      // Récupérer tous les appartements une seule fois
      const allAppartementsResponse = await AppartementApi.getAllAppartements();
      const allAppartements = allAppartementsResponse.data || [];

      // Créer un map pour un accès rapide par ID
      const appartementsMap = new Map();
      allAppartements.forEach((app: any) => {
        appartementsMap.set(app.id, app);
      });
      // Récupérer tous les OV une seule fois (au lieu d'un appel API par dossier)
      const allOrdresVirementResponse = await OrdreVirementUnlApi.getAllOrdreVirementUnls();
      const allOrdresVirement = allOrdresVirementResponse.data || [];
      // Map indexée par ref pour lookup rapide via dossier.refOv
      const ovMap = new Map();
      allOrdresVirement.forEach((ov: any) => {
        ovMap.set(ov.ref, ov);
      });

      function chunk<T>(arr: T[], size: number): T[][] {
        return Array.from({ length: Math.ceil(arr.length / size) }, (_, i) =>
          arr.slice(i * size, i * size + size)
        );
      }

      const BATCH_SIZE = 50; // Réduit car on fait plus d'appels API
      const batches = chunk(filteredDossiers, BATCH_SIZE);
      const dataToExport: any[] = [];

      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];

        showAlertModal(
          'Export en cours',
          `Traitement ${Math.min((i + 1) * BATCH_SIZE, filteredDossiers.length)}/${filteredDossiers.length} dossiers...`,
          'info'
        );

        const batchResults = await Promise.all(
          batch.map(async (dossier) => {
            let adherent: any = {};
            let reservationPayee: any = null;
            let numeroAppartement = '';

            try {
              // Récupérer l'adhérent
              const response = await SnapshotAdherentApi.getSnapshotAdherentByNumPpr(dossier.matricule);
              adherent = response.data || {};
            } catch (error: any) {
              console.warn(
                `Adhérent ${dossier.matricule} - Status: ${error?.response?.status} - ${error?.message}`
              );
            }

            try {
              // Récupérer la réservation PAYEE pour ce dossier
              // Supposons que vous ayez un endpoint pour récupérer les réservations par dossier
              const reservationResponse = await ReservationApi.getReservationsByDossier(dossier?.id!);
              const reservations = reservationResponse.data || [];

              // Filtrer pour ne garder que les réservations PAYEES
              const reservationsPayees = reservations.filter((r: any) => r.statut === 'PAYEE');

              // Si plusieurs, prendre la première (ou celle la plus récente)
              if (reservationsPayees.length > 0) {
                reservationPayee = reservationsPayees[0];

                // Récupérer les détails de la période pour avoir les dates
                if (reservationPayee.periodeId) {
                  try {
                    const periodeResponse = await PeriodeApi.getPeriodeById(reservationPayee.periodeId);
                    reservationPayee.periode = periodeResponse.data || null;
                  } catch (error) {
                    console.warn(`Erreur récupération période ${reservationPayee.periodeId}:`, error);
                  }
                }
              }
            } catch (error: any) {
              console.warn(
                `Réservations pour dossier ${dossier.id} - Status: ${error?.response?.status} - ${error?.message}`
              );
            }

            try {
              // Récupérer la réservation PAYEE pour ce dossier
              // Supposons que vous ayez un endpoint pour récupérer les réservations par dossier
              const reservationResponse = await ReservationApi.getReservationsByDossier(dossier?.id!);
              const reservations = reservationResponse.data || [];

              // Filtrer pour ne garder que les réservations PAYEES
              const reservationsPayees = reservations.filter((r: any) => r.statut === 'PAYEE');

              // Si plusieurs, prendre la première (ou celle la plus récente)
              if (reservationsPayees.length > 0) {
                reservationPayee = reservationsPayees[0];

                // Récupérer les détails de la période pour avoir les dates
                if (reservationPayee.periodeId) {
                  try {
                    const periodeResponse = await PeriodeApi.getPeriodeById(reservationPayee.periodeId);
                    reservationPayee.periode = periodeResponse.data || null;
                  } catch (error) {
                    console.warn(`Erreur récupération période ${reservationPayee.periodeId}:`, error);
                  }
                }
                if (reservationPayee.appartementId) {
                  const appartement = appartementsMap.get(reservationPayee.appartementId);
                  if (appartement) {
                    numeroAppartement = appartement.numeroAppartement;
                  } else {
                    numeroAppartement = ``;
                  }
                }

              }
            } catch (error: any) {
              console.warn(
                `Réservations pour dossier ${dossier.id} - Status: ${error?.response?.status} - ${error?.message}`
              );
            }
            // Récupérer l'attribution (choix avec statut ATTRIBUE)
            const attribution = dossier.choix?.find((c: any) => c.statut === 'ATTRIBUE');
            const ovInfo = dossier.refOv ? ovMap.get(dossier.refOv) : null;
            const ovExtourneInfo = dossier.extourneRefOv ? ovMap.get(dossier.extourneRefOv) : null;

            const calculerAge = (dateNaissance?: string) => {
              if (dossier.age) return dossier.age;
              if (!dateNaissance) return 0;
              const age =
                (new Date(prestation.dateRef!).getTime() - new Date(adherent?.date_naissance).getTime()) /
                (1000 * 60 * 60 * 24 * 365.25);
              return age;
            };

            const formatChoix = (choix: any[]) => {
              if (!choix || choix.length === 0) return '';
              return choix
                .map((c, index) => {
                  if (c.centre) {
                    return `${index + 1}. ${c.centre.nom || ''} (${c.centre.typeLogement || ''})${c.statut === 'ATTRIBUE' ? ' - ATTRIBUÉ' : ''}`;
                  } else if (c.facture) {
                    return `${index + 1}. ${c.facture.typeFacture || ''} - ${c.facture.montant || 0} Dhs${c.statut === 'ATTRIBUE' ? ' - ATTRIBUÉ' : ''}`;
                  }
                  return '';
                })
                .join(' | ');
            };

            return {
              'Matricule': dossier.matricule || '',
              'Numéro de dossier': dossier.numeroDossier || '',
              'Nom de l\'adhérent': adherent.nom_adherent?.toUpperCase() || '',
              'Prénom de l\'adhérent': adherent.prenom_adherent || '',
              'Date de création': dossier.dateCreation ? new Date(dossier.dateCreation).toLocaleDateString('fr-FR') : '',
              'Statut': dossier.dernierStatut || '',
              'Scoring': dossier.score || 0,
              'Choix': formatChoix(dossier.choix || []),
              'Choix affecté': attribution?.centre
                ? attribution.centre.nom
                : attribution?.facture?.typeFacture || '',
              // === NOUVELLES COLONNES POUR LES RÉSERVATIONS PAYÉES ===
              'Statut Paiement': reservationPayee ? 'PAYÉ' : '',
              'Appartement réservé': numeroAppartement, // ← NUMÉRO D'APPARTEMENT
              'Nombre de personnes': reservationPayee?.nbPlaces || '',
              "Date d'entrée": reservationPayee?.periode?.dateEntree
                ? new Date(reservationPayee.periode.dateEntree).toLocaleDateString('fr-FR')
                : '',
              "Date de départ": reservationPayee?.periode?.dateDepart
                ? new Date(reservationPayee.periode.dateDepart).toLocaleDateString('fr-FR')
                : '',
              'Montant payé': reservationPayee?.montantTotal || '',
              'Service de nettoyage': reservationPayee?.serviceNettoyage ? 'Inclus' : '',
              'Montant service nettoyage': reservationPayee?.montantServiceNettoyage || '',
              'Date de réservation': reservationPayee?.dateReservation
                ? new Date(reservationPayee.dateReservation).toLocaleDateString('fr-FR')
                : '',
              'numéro OV': dossier.refOv || '',
              'Date génération OV': ovInfo?.dateGenerationOv
                ? new Date(ovInfo.dateGenerationOv).toLocaleDateString('fr-FR')
                : '',
              'Date virement OV': ovInfo?.dateVirementOv
                ? new Date(ovInfo.dateVirementOv).toLocaleDateString('fr-FR')
                : '',
              'Fichier UNL': ovInfo?.fichierUNL || '',
              'Numéro de remise': ovInfo?.numeroUNL || '',
              'numéro OV extourne': dossier.extourneRefOv || '',
              'date génération OV extourne': ovExtourneInfo?.dateGenerationOv
                ? new Date(ovExtourneInfo.dateGenerationOv).toLocaleDateString('fr-FR') : '',
              'date virement OV extourne': ovExtourneInfo?.dateVirementOv
                ? new Date(ovExtourneInfo.dateVirementOv).toLocaleDateString('fr-FR') : '',
              'RIB OV extourne': dossier.extourneRib || '',
              'Catégorie adhérent': dossier.actifRetraite || '',
              'Position': adherent.position || '',
              'Date de naissance': dossier.dateNaissance
                ? new Date(dossier.dateNaissance).toLocaleDateString('fr-FR')
                : '',
              'Région': adherent.region || '',
              'Nom de la prestation': prestation?.titre || 'Estivage été 2026',
              'Montant viré': dossier.montantVire || '',
              'Motifs supplémentaires': dossier.motif,
              'Nombre d\'enfant': dossier.nbEnfants || 0,
              'Âge': dossier.age || calculerAge(dossier.dateNaissance),
              'Ancienneté': dossier.anciennete || '',
              'Nombre de bénéfices': dossier.nbBenefice || '',
              'Dernière année de bénéfice': dossier.anneeDernierBenefice || '',
              'Date de référence de calcul': dossier.dateRef
                ? new Date(dossier.dateRef).toLocaleDateString('fr-FR')
                : '',
              'Echelle': adherent.echelle || '',
              'Echelon': adherent.echelon || '',
              'Sexe': adherent.genre || '',
              'Direction': adherent.direction || '',
              'RIB': dossier.rib || '',
              'Email': dossier.email || '',
              'Téléphone': dossier.telephone || '',
              'Lieu du travail': adherent.lieu_travail || '',
              'Date du recrutement': dossier.dateRecrutement
                ? new Date(dossier.dateRecrutement).toLocaleDateString('fr-FR')
                : '',
            };
          })
        );

        dataToExport.push(...batchResults);

        if (i < batches.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }

      if (dataToExport.length === 0) {
        showAlertModal('Information', 'Aucune donnée à exporter', 'warning');
        return;
      }

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(dataToExport);

      const colWidths = Object.keys(dataToExport[0] || {}).map(() => ({ wch: 25 }));
      ws['!cols'] = colWidths;

      XLSX.utils.book_append_sheet(wb, ws, 'Dossiers Estivage');

      const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], { type: 'application/octet-stream' });
      const date = new Date().toISOString().split('T')[0];
      saveAs(blob, `dossiers_estivage_${date}.xlsx`);

      showAlertModal('Succès', `Export Excel terminé avec succès (${dataToExport.length} dossiers)`, 'success');
    } catch (error) {
      console.error('Erreur export Excel:', error);
      showAlertModal('Erreur', 'Erreur lors de l\'export Excel', 'error');
    }
  };

  const ajouterNumerosPages = (doc: any, pageCourante: any, totalPages: any) => {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(
      `${pageCourante}/${totalPages}`,
      pageWidth - 20, // Position X (à droite)
      pageHeight - 10, // Position Y (en bas)
      { align: 'right' }
    );
  };

  const exportFichiersSpecifiquesPDF = async (
    typePersonne: 'ACTIF' | 'RETRAITE',
    typeDoc: 'dossiers' | 'statistiques'
  ) => {
    try {
      showAlertModal(
        'Export en cours',
        `Préparation du PDF ${getLibelleTypeDoc(typeDoc)} pour ${getLibelleCategorie(typePersonne)}...`,
        'info'
      );

      const anneeCourante = new Date().getFullYear();

      // Filtrer les dossiers
      const dossiersFiltres = filteredDossiers
        .filter(dossier => {
          if (dossier.annee !== anneeCourante) return false;

          const typeOk = typePersonne === 'ACTIF'
            ? dossier.actifRetraite?.toLowerCase() === 'act' ||
            dossier.actifRetraite?.toLowerCase() === 'actif'
            : dossier.actifRetraite?.toLowerCase() === 'ret' ||
            dossier.actifRetraite?.toLowerCase() === 'dcd';

          if (!typeOk) return false;

          const aUnChoixAttribue = dossier.choix?.some(
            (choix: any) => choix.statut === 'ATTRIBUE'
          );
          const estRejete = dossier.dernierStatut === 'REJETE_APRES_SELECTION';

          return aUnChoixAttribue || estRejete;
        });
      if (dossiersFiltres.length === 0) {
        showAlertModal(
          'Information',
          `Aucun dossier trouvé pour ${getLibelleCategorie(typePersonne)} en ${anneeCourante}`,
          'warning'
        );
        return;
      }

      const dossiersTries = [...dossiersFiltres].sort((a, b) => {
        const nomCompare = (a.nom || '').localeCompare(b.nom || '', 'fr', { sensitivity: 'base' });
        if (nomCompare !== 0) return nomCompare;
        return (a.prenom || '').localeCompare(b.prenom || '', 'fr', { sensitivity: 'base' });
      }) as DossierEstivageEte[];

      if (typeDoc === 'dossiers') {
        await genererPDFDossiersIndividuels(dossiersTries, typePersonne, anneeCourante);
      } else {
        await genererPDFStatistiques(dossiersTries, typePersonne, anneeCourante);
      }

    } catch (error) {
      console.error('Erreur export PDF:', error);
      showAlertModal('Erreur', "Erreur lors de l'export du fichier PDF", 'error');
    }
  };

  const getLibelleTypeDoc = (type: string): string => {
    return type === 'dossiers' ? 'dossiers individuels' : 'statistiques';
  };

  const genererPDFDossiersIndividuels = async (dossiers: DossierEstivageEte[], typePersonne: 'ACTIF' | 'RETRAITE', annee: number) => {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });
    const pageWidth = pdf.internal.pageSize.getWidth();

    pdf.setFontSize(14);
    pdf.setTextColor(0, 51, 102);

    const ligne1 = `${getLibelleCategorie(typePersonne) === 'Actifs' ? 'Tableau 3 :' : 'Tableau 4 :'}`;
    const ligne2 = `Résultat global de l'Estivage Été ${annee} par ordre alphabétique `;
    const ligne3 = `- ${getLibelleCategorie(typePersonne)} -`;

    pdf.text(ligne1, pageWidth / 2, 20, { align: 'center' });
    pdf.text(ligne2, pageWidth / 2, 28, { align: 'center' });
    pdf.setFontSize(20);
    pdf.text(ligne3, pageWidth / 2, 38, { align: 'center' });

    // Fonctions de masquage
    const maskMatricule = (matricule?: string) => {
      if (!matricule) return '';
      if (matricule.length <= 2) return '*'.repeat(matricule.length);
      return matricule.slice(0, -2) + '**';
    };

    const maskNom = (nom?: string) => {
      if (!nom) return '';
      if (nom.length <= 1) return nom;
      return nom.charAt(0) + nom.charAt(1) + '*'.repeat(nom.length - 2);
    };

    // Préparer les données pour le tableau
    const tableData = dossiers.map(dossier => {
      const nom = dossier.nom || '';
      const prenom = dossier.prenom || '';

      let libelleAttribution: string;

      if (dossier.dernierStatut === 'REJETE_APRES_SELECTION') {
        libelleAttribution = 'Non sélectionné';
      } else {
        const attribution = dossier.choix?.find(c => c.statut === 'ATTRIBUE');
        libelleAttribution =
          attribution?.centre?.nom
          ?? (attribution?.facture?.typeFacture
            ? `${attribution.facture.typeFacture}`
            : 'Non attribué');
      }

      return [
        maskMatricule(dossier.matricule?.toString() ?? ''),
        maskNom(nom),
        prenom || '',
        (dossier.score ?? 0).toFixed(2),
        libelleAttribution,
      ];
    }) as string[][];

    // Générer le tableau avec autoTable
    autoTable(pdf, {
      head: [['Matricule', 'Nom', 'Prénom', 'Score', 'Centre/Location/Remboursement/Allocation']],
      body: tableData,
      startY: 50,
      styles: {
        fontSize: 9,
        cellPadding: 3,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.1
      },
      headStyles: {
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        fontStyle: 'bold',
        lineColor: [0, 0, 0],
        lineWidth: 0.2
      },
      alternateRowStyles: {
        fillColor: [255, 255, 255]
      },
      margin: { left: 14, right: 14 },
      // Ajouter un callback pour chaque page
      didDrawPage: function (data) {
        // Récupérer le numéro de la page courante
        const pageNumber = data.pageNumber;

        // Compter le nombre total de pages après génération complète
        // Pour l'instant, on utilise une estimation
        setTimeout(() => {
          const totalPages = (pdf.internal as any).getNumberOfPages();
          pdf.setFontSize(8);
          pdf.setTextColor(100, 100, 100);
          pdf.text(
            `${pageNumber}/${totalPages}`,
            pdf.internal.pageSize.getWidth() - 20,
            pdf.internal.pageSize.getHeight() - 20
          );
        }, 0);
      }
    });

    // Solution alternative plus fiable : ajouter les numéros après la génération
    // Récupérer le nombre total de pages après autoTable
    const totalPages = (pdf.internal as any).getNumberOfPages();

    // Ajouter les numéros de pages sur toutes les pages
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      pdf.setFontSize(8);
      pdf.setTextColor(100, 100, 100);
      pdf.text(
        `${i}/${totalPages}`,
        pdf.internal.pageSize.getWidth() - 20,
        pdf.internal.pageSize.getHeight() - 15
      );
    }

    const date = new Date().toISOString().split('T')[0];
    const suffix = typePersonne === 'ACTIF' ? 'actifs' : 'retraites_ayants_droit';
    pdf.save(`liste_globale_des_resultats_${suffix}_${date}.pdf`);

    showAlertModal('Succès', `PDF des dossiers individuels généré avec succès pour ${getLibelleCategorie(typePersonne)}`, 'success');
  };
  // const genererPDFStatistiques = async (dossiers: DossierEstivageEte[], typePersonne: 'ACTIF' | 'RETRAITE', annee: number) => {
  //   const pdf = new jsPDF({
  //     orientation: 'landscape',
  //     unit: 'mm',
  //     format: 'a4'
  //   });

  //   pdf.setFontSize(14);
  //   pdf.setTextColor(0, 51, 102);
  //   pdf.text(`Liste globale des résultats par centre/location/remboursement/allocation et par score - ${getLibelleCategorie(typePersonne)} - Estivage été ${annee}`, 14, 20);
  //   pdf.text(`(Triés par score décroissant)`, 14, 28);

  //   // pdf.setFontSize(10);
  //   // pdf.setTextColor(100, 100, 100);
  //   // pdf.text(`Généré le ${new Date().toLocaleDateString('fr-FR')}`, 14, 36);

  //   // Agrégation des données UNIQUEMENT POUR LES ATTRIBUTIONS
  //   const statsMap = new Map<string, ExportStatData>();

  //   dossiers.forEach(dossier => {
  //     // Ne prendre que le choix attribué
  //     const choixAttribue = dossier.choix?.find(c =>
  //       c.statut === 'ATTRIBUE'
  //     );

  //     if (choixAttribue && (choixAttribue.centre || choixAttribue.facture)) {
  //       // Construction de la clé unique par centre/facture
  //       let id: string;
  //       let nom: string;
  //       let type: string;
  //       let places: number;

  //       if (choixAttribue.centre) {
  //         if (choixAttribue.centre.typeLogement === "Centre estivage") {
  //           id = `centre-${choixAttribue.centre.id}`;
  //           nom = choixAttribue.centre.nom || '';
  //           type = 'Centre estivage';
  //           places = typePersonne === 'ACTIF'
  //             ? (choixAttribue.centre.actif || 0)
  //             : (choixAttribue.centre.retraite || 0);
  //         } else {
  //           id = `location-${choixAttribue.centre.id}`;
  //           nom = choixAttribue.centre.nom || '';
  //           type = 'Location';
  //           places = typePersonne === 'ACTIF'
  //             ? (choixAttribue.centre.actif || 0)
  //             : (choixAttribue.centre.retraite || 0);
  //         }
  //       } else {
  //         id = `facture-${choixAttribue.facture?.id}`;
  //         nom = choixAttribue.facture?.typeFacture || '';
  //         type = 'Remboursement de facture';
  //         places = typePersonne === 'ACTIF'
  //           ? (choixAttribue.facture?.nbBenifActif || 0)
  //           : (choixAttribue.facture?.nbBenifRetraite || 0);
  //       }

  //       if (!statsMap.has(id)) {
  //         statsMap.set(id, {
  //           type,
  //           nom,
  //           places: 0,
  //           scoreMin: dossier.score || 0,
  //           scoreMax: dossier.score || 0
  //         });
  //       }

  //       const entry = statsMap.get(id)!;
  //       entry.places++;

  //       if (dossier.score) {
  //         entry.scoreMin = Math.min(entry.scoreMin, dossier.score);
  //         entry.scoreMax = Math.max(entry.scoreMax, dossier.score);
  //       }
  //     }
  //   });

  //   // Trier les données par type et par nom
  //   const sortedStats = Array.from(statsMap.values()).sort((a, b) => {
  //     if (a.type !== b.type) return a.type.localeCompare(b.type);
  //     return a.nom.localeCompare(b.nom);
  //   });

  //   // Séparer les stats par catégorie
  //   const statsCentres = sortedStats.filter(s => s.type === 'Centre estivage');
  //   const statsLocations = sortedStats.filter(s => s.type === 'Location');
  //   const statsFactures = sortedStats.filter(s => s.type === 'Remboursement de facture');

  //   let startY = 45;

  //   // Tableau pour les centres
  //   if (statsCentres.length > 0) {
  //     const centresData = statsCentres.map(stat => [
  //       stat.type,
  //       stat.nom,
  //       stat.places.toString(),
  //       stat.scoreMin.toFixed(2),
  //       stat.scoreMax.toFixed(2)
  //     ]);

  //     autoTable(pdf, {
  //       head: [['Type', 'Nom du Centre', 'Places attribuées', 'Score Min', 'Score Max']],
  //       body: centresData,
  //       startY: startY,
  //       styles: {
  //         fontSize: 9,
  //         cellPadding: 3,
  //         textColor: [0, 0, 0],
  //         lineColor: [0, 0, 0],
  //         lineWidth: 0.1
  //       },
  //       headStyles: {
  //         fillColor: [255, 255, 255],
  //         textColor: [0, 0, 0],
  //         fontStyle: 'bold',
  //         lineColor: [0, 0, 0],
  //         lineWidth: 0.2
  //       },
  //       alternateRowStyles: {
  //         fillColor: [255, 255, 255]
  //       },
  //       columnStyles: {
  //         0: { cellWidth: 40 },
  //         1: { cellWidth: 80 },
  //         2: { cellWidth: 40, halign: 'center' },
  //         3: { cellWidth: 30, halign: 'center' },
  //         4: { cellWidth: 30, halign: 'center' }
  //       }
  //     });

  //     startY = (pdf as any).lastAutoTable.finalY + 15;
  //   }

  //   // Tableau pour les locations
  //   if (statsLocations.length > 0) {
  //     const locationsData = statsLocations.map(stat => [
  //       stat.type,
  //       stat.nom,
  //       stat.places.toString(),
  //       stat.scoreMin.toFixed(2),
  //       stat.scoreMax.toFixed(2)
  //     ]);

  //     autoTable(pdf, {
  //       head: [['Type', 'Nom de la Location', 'Places attribuées', 'Score Min', 'Score Max']],
  //       body: locationsData,
  //       startY: startY,
  //       styles: {
  //         fontSize: 9,
  //         cellPadding: 3,
  //         textColor: [0, 0, 0],
  //         lineColor: [0, 0, 0],
  //         lineWidth: 0.1
  //       },
  //       headStyles: {
  //         fillColor: [255, 255, 255],
  //         textColor: [0, 0, 0],
  //         fontStyle: 'bold',
  //         lineColor: [0, 0, 0],
  //         lineWidth: 0.2
  //       },
  //       alternateRowStyles: {
  //         fillColor: [255, 255, 255]
  //       },
  //       columnStyles: {
  //         0: { cellWidth: 40 },
  //         1: { cellWidth: 80 },
  //         2: { cellWidth: 30, halign: 'center' },
  //         3: { cellWidth: 30, halign: 'center' },
  //         4: { cellWidth: 30, halign: 'center' }
  //       }
  //     });

  //     startY = (pdf as any).lastAutoTable.finalY + 15;
  //   }

  //   // Tableau pour les factures
  //   if (statsFactures.length > 0) {
  //     const facturesData = statsFactures.map(stat => [
  //       stat.type,
  //       stat.nom,
  //       stat.places.toString(),
  //       stat.scoreMin.toFixed(2),
  //       stat.scoreMax.toFixed(2)
  //     ]);

  //     autoTable(pdf, {
  //       head: [['Type', 'Type Facture', 'Places attribuées', 'Score Min', 'Score Max']],
  //       body: facturesData,
  //       startY: startY,
  //       styles: {
  //         fontSize: 9,
  //         cellPadding: 3,
  //         textColor: [0, 0, 0],
  //         lineColor: [0, 0, 0],
  //         lineWidth: 0.1
  //       },
  //       headStyles: {
  //         fillColor: [255, 255, 255],
  //         textColor: [0, 0, 0],
  //         fontStyle: 'bold',
  //         lineColor: [0, 0, 0],
  //         lineWidth: 0.2
  //       },
  //       alternateRowStyles: {
  //         fillColor: [255, 255, 255]
  //       },
  //       columnStyles: {
  //         0: { cellWidth: 50 },
  //         1: { cellWidth: 70 },
  //         2: { cellWidth: 50, halign: 'center' },
  //         3: { cellWidth: 30, halign: 'center' },
  //         4: { cellWidth: 30, halign: 'center' }
  //       }
  //     });
  //   }

  //   const date = new Date().toISOString().split('T')[0];
  //   const suffix = typePersonne === 'ACTIF' ? 'actifs' : 'retraites_ayants_droit';
  //   pdf.save(`statistiques_attributions_${suffix}_${date}.pdf`);

  //   showAlertModal('Succès', `PDF des statistiques généré avec succès pour ${getLibelleCategorie(typePersonne)}`, 'success');
  // };

  const genererPDFStatistiques = async (
    dossiers: DossierEstivageEte[],
    typePersonne: 'ACTIF' | 'RETRAITE',
    annee: number
  ) => {
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    });
    const pageWidth = pdf.internal.pageSize.getWidth();

    pdf.setFontSize(14);
    pdf.setTextColor(0, 51, 102);
    pdf.text(
      `Tableau ${typePersonne === 'ACTIF' ? '1' : '2'} :`,
      pageWidth / 2,
      18,
      { align: 'center' }
    );
    pdf.text(
      `Résultat du scoring minimum et maximum des prestations Estivage Été ${annee}`,
      pageWidth / 2,
      26,
      { align: 'center' }
    );

    pdf.setFontSize(20);
    pdf.text(
      `- ${getLibelleCategorie(typePersonne)} -`,
      pageWidth / 2,
      36,
      { align: 'center' }
    );

    // pdf.setFontSize(10);
    // pdf.setTextColor(100, 100, 100);
    // pdf.text(
    //   `Catégorie : ${getLibelleCategorie(typePersonne)} - Estivage été ${annee}`,
    //   14,
    //   28
    // );

    const statsMap = new Map<string, ExportStatData>();

    dossiers.forEach((dossier) => {
      const choixAttribue = dossier.choix?.find(
        (c) => c.statut === 'ATTRIBUE'
      );

      if (choixAttribue && (choixAttribue.centre || choixAttribue.facture)) {
        let id: string;
        let nom: string;
        let type: string;

        if (choixAttribue.centre) {
          if (choixAttribue.centre.typeLogement === 'Centre estivage') {
            id = `centre-${choixAttribue.centre.id}`;
            nom = choixAttribue.centre.nom || '';
            type = 'Centre estivage';
          } else {
            id = `location-${choixAttribue.centre.id}`;
            nom = choixAttribue.centre.nom || '';
            type = 'Location';
          }
        } else {
          id = `facture-${choixAttribue.facture?.id}`;
          nom = choixAttribue.facture?.typeFacture + ' (' + choixAttribue.facture?.montant + ' Dhs)' || '';
          type = 'Remboursement de facture';
        }

        if (!statsMap.has(id)) {
          statsMap.set(id, {
            type,
            nom,
            places: 0,
            scoreMin: dossier.score || 0,
            scoreMax: dossier.score || 0
          });
        }

        const entry = statsMap.get(id)!;

        entry.places++;

        if (dossier.score !== null && dossier.score !== undefined) {
          entry.scoreMin = Math.min(entry.scoreMin, dossier.score);
          entry.scoreMax = Math.max(entry.scoreMax, dossier.score);
        }
      }
    });

    const stats = Array.from(statsMap.values());

    const orderedStats = [
      ...stats
        .filter((s) => s.type === 'Remboursement de facture')
        .sort((a, b) => a.nom.localeCompare(b.nom)),
      ...stats
        .filter((s) => s.type === 'Centre estivage')
        .sort((a, b) => a.nom.localeCompare(b.nom)),

      ...stats
        .filter((s) => s.type === 'Location')
        .sort((a, b) => a.nom.localeCompare(b.nom))
    ];
    const tableWidth = 140 + 40 + 40; // somme des columnStyles cellWidth
    const marginLeft = (pageWidth - tableWidth) / 2;

    const tableData = orderedStats.map((stat) => [
      stat.nom,
      stat.scoreMax.toFixed(2),
      stat.scoreMin.toFixed(2),
      // stat.places.toString()
    ]);

    autoTable(pdf, {
      head: [[
        'Centre / Location / Remboursement / Allocation',
        'Score maximum',
        'Score minimum'
        // ,
        // 'Nombre attribué'
      ]],
      body: tableData,
      startY: 50,
      margin: { left: marginLeft, right: marginLeft },
      styles: {
        fontSize: 9,
        cellPadding: 3,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.1
      },
      headStyles: {
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        fontStyle: 'bold',
        lineColor: [0, 0, 0],
        lineWidth: 0.2
      },
      alternateRowStyles: {
        fillColor: [255, 255, 255]
      },
      columnStyles: {
        0: { cellWidth: 140 },
        1: { cellWidth: 40, halign: 'center' },
        2: { cellWidth: 40, halign: 'center' }
        // 3: { cellWidth: 40, halign: 'center' }
      }
    });

    const date = new Date().toISOString().split('T')[0];
    const suffix =
      typePersonne === 'ACTIF'
        ? 'actifs'
        : 'retraites_ayants_droit';

    pdf.save(
      `resultat_scoring_par_centre_location_remboursement_allocation_${suffix}_${date}.pdf`
    );

    showAlertModal(
      'Succès',
      `PDF généré avec succès pour ${getLibelleCategorie(typePersonne)}`,
      'success'
    );
  };
  const getLibelleCategorie = (type: string): string => {
    switch (type) {
      case 'ACTIF': return 'Actifs';
      case 'RETRAITE': return 'Retraités et Ayants droit';
      default: return type;
    }
  };

  return (
    <div className="backoffice-estivage">
      {renderHeader()}

      {/* Statistiques */}
      <div className="stats-cards">
        <div className="container-fluid">
          <div className="row">
            <div className="col-md-2">
              <div className="stat-card">
                <div className="stat-icon bg-primary">
                  <BiFile />
                </div>
                <div className="stat-content">
                  <h3>{loadingDossiers ? <BiLoader /> : stats.total}</h3>
                  <p>Dossiers</p>
                </div>
              </div>
            </div>
            <div className="col-md-2">
              <div className="stat-card">
                <div className="stat-icon bg-warning">
                  <BiTime />
                </div>
                <div className="stat-content">
                  <h3>
                    {loadingDossiers ? <BiLoader /> : stats.enAttente}
                  </h3>
                  <p>Envoyés</p>
                </div>
              </div>
            </div>
            <div className="col-md-2">
              <div className="stat-card">
                <div className="stat-icon bg-info">
                  <BiBuilding />
                </div>
                <div className="stat-content">
                  <h3>
                    {loadingDossiers ? <BiLoader /> : stats.attribues}
                  </h3>
                  <p>Sélectionnés</p>
                </div>
              </div>
            </div>
            <div className="col-md-2">
              <div className="stat-card">
                <div className="stat-icon bg-danger">
                  <BiXCircle />
                </div>
                <div className="stat-content">
                  <h3>
                    {loadingDossiers ? <BiLoader /> : stats.refuses}
                  </h3>
                  <p>Rejetés</p>
                </div>
              </div>
            </div>
            <div className="col-md-2">
              <div className="stat-card">
                <div className="stat-icon bg-success">
                  <BiCheckCircle />
                </div>
                <div className="stat-content">
                  <h3>
                    {loadingDossiers ? <BiLoader /> : stats.vises}
                  </h3>
                  <p>Visés</p>
                </div>
              </div>
            </div>

            <div className="col-md-2">
              <div className="stat-card">
                <div className="stat-icon bg-success">
                  <BiCreditCard />
                </div>
                <div className="stat-content">
                  <h3>
                    {loadingDossiers ? <BiLoader /> : stats.vires}
                  </h3>
                  <p>Virés</p>
                </div>
              </div>
            </div>
            <div className="col-md-2 mt-4">
              <div className="stat-card">
                <div className="stat-icon bg-success">
                  <BiCreditCard />
                </div>
                <div className="stat-content">
                  <h3>
                    {loadingDossiers ? <BiLoader /> : stats.payes}
                  </h3>
                  <p>Payés</p>
                </div>
              </div>
            </div>
            <div className="col-md-2 mt-4">
              <div className="stat-card">
                <div className="stat-icon bg-success">
                  <BiDownload />
                </div>
                <div className="stat-content">
                  <h3>
                    {loadingDossiers ? <BiLoader /> : stats.docsEnvoyes}
                  </h3>
                  <p>Docs envoyés</p>
                </div>
              </div>
            </div>
            <div className="col-md-2 mt-4">
              <div className="stat-card">
                <div className="stat-icon bg-success">
                  <BiDownload />
                </div>
                <div className="stat-content">
                  <h3>
                    {loadingDossiers ? <BiLoader /> : stats.rescan}
                  </h3>
                  <p>Docs rescannés</p>
                </div>
              </div>
            </div>
            <div className="col-md-2 mt-4">
              <div className="stat-card">
                <div className="stat-icon bg-success">
                  <BiSolidCheckCircle />
                </div>
                <div className="stat-content">
                  <h3>
                    {loadingDossiers ? <BiLoader /> : stats.valides}
                  </h3>
                  <p>Validés</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filtres */}
      <div className="filters-section">
        <div className="container-fluid">
          <div className="card">
            <div className="card-header">
              <BiFilter className="me-2" />
              Filtres
            </div>
            <div className="card-body">
              {/* ... filtres existants ... */}
              <div className="row">
                <div className="col-md-2">
                  <label className="form-label">Année</label>
                  <select
                    className="form-select"
                    value={filters.annee}
                    onChange={(e) => setFilters({ ...filters, annee: parseInt(e.target.value) })}
                  >
                    <option value="">Tous</option>
                    {annees.map(annee => (
                      <option key={annee} value={annee}>{annee}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-2">
                  <label className="form-label">Statut</label>
                  <select
                    className="form-select"
                    value={filters.statut}
                    onChange={(e) => setFilters({ ...filters, statut: e.target.value })}
                  >
                    <option value="TOUS">Tous</option>
                    <option value="ENVOYE">Envoyé</option>
                    <option value="SELECTIONNE">Sélectionné</option>
                    <option value="VALIDE">Validé</option>
                    <option value="VISE">Visé</option>
                    <option value="VIRE">Viré</option>
                    <option value="PAYE">Payé</option>
                    <option value="DOCS_ENVOYES">Documents Envoyés</option>
                    <option value="RESCAN">Documents Rescannés</option>
                    <option value="REJETE">Rejeté</option>
                    <option value="REJET_POUR_RESCAN">Rejeté pour rescan</option>
                    <option value="REJETE_AVANT_SELECTION">Rejeté avant sélection</option>
                    <option value="REJETE_APRES_SELECTION">Rejeté après sélection</option>
                    <option value="REJET_SANS_BENEFICE">Rejeté sans bénéfice</option>
                    <option value="REJET_AVEC_BENEFICE">Rejeté avec bénéfice</option>
                    <option value="REJET_DEFINITIF">Rejet définitif</option>
                    <option value="REJETE_ADHERENT">Rejeté par l'adhérent</option>
                  </select>
                </div>
                <div className="col-md-2">
                  <label className="form-label">Type Adhérent</label>
                  <select
                    className="form-select"
                    value={filters.typeAdherent}
                    onChange={(e) => setFilters({ ...filters, typeAdherent: e.target.value })}
                  >
                    <option value="TOUS">Tous</option>
                    <option value="ACTIF">Actif</option>
                    <option value="RETRAITE">Retraité</option>
                    <option value="AYANT_DROIT">Ayant droit</option>
                  </select>
                </div>
                <div className="col-md-2">
                  <label className="form-label">Score min</label>
                  <input
                    type="number"
                    className="form-control"
                    value={filters.scoreMin}
                    onChange={(e) => setFilters({ ...filters, scoreMin: e.target.value })}
                    placeholder="Min"
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label">Score max</label>
                  <input
                    type="number"
                    className="form-control"
                    value={filters.scoreMax}
                    onChange={(e) => setFilters({ ...filters, scoreMax: e.target.value })}
                    placeholder="Max"
                  />
                </div>
              </div>
              <div className="row mt-3">
                <div className="col-md-2">
                  <label className="form-label">Type estivage</label>
                  <select
                    className="form-select"
                    value={filters.typeDossier}
                    onChange={(e) => handleTypeChange(e.target.value)}
                  >
                    <option value="TOUS">Tous</option>
                    <option value="CENTRE">Centre</option>
                    <option value="LOCATION">Location</option>
                    <option value="FACTURE">Allocation & Remboursement</option>
                  </select>
                </div>
                {(filters.typeDossier === 'TOUS' || filters.typeDossier === 'CENTRE') && (
                  <div className="col-md-2">
                    <label className="form-label">Centre</label>
                    <select
                      className="form-select"
                      value={filters.centreId}
                      onChange={(e) => setFilters({ ...filters, centreId: e.target.value, locationId: '', factureId: '' })}
                    >
                      <option value="">Tous les centres</option>
                      {centres.map(centre => (
                        <option key={centre.id} value={centre.id}>{centre.nom}</option>
                      ))}
                    </select>
                  </div>
                )}
                {(filters.typeDossier === 'TOUS' || filters.typeDossier === 'LOCATION') && (
                  <div className="col-md-2">
                    <label className="form-label">Location</label>
                    <select
                      className="form-select"
                      value={filters.locationId}
                      onChange={(e) => setFilters({ ...filters, locationId: e.target.value, centreId: '', factureId: '' })}
                    >
                      <option value="">Toutes les locations</option>
                      {locations.map(location => (
                        <option key={location.id} value={location.id}>{location.nom}</option>
                      ))}
                    </select>
                  </div>
                )}
                {(filters.typeDossier === 'TOUS' || filters.typeDossier === 'FACTURE') && (
                  <div className="col-md-2">
                    <label className="form-label">Allocation & Remboursement</label>
                    <select
                      className="form-select"
                      value={filters.factureId}
                      onChange={(e) => setFilters({ ...filters, factureId: e.target.value, centreId: '', locationId: '' })}
                    >
                      <option value="">Tous</option>
                      {factures.map(facture => (
                        <option key={facture.id} value={facture.id}>
                          {facture.typeFacture} - {facture.montant} Dhs
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <div className="row mt-3">
                <div className="col-md-12">
                  <div className="input-group">
                    <span className="input-group-text"><BiSearch /></span>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Rechercher par numéro dossier, matricule, nom..."
                      value={filters.recherche}
                      onChange={(e) => setFilters({ ...filters, recherche: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tableau des dossiers */}
      <div className="dossiers-table-section">
        <div className="container-fluid">
          <div className="card">
            <div className="card-header">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div className="btn-group" role="group">
                  <button
                    className={`btn ${activeTab === 'dossiers' ? 'btn-primary' : 'btn-outline-primary'}`}
                    onClick={() => setActiveTab('dossiers')}
                  >
                    <BiFile className="me-2" />
                    Liste des dossiers ({filteredDossiers.length})
                  </button>
                  <button
                    className={`btn ${activeTab === 'prestations' ? 'btn-primary' : 'btn-outline-primary'}`}
                    onClick={() => setActiveTab('prestations')}
                  >
                    <BiInfoCircle className="me-2" />
                    Informations prestation
                  </button>
                  {(canRejectOrSelect || user?.profil === 'ADMIN') && <button
                    className={`btn ${activeTab === 'disponibilites' ? 'btn-primary' : 'btn-outline-primary'}`}
                    onClick={() => setActiveTab('disponibilites')}
                  >
                    <BiCalendarWeek className="me-2" />
                    Disponibilités
                  </button>}
                  {canGenerateOV && (
                    <button
                      className={`btn ${activeTab === 'virements' ? 'btn-primary' : 'btn-outline-primary'}`}
                      onClick={() => setActiveTab('virements')}
                    >
                      <BiMoney className="me-2" />
                      Ordres de virement
                    </button>
                  )}
                </div>

                {activeTab === 'dossiers' && !loadingDossiers && (
                  <>
                    <div className="d-flex align-items-center gap-2">
                      <span className="text-muted">
                        Page {currentPage} / {totalPages}
                      </span>
                    </div>
                    <div>
                      <button className="btn btn-primary" onClick={refreshData}>
                        <BiRefresh /> Actualiser
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="card-body">
              {loading ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Chargement...</span>
                  </div>
                </div>
              ) : (
                <>
                  {activeTab === 'dossiers' && renderDossiersTab()}
                  {activeTab === 'prestations' && renderPrestationsTab()}
                  {activeTab === 'virements' && renderVirementsTab()}
                  {activeTab === 'disponibilites' && renderDisponibilitesTab()}


                  {!loading && filteredDossiers.length > 0 && activeTab === 'dossiers' && (
                    <div className="pagination-container mt-4">
                      <nav>
                        <ul className="pagination justify-content-center">
                          <li className={`page-item ${currentPage === 1 ? 'disabled' : ''}`}>
                            <button
                              className="page-link"
                              onClick={() => setCurrentPage(1)}
                              title="Première page"
                            >
                              <BiChevronsLeft />
                            </button>
                          </li>
                          <li className={`page-item ${currentPage === 1 ? 'disabled' : ''}`}>
                            <button
                              className="page-link"
                              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                            >
                              <BiChevronLeft />
                            </button>
                          </li>
                          {[...Array(Math.min(5, totalPages))].map((_, i) => {
                            let pageNum;
                            if (totalPages <= 5) {
                              pageNum = i + 1;
                            } else if (currentPage <= 3) {
                              pageNum = i + 1;
                            } else if (currentPage >= totalPages - 2) {
                              pageNum = totalPages - 4 + i;
                            } else {
                              pageNum = currentPage - 2 + i;
                            }
                            return (
                              <li key={i} className={`page-item ${currentPage === pageNum ? 'active' : ''}`}>
                                <button
                                  className="page-link"
                                  onClick={() => setCurrentPage(pageNum)}
                                >
                                  {pageNum}
                                </button>
                              </li>
                            );
                          })}
                          <li className={`page-item ${currentPage === totalPages ? 'disabled' : ''}`}>
                            <button
                              className="page-link"
                              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                            >
                              <BiChevronRight />
                            </button>
                          </li>
                          <li className={`page-item ${currentPage === totalPages ? 'disabled' : ''}`}>
                            <button
                              className="page-link"
                              onClick={() => setCurrentPage(totalPages)}
                              title="Dernière page"
                            >
                              <BiChevronsRight />
                            </button>
                          </li>
                        </ul>
                      </nav>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showDetailsModal && selectedDossier && (
        <ModalDossierDetails
          dossierId={selectedDossier.id!}
          prestation={prestation}
          onClose={() => { setShowDetailsModal(false); setSelectedDossier(null); }}
          onAttribuer={() => {
            setShowDetailsModal(false);
            setShowAttributionModal(true);
          }}
        />
      )}

      {showAttributionModal && selectedDossier && canRejectOrSelect && (
        <ModalAttribution
          dossier={selectedDossier}
          centres={centres}
          onClose={() => setShowAttributionModal(false)}
          onConfirm={(centreId, periode) => handleAttribuer(selectedDossier.id!, centreId, periode)}
        />
      )}

      {showRejetModal && selectedDossier && canRejectOrSelect && (
        <ModalRejet
          dossier={selectedDossier}
          onClose={() => {
            setShowRejetModal(false);
            setSelectedDossier(null);
          }}
          onConfirm={(motif, typeRejet, fichier) =>
            handleRejeter(selectedDossier.id!, motif, typeRejet, fichier)
          }
        />
      )}

      {showModalDateVirement && selectedOV && (
        <ModalDateVirement
          ordreVirement={selectedOV}
          onClose={() => {
            setShowModalDateVirement(false);
            setSelectedOV(null);
          }}
          onConfirm={(dateVirement) => handleUpdateDateVirement(selectedOV?._id!, dateVirement)}
        />
      )}

      {showJustifPaiementModal && selectedDossier && (
        <ModalJustifPaiement
          dossier={selectedDossier}
          onClose={() => setShowJustifPaiementModal(false)}
          onConfirm={(fichier) => {
            handleUploadJustifPaiement(selectedDossier, fichier);
            setShowJustifPaiementModal(false);
          }}
        />
      )}
      <AlertModal
        isOpen={showAlert}
        onClose={() => setShowAlert(false)}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        confirmText="Fermer"
      />
      <ChangePasswordModal
        isOpen={showChangePasswordModal}
        onClose={() => setShowChangePasswordModal(false)}
        userId={user?.id || 0}
        onSuccess={() => {
          // Optionnel: actions après succès
          console.log('Mot de passe changé avec succès');
        }}
      />
      <ConfirmationModal />
      <ModalExtourne
        show={!!dossierAExtourner}
        numeroDossier={dossierAExtourner?.numeroDossier}
        onClose={() => setDossierAExtourner(null)}
        onConfirm={async (motif, justificatif) => {
          try {
            await DossierEstivageEteApi.extournerVirement(dossierAExtourner!.id!, motif, justificatif);
            setDossierAExtourner(null);
            showAlertModal('Succès', 'Virement extourné avec succès', 'success');
            fetchDossiers();
          } catch (error) {
            console.error('Erreur lors de l\'extourne du virement:', error);
            showAlertModal('Erreur', 'Erreur lors de l\'extourne du virement', 'error');
          }
        }}
      />
    </div>
  );
};

export default BackofficeEstivage;
