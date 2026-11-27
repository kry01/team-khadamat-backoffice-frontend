// ModalDossierDetails.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  BiUser, BiCalculator, BiListCheck,
  BiCheckCircle, BiXCircle, BiFile, BiTime, BiBed,
  BiCalendar, BiCreditCard,
  BiInfoCircle,
  BiX,
  BiCheck,
  BiError
} from 'react-icons/bi';
import type { DossierEstivageEte } from '../model/DossierEstivageEte';
import type { EstivagePrestation } from '../model/EstivagePrestation';
import AdherentApi from '../api/AdherentApi';
import ReservationApi from '../api/ReservationApi';
import AppartementApi from '../api/AppartementApi';
import PeriodeApi from '../api/PeriodeApi';
import type { ReservationDTO } from '../model/ReservationDTO';
import type { Appartement } from '../model/Appartement';
import type { Periode } from '../model/Periode';
import { Button, Modal } from 'react-bootstrap';
import DossierEstivageEteApi from '../api/DossierEstivageApi';
import ModalRejetRescan from './ModalRejetRescan';
import AlertModal from '../components/AlertModal';
import DeviseApi from '../api/DeviseApi';
import { usePermissions } from '../hooks/usePermissions';

interface ReservationDetails {
  id: number;
  dossierId: number;
  appartementId: number;
  periodeId: number;
  nbPlaces: number;
  serviceNettoyage: boolean;
  montantServiceNettoyage: number;
  montantTotal: number;
  statut: string;
  dateReservation: string;
  appartement?: Appartement;
  periode?: Periode;
}

interface ModalDossierDetailsProps {
  dossierId: number;
  prestation: EstivagePrestation;
  onClose: () => void;
  onAttribuer: () => void;
}

const ModalDossierDetails: React.FC<ModalDossierDetailsProps> = ({
  dossierId,
  prestation,
  onClose
}) => {

  const [adherent, setAdherent] = useState<any>(null);
  const [reservation, setReservation] = useState<ReservationDetails | null>(null);
  const [showFormulaModal, setShowFormulaModal] = useState(false);
  const [loadingJustificatifPaiement, setLoadingJustificatifPaiement] = useState(false);
  const [loadingJustificatifExtourne, setLoadingJustificatifExtourne] = useState(false);
  const [dossier, setDossier] = useState<DossierEstivageEte | null>(null);
  useEffect(() => {
    const fetchAdherent = async () => {
      try {
        const response = await AdherentApi.getAdherentsByNumPpr(dossier?.matricule);
        setAdherent(response.data);
      } catch (error) {
        console.error('Erreur chargement adhérent:', error);
      }
    };
    fetchAdherent();
  }, [dossier?.matricule]);
  const {
    canRejectOrSelect,
    canGenerateOV,
    canExport,
    isAdmin,
    isDPS,
    isDAF,
    isConsultation
  } = usePermissions();

  const [showAlert, setShowAlert] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    type: 'info' as 'info' | 'warning' | 'success' | 'error',
  });
  useEffect(() => {
    chargerDossier();
  },
    [dossierId]);
  const [showModalRejetRescan, setShowModalRejetRescan] = useState(false);
  const showAlertModal = useCallback((title: string, message: string, type: 'info' | 'warning' | 'success' | 'error') => {
    setAlertConfig({ title, message, type });
    setShowAlert(true);
  }, []);
  // Charger la réservation payée
  useEffect(() => {
    const loadReservation = async () => {
      if (!dossierId) return;

      try {
        // Récupérer toutes les réservations du dossier
        const reservationsResponse = await ReservationApi.getReservationsByDossier(dossierId);
        const reservations = reservationsResponse.data || [];

        // Trouver la réservation avec statut PAYEE
        const reservationPayee = reservations.find((r: ReservationDTO) => r.statut === 'PAYEE');

        if (reservationPayee) {
          // Charger les détails de l'appartement
          const appartementResponse = await AppartementApi.getAppartementById(reservationPayee.appartementId);
          // Charger les détails de la période
          const periodeResponse = await PeriodeApi.getPeriodeById(reservationPayee.periodeId);

          setReservation({
            ...reservationPayee,
            appartement: appartementResponse.data,
            periode: periodeResponse.data
          });
        } else {
          setReservation(null);
        }
      } catch (error) {
        console.error('Erreur chargement réservation:', error);
        setReservation(null);
      } finally {
      }
    };

    loadReservation();
  }, [dossierId]);


  const [facturesScan, setFacturesScan] = useState<any[] | null>(null);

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

  const loadFacturesScan = useCallback(async () => {
    if (!dossier || !dossier?.scanFacturesDocument) return;
    const response = DossierEstivageEteApi.getFacturesScan(dossier?.id!);
    const facturesRecues = (await response).data || [];

    const facturesFiltrees = dossier?.dernierStatut === 'RESCAN' || dossier?.dernierStatut === 'VALIDE' || dossier?.dernierStatut === "VISE" || dossier?.dernierStatut === "VIRE"
      ? facturesRecues.filter((f: any) => f.valide === true)
      : facturesRecues;

    setFacturesScan(facturesFiltrees);
  }, [dossier, dossier?.scanFacturesDocument]);

  useEffect(() => {
    if (dossier && dossier?.scanFacturesDocument) {
      loadFacturesScan();
    }
  }, [dossier, dossier?.scanFacturesDocument, loadFacturesScan]);
  const [devises, setDevises] = useState<{ code: string }[]>([]);
  useEffect(() => {
    DeviseApi.getAllDevises().then(res => setDevises(res.data)).catch(() => { });
  }, []);
  const chargerDossier = async () => {
    try {
      const response = await DossierEstivageEteApi.getDossierEstivageEteById(dossierId!);
      setDossier(response.data);
    } catch (error) {
      console.error('Erreur lors du rejet pour rescan:', error);
      showAlertModal('Erreur', 'Une erreur est survenue lors du rejet pour rescan. Veuillez réessayer.', 'error');
    }
  };
  const rejeterPourRescan = async (motif: string) => {
    try {
      await DossierEstivageEteApi.rejeterPourRescan(dossier?.id!, motif);
      showAlertModal('Succès', 'Le dossier a été rejeté pour rescan.', 'success');
      setShowModalRejetRescan(false);
      chargerDossier();
    } catch (error) {
      console.error('Erreur lors du rejet pour rescan:', error);
      showAlertModal('Erreur', 'Une erreur est survenue lors du rejet pour rescan. Veuillez réessayer.', 'error');
    }
  };

  const validerFacturationDossier = async () => {
    openConfirmationModal(
      'Confirmation de validation',
      `Êtes-vous sûr de vouloir valider le dossier ${dossier?.numeroDossier} ? Cette action est irréversible.`,
      async () => {
        try {
          await DossierEstivageEteApi.validerFacturationDossier(dossier?.id!);
          showAlertModal('Succès', 'Le dossier a été validé pour facturation.', 'success');
          chargerDossier();
        } catch (error) {
          console.error('Erreur lors de la validation de la facturation:', error);
          showAlertModal('Erreur', 'Une erreur est survenue lors de la validation de la facturation. Veuillez réessayer.', 'error');
        }
      },
      {
        confirmText: 'Oui, valider le dossier',
        cancelText: 'Non, annuler',
        type: 'warning'
      }

    );
  };

  const voirDocumentScan = async () => {
    try {
      const response = await DossierEstivageEteApi.telechargerScanDocument(dossier?.id!);
      const contentType = response.headers['content-type'] || 'application/octet-stream';
      const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: contentType }));
      window.open(blobUrl, '_blank');
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
    } catch (error) {
      console.error('Erreur téléchargement document', error);
    }
  };


  const estRetraite = (): boolean => {
    if (!adherent) return false;
    return dossier?.actifRetraite?.toLowerCase() === "ret" || dossier?.actifRetraite?.toLowerCase() === "dcd";
  };

  const estDecede = (): boolean => {
    if (!adherent) return false;
    return dossier?.actifRetraite?.toLowerCase() === "dcd";
  };

  const getStatusConfig = (statut: string) => {
    switch (statut) {
      case "ENVOYE":
        return { color: "bg-warning", icon: <BiFile />, text: "Envoyé" };
      case "SELECTIONNE":
        return { color: "bg-success", icon: <BiCheckCircle />, text: "Sélectionné" };
      case "DOCS_ENVOYES":
        return { color: "bg-warning", icon: <BiFile />, text: "Documents envoyés" };
      case "VALIDE":
        return { color: "bg-success", icon: <BiFile />, text: "Validé" };
      case "RESCAN":
        return { color: "#f86e04", icon: <BiFile />, text: "Documents rescannés" };
      case "REJET_POUR_RESCAN":
        return { color: "#dc3545", icon: <BiXCircle />, text: "Rejeté pour rescan" };
      case "REJET_DEFINITIF":
        return { color: "#dc3545", icon: <BiXCircle />, text: "Rejet définitif" };
      case "REJETE":
        return { color: "#dc3545", icon: <BiXCircle />, text: "Rejeté" };
      case "REJETE_AVANT_SELECTION":
        return { color: "#dc3545", icon: <BiXCircle />, text: "Rejeté avant sélection" };
      case "REJETE_APRES_SELECTION":
        return { color: "#dc3545", icon: <BiXCircle />, text: "Rejeté après sélection" };
      case "REJETE_ADHERENT":
        return { color: "#dc3545", icon: <BiXCircle />, text: "Rejeté par l'adhérent" };
      case "REJET_SANS_BENEFICE":
        return { color: "#dc3545", icon: <BiXCircle />, text: "Rejeté sans bénéfice" };
      case "REJET_AVEC_BENEFICE":
        return { color: "#dc3545", icon: <BiXCircle />, text: "Rejeté avec bénéfice" };
      case "PAYE":
        return { color: "bg-success", icon: <BiCheckCircle />, text: "Payé" };
      case "VISE":
        return { color: "bg-success", icon: <BiCheckCircle />, text: "Visé" };
      case "VIRE":
        return { color: "bg-success", icon: <BiCheckCircle />, text: "Viré" };
      case "EXTOURNE":
        return { color: "#f86e04", icon: <BiTime />, text: "Extourné" };
      case "Modification des données":
        return { color: "#f86e04", icon: <BiTime />, text: "Modification des données" };
      default:
        return { color: "bg-light text-dark", icon: <BiTime />, text: statut };
    }
  };

  const formatDate = useCallback((dateString: string) => {
    if (!dateString) return 'Non spécifié';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch {
      return 'Date invalide';
    }
  }, []);

  const formatMontant = (montant: number): string => {
    return montant.toLocaleString('fr-FR') + ' Dhs';
  };

  // Récupérer l'année en cours
  const currentYear = new Date().getFullYear();


  // Fonction pour calculer IA(i) selon l'ancienneté (NOUVELLE FORMULE)
  const getIAValue = (anciennete: any) => {
    if (!anciennete) return 0;
    if (anciennete < 4) {
      return anciennete / 4;
    } else if (anciennete >= 4 && anciennete < 10) {
      return (1.5 * anciennete) - 5;
    } else {
      return anciennete;
    }
  };

  // Fonction pour calculer IB(i) pour les actifs
  const getIBValue = (derniereAnneeBenefice: any) => {
    if (!derniereAnneeBenefice) return 250;
    if (derniereAnneeBenefice < currentYear - 7) return 200;
    if (derniereAnneeBenefice < currentYear - 6) return 150;
    if (derniereAnneeBenefice < currentYear - 5) return 125;
    if (derniereAnneeBenefice < currentYear - 4) return 100;
    if (derniereAnneeBenefice < currentYear - 3) return 75;
    return 0;
  };

  // Fonction pour calculer IB(i) pour les retraités/décédés
  const getIBValueForRetraite = (derniereAnneeBenefice: any) => {
    if (!derniereAnneeBenefice) return 250;
    if (derniereAnneeBenefice < currentYear - 7) return 200;
    if (derniereAnneeBenefice < currentYear - 6) return 150;
    if (derniereAnneeBenefice < currentYear - 5) return 125;
    if (derniereAnneeBenefice < currentYear - 4) return 100;
    if (derniereAnneeBenefice < currentYear - 3) return 75;
    if (derniereAnneeBenefice < currentYear - 2) return 50;
    if (derniereAnneeBenefice < currentYear - 1) return 25;
    if (derniereAnneeBenefice < currentYear) return 0;
    return 0;
  };
  const [loadingJustificatif, setLoadingJustificatif] = useState(false);

  const handleVoirJustificatif = async () => {
    if (!dossierId) return;
    try {
      setLoadingJustificatif(true);
      const response = await DossierEstivageEteApi.getJustificatifRejet(dossierId);

      // Créer un URL temporaire pour ouvrir le fichier dans un nouvel onglet
      const blob = new Blob([response.data], { type: response.headers['content-type'] });
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');

      // Libérer la mémoire après ouverture
      setTimeout(() => window.URL.revokeObjectURL(url), 3000);
    } catch (error) {
      console.error('Erreur chargement justificatif:', error);
    } finally {
      setLoadingJustificatif(false);
    }
  };
  const [editModeFactures, setEditModeFactures] = useState(false);
  const [facturesEdit, setFacturesEdit] = useState<any[]>([]);
  const [savingFactures, setSavingFactures] = useState(false);

  useEffect(() => {
    if (facturesScan) {
      setFacturesEdit(facturesScan.map(f => ({ ...f })));
    }
  }, [facturesScan]);

  const peutModifierFactures = () =>
    ['DOCS_ENVOYES', 'RESCAN'].includes(dossier?.dernierStatut || '');

  const handleChangeFacture = (index: number, field: string, value: any) => {
    setFacturesEdit(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const annulerEditionFactures = () => {
    setFacturesEdit(facturesScan ? facturesScan.map(f => ({ ...f })) : []);
    setEditModeFactures(false);
  };

  const validerDatesFactures = (): string | null => {
    // 1. Vérifier chaque ligne individuellement
    for (let i = 0; i < facturesEdit.length; i++) {
      const facture = facturesEdit[i];

      if (!facture.dateEntree || !facture.dateDepart) {
        return `La ligne ${i + 1} doit avoir une date d'entrée et une date de départ.`;
      }

      const dateEntree = new Date(facture.dateEntree);
      const dateDepart = new Date(facture.dateDepart);

      // Date invalide
      if (isNaN(dateEntree.getTime()) || isNaN(dateDepart.getTime())) {
        return `Les dates de la ligne ${i + 1} sont invalides.`;
      }

      // Départ avant ou égal à l'entrée
      if (dateDepart <= dateEntree) {
        return `La date de départ de la ligne ${i + 1} doit être strictement après la date d'entrée.`;
      }
    }

    // 2. Vérifier les chevauchements entre les lignes
    for (let i = 0; i < facturesEdit.length; i++) {
      const factureA = facturesEdit[i];

      const entreeA = new Date(factureA.dateEntree);
      const departA = new Date(factureA.dateDepart);

      for (let j = i + 1; j < facturesEdit.length; j++) {
        const factureB = facturesEdit[j];

        const entreeB = new Date(factureB.dateEntree);
        const departB = new Date(factureB.dateDepart);

        // Chevauchement :
        // A commence avant B ne se termine
        // ET B commence avant A ne se termine
        if (entreeA < departB && entreeB < departA) {
          return `Les périodes des lignes ${i + 1} et ${j + 1} se chevauchent.`;
        }
      }
    }

    return null;
  };


  const enregistrerFactures = async () => {
    if (!dossier?.id) return;
    // Vérification des dates avant l'enregistrement
    const erreurDates = validerDatesFactures();
    if (erreurDates) { showAlertModal('Dates invalides', erreurDates, 'error'); return; }
    try {
      setSavingFactures(true);
      const payload = facturesEdit.map(f => ({
        id: f.id, dateEntree: f.dateEntree, dateDepart: f.dateDepart,
        montantParNuitee: f.montantParNuitee, devise: f.devise
      }));
      const response = await DossierEstivageEteApi.modifierFacturesScan(dossier.id, payload);
      setFacturesScan(response.data); setEditModeFactures(false);
      showAlertModal('Succès', 'Les données de facturation ont été mises à jour et recalculées.', 'success'); chargerDossier();
    } catch (error: any) {
      console.error('Erreur lors de la modification des factures:', error);
      showAlertModal('Erreur', error?.response?.data?.message || 'Une erreur est survenue lors de la modification.', 'error');
    } finally { setSavingFactures(false); }
  };

  const handleVoirJustificatifPaiement = async () => {
    if (!dossierId) return;
    try {
      setLoadingJustificatifPaiement(true);
      const response = await DossierEstivageEteApi.getJustifPaiement(dossierId);

      // Créer un URL temporaire pour ouvrir le fichier dans un nouvel onglet
      const blob = new Blob([response.data], { type: response.headers['content-type'] });
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');

      // Libérer la mémoire après ouverture
      setTimeout(() => window.URL.revokeObjectURL(url), 3000);
    } catch (error) {
      console.error('Erreur chargement justificatif:', error);
    } finally {
      setLoadingJustificatifPaiement(false);
    }
  };

  const handleVoirJustificatifExtourne = async () => {
    if (!dossierId) return;
    if (!dossierId) return;
    try {
      setLoadingJustificatifExtourne(true);
      const response = await DossierEstivageEteApi.getJustifExtourne(dossierId);

      // Créer un URL temporaire pour ouvrir le fichier dans un nouvel onglet
      const blob = new Blob([response.data], { type: response.headers['content-type'] });
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');

      // Libérer la mémoire après ouverture
      setTimeout(() => window.URL.revokeObjectURL(url), 3000);
    } catch (error) {
      console.error('Erreur chargement justificatif:', error);
    } finally {
      setLoadingJustificatifExtourne(false);
    }
  };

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


  return (
    <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
      <div className="modal-dialog modal-xl modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header text-white" style={{ backgroundColor: '#009bb4' }}>
            <h5 className="modal-title">
              <BiUser className="me-2" />
              Dossier {dossier?.numeroDossier}
            </h5>
            <button type="button" className="btn-close btn-close-white" onClick={onClose}></button>
          </div>
          <div className="modal-body">
            {/* En-tête du dossier */}
            <div className="row mb-4">
              <div className="col-md-12">
                <div className="d-flex justify-content-between align-items-center">
                  {/* <div>
                    <span className="badge bg-primary me-2">Score: {dossier?.score?.toFixed(2)}</span>
                    <span className="badge bg-info me-2">Âge: {dossier?.age?.toFixed(1)} ans</span>
                    {estRetraite() && (
                      <span className="badge bg-warning">Retraité</span>
                    )}
                  </div> */}
                  <div>
                    <span className="text-muted">
                      <BiCalendar className="me-1" />
                      Créé le {new Date(dossier?.dateCreation || '').toLocaleDateString('fr-FR')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Informations adhérent */}
            <div className="row mb-4">
              <div className="col-md-12">
                <div className="card">
                  <div className="card-header bg-light d-flex justify-content-between align-items-center">
                    <h6 className="mb-0">
                      <BiUser className="me-2" />
                      Informations adhérent
                    </h6>
                  </div>
                  <div className="card-body">
                    <div className="row">
                      <div className="col-md-3">
                        <label className="text-muted small">Matricule</label>
                        <p className="fw-bold">{dossier?.matricule}</p>
                      </div>
                      <div className="col-md-3">
                        <label className="text-muted small">Nom complet</label>
                        <p className="fw-bold">{adherent?.nom_prenom_adherent || 'Non disponible'}</p>
                      </div>
                      <div className="col-md-3">
                        <label className="text-muted small">Direction</label>
                        <p>{adherent?.direction || 'Non disponible'}</p>
                      </div>
                      {!estRetraite() && (
                        <div className="col-md-3">
                          <label className="text-muted small">Ancienneté</label>
                          <p>{dossier?.anciennete?.toFixed(2)} ans</p>
                        </div>
                      )}
                      {!estRetraite() && (
                        <>
                          <div className="col-md-3">
                            <label className="text-muted small">Nombre d'enfants à charge</label>
                            <p>{dossier?.nbEnfants || 0}</p>
                          </div>
                          <div className="col-md-3">
                            <label className="text-muted small">Nombre de bénéfices</label>
                            <p>{dossier?.nbBenefice || 0}</p>
                          </div>
                          <div className="col-md-3">
                            <label className="text-muted small">Dernière année de bénéfice</label>
                            <p>{dossier?.anneeDernierBenefice || 'Jamais'}</p>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Détail du calcul du score */}
            <div className="row mb-4">
              <div className="col-md-12">
                <div className="card">
                  <div className="card-header bg-light d-flex justify-content-between align-items-center">
                    <h6 className="mb-0">
                      <BiCalculator className="me-2" />
                      Eléments du calcul du score
                    </h6>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => setShowFormulaModal(true)}
                    >
                      <BiInfoCircle className="me-1" />
                      Voir la formule détaillée
                    </button>
                  </div>
                  {!estRetraite() && (
                    <div className="card-body">
                      <div className="row">
                        <div className="col-md-6">
                          <table className="table table-sm table-borderless">
                            <tbody>
                              <tr>
                                <th>Ancienneté:</th>
                                <td className="fw-bold">{dossier?.anciennete?.toFixed(2)} ans</td>
                              </tr>
                              {/* <tr>
                                <th>IA (indicateur d'ancienneté ):</th>
                                <td className="fw-bold text-primary">
                                  {getIAValue(dossier?.anciennete)?.toFixed(2)}
                                </td>
                              </tr> */}
                              <tr>
                                <th>Dernière année de bénéfice:</th>
                                <td className="fw-bold">
                                  {dossier?.anneeDernierBenefice || 'Jamais bénéficié'}
                                </td>
                              </tr>
                              <tr>
                                <th>Nombre de bénéfices:</th>
                                <td className="fw-bold">{dossier?.nbBenefice || 0}</td>
                              </tr>
                              {/* <tr>
                                <th>IB (indicateur bénéfice):</th>
                                <td className="fw-bold text-primary">
                                  {getIBValue(dossier?.anneeDernierBenefice)}
                                </td>
                              </tr> */}
                            </tbody>
                          </table>
                        </div>
                        <div className="col-md-6">
                          <table className="table table-sm table-borderless">
                            <tbody>

                              <tr>
                                <th>Nombre d'enfants:</th>
                                <td className="fw-bold">{dossier?.nbEnfants || 0}</td>
                              </tr>
                              <tr>
                                <th>Formule:</th>
                                <td className="text-primary">
                                  S = ((3×IA)/(1+3×D) + IB) × (1+0.05×C)
                                </td>
                              </tr>
                              <tr>
                                <th>Score final:</th>
                                <td className="fw-bold text-primary fs-5">{dossier?.score?.toFixed(2)} points</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}
                  {(estRetraite()) && (
                    <div className="card-body">
                      <div className="row">
                        <div className="col-md-6">
                          <table className="table table-sm table-borderless">
                            <tbody>
                              <tr>
                                <th>Âge:</th>
                                <td className="fw-bold">
                                  {dossier?.actifRetraite === "Dcd" ? '70 ans (Ayant droit)' : `${dossier?.age?.toFixed(2)} ans`}
                                </td>
                              </tr>
                              <tr>
                                <th>Dernière année de bénéfice (B):</th>
                                <td className="fw-bold">
                                  {dossier?.anneeDernierBenefice || 'Jamais bénéficié'}
                                </td>
                              </tr>
                              <tr>
                                <th>Nombre de bénéfices (D):</th>
                                <td className="fw-bold">{dossier?.nbBenefice || 0}</td>
                              </tr>
                              {/* <tr>
                                <th>IB(i) (indicateur bénéfice):</th>
                                <td className="fw-bold text-primary">
                                  {getIBValueForRetraite(dossier?.anneeDernierBenefice)}
                                </td>
                              </tr> */}
                            </tbody>
                          </table>
                        </div>
                        <div className="col-md-6">
                          <table className="table table-sm table-borderless">
                            <tbody>

                              <tr>
                                <th>Formule:</th>
                                <td className="text-primary">S = (3 × Age) / (1 + 3 × D) + IB</td>
                              </tr>
                              <tr>
                                <th>Score final:</th>
                                <td className="fw-bold text-primary fs-5">{dossier?.score?.toFixed(2)} points</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            {/* Section Justificatif de rejet */}
            {(dossier?.dernierStatut === 'REJET_AVEC_BENEFICE' || dossier?.dernierStatut === 'REJET_SANS_BENEFICE') && (
              <div className="row mb-4">
                <div className="col-md-12">
                  <div className="card border-danger">
                    <div className="card-header bg-danger bg-opacity-10 d-flex justify-content-between align-items-center">
                      <h6 className="mb-0 text-danger">
                        <BiXCircle className="me-2" />
                        Rejet avec justificatif
                      </h6>
                      {/* <span className="badge bg-danger">REJET_AVEC_JUSTIF</span> */}
                    </div>
                    <div className="card-body">
                      <div className="d-flex align-items-center justify-content-between">
                        <div>
                          <p className="mb-1">
                            <strong>Motif :</strong>{' '}
                            {dossier?.motif || 'Non renseigné'}
                          </p>

                        </div>
                        <button
                          className="btn btn-outline-danger"
                          onClick={handleVoirJustificatif}
                          disabled={loadingJustificatif}
                        >
                          {loadingJustificatif ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-2" />
                              Chargement...
                            </>
                          ) : (
                            <>
                              <BiFile className="me-2" />
                              Consulter le justificatif
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {(dossier?.justifPaiement) && (
              <div className="row mb-4">
                <div className="col-md-12">
                  <div className="card border-success">
                    <div className="card-header bg-success bg-opacity-10 d-flex justify-content-between align-items-center">
                      <h6 className="mb-0 text-success">
                        <BiCreditCard className="me-2" />
                        Fiche incident / Reçu de paiement
                      </h6>
                    </div>
                    <div className="card-body">
                      <div className="d-flex align-items-center justify-content-between">

                        <button
                          className="btn btn-outline-success"
                          onClick={handleVoirJustificatifPaiement}
                          disabled={loadingJustificatifPaiement}
                        >
                          {loadingJustificatifPaiement ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-2" />
                              Chargement...
                            </>
                          ) : (
                            <>
                              <BiFile className="me-2" />
                              Consulter la fiche incident / le reçu de paiement
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {(dossier?.extourneJustif) && (
              <div className="row mb-4">
                <div className="col-md-12">
                  <div className="card border-danger">
                    <div className="card-header bg-danger bg-opacity-10 d-flex justify-content-between align-items-center">
                      <h6 className="mb-0 text-danger">
                        <BiCreditCard className="me-2" />
                        Justificatif d'extourne
                      </h6>
                    </div>
                    <div className="card-body">
                      <div className="d-flex align-items-center justify-content-between">

                        <button
                          className="btn btn-outline-danger"
                          onClick={handleVoirJustificatifExtourne}
                          disabled={loadingJustificatifExtourne}
                        >
                          {loadingJustificatifExtourne ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-2" />
                              Chargement...
                            </>
                          ) : (
                            <>
                              <BiFile className="me-2" />
                              Consulter le justificatif d'extourne
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Modal pour la formule de calcul détaillée */}
            <Modal
              show={showFormulaModal}
              onHide={() => setShowFormulaModal(false)}
              size="lg"
              centered
              scrollable
            >
              <Modal.Header closeButton className="bg-light">
                <Modal.Title>
                  {/* <BiCalculator className="me-2" /> */}
                  Formule détaillée de calcul du score
                </Modal.Title>
              </Modal.Header>
              <Modal.Body>
                {!estRetraite() && !estDecede() ? (
                  // Première formule: pour les actifs (non retraité et non décédé)
                  <div>
                    <h5 className="text-primary mb-3"> Formule pour les adhérents actifs</h5>

                    <div className="alert alert-info">
                      <strong className="fs-5">S(i) = ([(3 × IA(i)) / (1 + 3 × D(i))] + IB(i)) × (1 + 5% × C(i))</strong>
                    </div>

                    <h6 className="mt-4 mb-3"> Légende des variables:</h6>
                    <table className="table table-sm table-bordered">
                      <thead className="table-light">
                        <tr>
                          <th>Variable</th>
                          <th>Signification</th>
                          <th>Valeur pour cet adhérent</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="fw-bold">A(i)</td>
                          <td>Ancienneté </td>
                          <td>{dossier?.anciennete?.toFixed(2)} ans</td>
                        </tr>
                        <tr>
                          <td className="fw-bold">IA(i)</td>
                          <td>Indicateur d'ancienneté pondéré</td>
                          <td className="text-primary">{getIAValue(dossier?.anciennete)?.toFixed(2)}</td>
                        </tr>
                        <tr>
                          <td className="fw-bold">B(i)</td>
                          <td>Dernière année de bénéfice</td>
                          <td>{dossier?.anneeDernierBenefice || 'Jamais bénéficié'}</td>
                        </tr>
                        <tr>
                          <td className="fw-bold">IB(i)</td>
                          <td>Indicateur de bénéfice</td>
                          <td className="text-primary">{getIBValue(dossier?.anneeDernierBenefice)}</td>
                        </tr>
                        <tr>
                          <td className="fw-bold">D(i)</td>
                          <td>Nombre de bénéfices déjà obtenus</td>
                          <td>{dossier?.nbBenefice || 0}</td>
                        </tr>
                        <tr>
                          <td className="fw-bold">C(i)</td>
                          <td>Nombre d'enfants à charge</td>
                          <td>{dossier?.nbEnfants || 0}</td>
                        </tr>
                      </tbody>
                    </table>

                    <h6 className="mt-4 mb-3"> Calcul de IA(i) (indicateur d'ancienneté):</h6>
                    <div className="bg-light p-3 rounded mb-3">
                      <p className="mb-2"><strong>Règles de calcul:</strong></p>
                      <ul className="mb-0">
                        <li>Si A(i) &lt; 4 ans: <strong>IA(i) = A(i) / 4</strong></li>
                        <li>Si 4 ≤ A(i) &lt; 10 ans: <strong>IA(i) = (1,5 × A(i)) - 5</strong></li>
                        <li>Si A(i) ≥ 10 ans: <strong>IA(i) = A(i)</strong></li>
                      </ul>
                      <hr />
                      <p className="mb-0 mt-2">
                        <strong>Application numérique:</strong><br />
                        A(i) = {dossier?.anciennete?.toFixed(2)} ans →
                        {dossier?.anciennete && dossier?.anciennete < 4 && ` IA(i) = ${dossier?.anciennete?.toFixed(2)} / 4 = ${getIAValue(dossier?.anciennete)?.toFixed(2)}`}
                        {dossier?.anciennete && dossier?.anciennete >= 4 && dossier?.anciennete < 10 && ` IA(i) = (1,5 × ${dossier?.anciennete?.toFixed(2)}) - 5 = ${(1.5 * dossier?.anciennete) - 5} = ${getIAValue(dossier?.anciennete)?.toFixed(2)}`}
                        {dossier?.anciennete && dossier?.anciennete >= 10 && ` IA(i) = ${dossier?.anciennete?.toFixed(2)}`}
                      </p>
                    </div>

                    <h6 className="mt-4 mb-3"> Calcul de IB(i) (indicateur de bénéfice):</h6>
                    <div className="bg-light p-3 rounded mb-3">
                      <p className="mb-2"><strong>Règles de calcul:</strong></p>
                      <table className="table table-sm table-bordered">
                        <thead className="table-light">
                          <tr>
                            <th>Situation</th>
                            <th>Condition</th>
                            <th>IB(i)</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr><td>Jamais bénéficié</td><td>B(i) = 0 ou non servie</td><td className="fw-bold">250</td></tr>
                          <tr><td>Très ancien bénéfice</td><td>B(i) &lt; {currentYear - 7}</td><td className="fw-bold">200</td></tr>
                          <tr><td>Ancien bénéfice</td><td>B(i) &lt; {currentYear - 6}</td><td className="fw-bold">150</td></tr>
                          <tr><td>Bénéfice ancien</td><td>B(i) &lt; {currentYear - 5}</td><td className="fw-bold">125</td></tr>
                          <tr><td>Bénéfice récent</td><td>B(i) &lt; {currentYear - 4}</td><td className="fw-bold">100</td></tr>
                          <tr><td>Bénéfice très récent</td><td>B(i) &lt; {currentYear - 3}</td><td className="fw-bold">75</td></tr>
                          <tr><td>Bénéfice récent</td><td>B(i) ≥ {currentYear - 3}</td><td className="fw-bold">0</td></tr>
                        </tbody>
                      </table>
                      <hr />
                      <p className="mb-0 mt-2">
                        <strong>Application numérique:</strong><br />
                        B(i) = {dossier?.anneeDernierBenefice || 'Jamais bénéficié'} →
                        {!dossier?.anneeDernierBenefice && ` IB(i) = 250`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear - 7 && ` IB(i) = 200`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear - 6 && dossier?.anneeDernierBenefice >= currentYear - 7 && ` IB(i) = 150`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear - 5 && dossier?.anneeDernierBenefice >= currentYear - 6 && ` IB(i) = 125`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear - 4 && dossier?.anneeDernierBenefice >= currentYear - 5 && ` IB(i) = 100`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear - 3 && dossier?.anneeDernierBenefice >= currentYear - 4 && ` IB(i) = 75`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice >= currentYear - 3 && ` IB(i) = 0`}
                      </p>
                    </div>

                    <h6 className="mt-4 mb-3"> Calcul détaillé du score:</h6>
                    <div className="bg-light p-3 rounded">
                      <p><strong>Étape 1: Calcul du ratio d'ancienneté</strong></p>
                      <p className="font-monospace ms-3">
                        (3 × IA) / (1 + 3 × D) = (3 × {getIAValue(dossier?.anciennete)?.toFixed(2)}) / (1 + 3 × {dossier?.nbBenefice || 0})<br />
                        = {3 * getIAValue(dossier?.anciennete)} / {1 + 3 * (dossier?.nbBenefice || 0)}<br />
                        = {((3 * getIAValue(dossier?.anciennete)) / (1 + 3 * (dossier?.nbBenefice || 0))).toFixed(2)}
                      </p>

                      <p><strong>Étape 2: Ajout de l'indicateur de bénéfice</strong></p>
                      <p className="font-monospace ms-3">
                        Ratio + IB = {((3 * getIAValue(dossier?.anciennete)) / (1 + 3 * (dossier?.nbBenefice || 0))).toFixed(2)} + {getIBValue(dossier?.anneeDernierBenefice)}<br />
                        = {(((3 * getIAValue(dossier?.anciennete)) / (1 + 3 * (dossier?.nbBenefice || 0))) + getIBValue(dossier?.anneeDernierBenefice)).toFixed(2)}
                      </p>

                      <p><strong>Étape 3: Application du bonus familial (5% par enfant)</strong></p>
                      <p className="font-monospace ms-3">
                        Résultat × (1 + 5% × C) = {(((3 * getIAValue(dossier?.anciennete)) / (1 + 3 * (dossier?.nbBenefice || 0))) + getIBValue(dossier?.anneeDernierBenefice)).toFixed(2)} × (1 + 0.05 × {dossier?.nbEnfants || 0})<br />
                        = {(((3 * getIAValue(dossier?.anciennete)) / (1 + 3 * (dossier?.nbBenefice || 0))) + getIBValue(dossier?.anneeDernierBenefice)).toFixed(2)} × {(1 + 0.05 * (dossier?.nbEnfants || 0)).toFixed(2)}<br />
                        = <strong className="text-primary fs-6">{dossier?.score?.toFixed(2)} points</strong>
                      </p>
                    </div>
                  </div>
                ) : (
                  // Deuxième formule: pour les retraités ou décédés
                  <div>
                    <h5 className="text-primary mb-3">
                      Formule pour les {estRetraite() ? 'retraités' : 'ayants droit'}
                    </h5>

                    <div className="alert alert-info">
                      <strong className="fs-5">S(i) = (3 × Age(i)) / (1 + 3 × D(i)) + IB(i)</strong>
                    </div>

                    <h6 className="mt-4 mb-3"> Légende des variables:</h6>
                    <table className="table table-sm table-bordered">
                      <thead className="table-light">
                        <tr>
                          <th>Variable</th>
                          <th>Signification</th>
                          <th>Valeur pour cet adhérent</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="fw-bold">Age(i)</td>
                          <td>Âge de l'adhérent</td>
                          <td>{(estDecede() && dossier?.actifRetraite === "Dcd") ? '70 ans (Ayant droit)' : `${dossier?.age?.toFixed(2) ?? 'N/A'} ans`}</td>
                        </tr>
                        <tr>
                          <td className="fw-bold">B(i)</td>
                          <td>Dernière année de bénéfice</td>
                          <td>{dossier?.anneeDernierBenefice || 'Jamais bénéficié'}</td>
                        </tr>
                        <tr>
                          <td className="fw-bold">IB(i)</td>
                          <td>Indicateur de bénéfice</td>
                          <td className="text-primary">{getIBValueForRetraite(dossier?.anneeDernierBenefice)}</td>
                        </tr>
                        <tr>
                          <td className="fw-bold">D(i)</td>
                          <td>Nombre de bénéfices déjà obtenus</td>
                          <td>{dossier?.nbBenefice || 0}</td>
                        </tr>
                      </tbody>
                    </table>

                    <h6 className="mt-4 mb-3"> Calcul de IB(i) (indicateur de bénéfice):</h6>
                    <div className="bg-light p-3 rounded mb-3">
                      <p className="mb-2"><strong>Règles de calcul:</strong></p>
                      <table className="table table-sm table-bordered">
                        <thead className="table-light">
                          <tr>
                            <th>Situation</th>
                            <th>Condition</th>
                            <th>IB(i)</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr><td>Jamais bénéficié</td><td>-</td><td className="fw-bold">250</td></tr>
                          <tr><td>Dernier bénéfice &lt; {currentYear - 7}</td><td>B(i) &lt; {currentYear - 7}</td><td className="fw-bold">200</td></tr>
                          <tr><td>Dernier bénéfice &lt; {currentYear - 6}</td><td>B(i) &lt; {currentYear - 6}</td><td className="fw-bold">150</td></tr>
                          <tr><td>Dernier bénéfice &lt; {currentYear - 5}</td><td>B(i) &lt; {currentYear - 5}</td><td className="fw-bold">125</td></tr>
                          <tr><td>Dernier bénéfice &lt; {currentYear - 4}</td><td>B(i) &lt; {currentYear - 4}</td><td className="fw-bold">100</td></tr>
                          <tr><td>Dernier bénéfice &lt; {currentYear - 3}</td><td>B(i) &lt; {currentYear - 3}</td><td className="fw-bold">75</td></tr>
                          <tr><td>Dernier bénéfice &lt; {currentYear - 2}</td><td>B(i) &lt; {currentYear - 2}</td><td className="fw-bold">50</td></tr>
                          <tr><td>Dernier bénéfice &lt; {currentYear - 1}</td><td>B(i) &lt; {currentYear - 1}</td><td className="fw-bold">25</td></tr>
                          <tr><td>Dernier bénéfice &lt; {currentYear}</td><td>B(i) &lt; {currentYear}</td><td className="fw-bold">0</td></tr>
                        </tbody>
                      </table>
                      <hr />
                      <p className="mb-0 mt-2">
                        <strong>Application numérique:</strong><br />
                        B(i) = {dossier?.anneeDernierBenefice || 'Jamais bénéficié'} →
                        {!dossier?.anneeDernierBenefice && ` IB(i) = 250`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear - 7 && ` IB(i) = 200`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear - 6 && dossier?.anneeDernierBenefice >= currentYear - 7 && ` IB(i) = 150`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear - 5 && dossier?.anneeDernierBenefice >= currentYear - 6 && ` IB(i) = 125`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear - 4 && dossier?.anneeDernierBenefice >= currentYear - 5 && ` IB(i) = 100`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear - 3 && dossier?.anneeDernierBenefice >= currentYear - 4 && ` IB(i) = 75`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear - 2 && dossier?.anneeDernierBenefice >= currentYear - 3 && ` IB(i) = 50`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear - 1 && dossier?.anneeDernierBenefice >= currentYear - 2 && ` IB(i) = 25`}
                        {dossier?.anneeDernierBenefice && dossier?.anneeDernierBenefice < currentYear && dossier?.anneeDernierBenefice >= currentYear - 1 && ` IB(i) = 0`}
                      </p>
                    </div>

                    <h6 className="mt-4 mb-3"> Calcul détaillé du score:</h6>
                    <div className="bg-light p-3 rounded">
                      <p><strong>Étape 1: Calcul du ratio d'âge</strong></p>
                      <p className="font-monospace ms-3">
                        (3 × Age) / (1 + 3 × D) = (3 × {(estDecede() && dossier?.actifRetraite === "Dcd") ? 70 : (dossier?.age ?? 0).toFixed(2)}) / (1 + 3 × {dossier?.nbBenefice || 0})<br />
                        = {3 * ((estDecede() && dossier?.actifRetraite === "Dcd") ? 70 : (dossier?.age ?? 0))} / {1 + 3 * (dossier?.nbBenefice || 0)}<br />
                        = {((3 * ((estDecede() && dossier?.actifRetraite === "Dcd") ? 70 : (dossier?.age ?? 0))) / (1 + 3 * (dossier?.nbBenefice || 0))).toFixed(2)}
                      </p>

                      <p><strong>Étape 2: Ajout de l'indicateur de bénéfice</strong></p>
                      <p className="font-monospace ms-3">
                        Ratio + IB = {((3 * ((estDecede() && dossier?.actifRetraite === "Dcd") ? 70 : (dossier?.age ?? 0))) / (1 + 3 * (dossier?.nbBenefice || 0))).toFixed(2)} + {getIBValueForRetraite(dossier?.anneeDernierBenefice)}<br />
                        = {(((3 * ((estDecede() && dossier?.actifRetraite === "Dcd") ? 70 : (dossier?.age ?? 0))) / (1 + 3 * (dossier?.nbBenefice || 0))) + getIBValueForRetraite(dossier?.anneeDernierBenefice)).toFixed(2)}<br />
                        = <strong className="text-primary fs-6">{dossier?.score?.toFixed(2)} points</strong>
                      </p>
                    </div>

                    {(estDecede() || (estRetraite() && dossier?.actifRetraite === "Dcd")) && (
                      <div className="alert alert-warning mt-3 mb-0">
                        <strong>ℹ Information complémentaire:</strong><br />
                        Pour les ayants droit, l'âge est fixé à 70 ans (paramétrable).
                      </div>
                    )}
                  </div>
                )}
              </Modal.Body>
              <Modal.Footer>
                <Button variant="secondary" onClick={() => setShowFormulaModal(false)}>
                  Fermer
                </Button>
              </Modal.Footer>
            </Modal>

            {/* Choix de l'adhérent */}
            <div className="row mb-4">
              <div className="col-md-12">
                <div className="card">
                  <div className="card-header bg-light d-flex justify-content-between align-items-center">
                    <h6 className="mb-0">
                      <BiListCheck className="me-2" />
                      Choix de l'adhérent
                    </h6>
                    <span className="badge" style={{ backgroundColor: '#009bb4', color: 'white' }}>
                      {dossier?.choix?.length || 0} / {prestation.maxChoix} choix
                    </span>
                  </div>
                  <div className="card-body">
                    {dossier?.choix && dossier?.choix.length > 0 ? (
                      <div className="table-responsive">
                        <table className="table table-bordered">
                          <thead className="table-light">
                            <tr>
                              <th style={{ width: '80px' }}>Priorité</th>
                              <th>Type</th>
                              <th>Nom / Description</th>
                              {(dossier?.dernierStatut === 'SELECTIONNE' || dossier?.dernierStatut === 'PAYE' || dossier?.dernierStatut === 'VIRE' || dossier?.dernierStatut === 'VISE') && dossier?.choix?.some(c => c.statut === 'ATTRIBUE') && (
                                <th>Attribution</th>
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {dossier?.choix &&
                              dossier?.choix
                                .sort((a, b) => (a.numeroPriorite ?? 0) - (b.numeroPriorite ?? 0))
                                .map((choix, index) => {
                                  const isAffecte = (choix.statut === "ATTRIBUE");

                                  return (
                                    <tr key={index} className={isAffecte ? 'table-success' : ''}>
                                      <td className="text-center">
                                        <span className="badge size-3" style={{ background: "#009bb4" }}>
                                          {choix.numeroPriorite}
                                        </span>
                                      </td>
                                      <td>
                                        {choix.centre ? (
                                          choix.centre.typeLogement === 'Centre estivage' ? 'Centre estivage' : 'Location'
                                        ) : (
                                          'Remboursement'
                                        )}
                                      </td>
                                      <td>
                                        <strong>
                                          {choix.centre?.nom || `${choix.facture?.typeFacture}`}
                                        </strong>
                                        {choix.centre && (
                                          <>
                                            <br />
                                            <small className="text-muted">
                                              {choix.centre.ville}, {choix.centre.region}
                                            </small>
                                          </>
                                        )}
                                        {choix.facture && (
                                          <>
                                            <br />
                                            <small className="text-muted">
                                              Montant: {choix.facture.montant} Dhs
                                            </small>
                                          </>
                                        )}
                                      </td>
                                      {(dossier?.dernierStatut === 'SELECTIONNE' || dossier?.dernierStatut === 'PAYE' || dossier?.dernierStatut === 'VIRE' || dossier?.dernierStatut === 'VISE') && dossier?.choix?.some(c => c.statut === 'ATTRIBUE') && (
                                        <td>
                                          {choix.statut === 'ATTRIBUE' ? (
                                            <span className="badge bg-success">
                                              <BiCheckCircle className="me-1" />
                                              Attribué
                                            </span>
                                          ) : (
                                            '-'
                                          )}
                                        </td>
                                      )}
                                    </tr>
                                  );
                                })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-muted text-center py-3">Aucun choix enregistré</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
            {/* Section Réservation Payée - NOUVEAU */}
            {reservation && (
              <div className="row mb-4">
                <div className="col-md-12">
                  <div className="card">
                    <div className="card-header bg-light d-flex justify-content-between align-items-center">
                      <h6 className="mb-0">
                        <BiCreditCard className="me-2" />
                        Réservation et Paiement
                      </h6>
                    </div>
                    <div className="card-body">
                      <div className="row g-4">
                        {/* Colonne gauche - Appartement */}
                        <div className="col-md-6">
                          <h6 className="fw-bold mb-3 text-success">
                            <BiBed className="me-2" />
                            Appartement
                          </h6>
                          <div className="reservation-detail d-flex justify-content-between py-2 border-bottom">
                            <span className="text-muted">Numéro</span>
                            <span className="fw-bold">
                              {reservation.appartement?.numeroAppartement || 'Non spécifié'}
                            </span>
                          </div>
                          <div className="reservation-detail d-flex justify-content-between py-2 border-bottom">
                            <span className="text-muted">Capacité</span>
                            <span className="fw-bold">
                              {reservation.nbPlaces} personne{reservation.nbPlaces > 1 ? 's' : ''}
                            </span>
                          </div>
                          <div className="reservation-detail d-flex justify-content-between py-2 border-bottom">
                            <span className="text-muted">Prix par nuit</span>
                            <span className="fw-bold text-success">
                              {formatMontant(reservation.appartement?.prixHauteSaison || 0)}
                            </span>
                          </div>
                          {/* {reservation.appartement?.description && (
                            <div className="reservation-detail d-flex justify-content-between py-2 border-bottom">
                              <span className="text-muted">Description</span>
                              <span className="fw-bold">
                                <div dangerouslySetInnerHTML={{ __html: reservation.appartement?.description }}>
                                </div>
                              </span>
                            </div>
                          )} */}
                        </div>

                        {/* Colonne droite - Période */}
                        <div className="col-md-6">
                          <h6 className="fw-bold mb-3 text-success">
                            <BiCalendar className="me-2" />
                            Période
                          </h6>
                          <div className="reservation-detail d-flex justify-content-between py-2 border-bottom">
                            <span className="text-muted">Période</span>
                            <span className="fw-bold">
                              {reservation.periode?.libelle || 'Non spécifié'}
                            </span>
                          </div>
                          <div className="reservation-detail d-flex justify-content-between py-2 border-bottom">
                            <span className="text-muted">Dates</span>
                            <span className="fw-bold">
                              Du {formatDate(reservation.periode?.dateEntree as any)} au {formatDate(reservation.periode?.dateDepart as any)}
                            </span>
                          </div>
                          {reservation.serviceNettoyage && (
                            <div className="reservation-detail d-flex justify-content-between py-2 border-bottom">
                              <span className="text-muted">Service nettoyage</span>
                              <span className="fw-bold text-success">
                                <BiCheckCircle className="me-1" />
                                Inclus ({formatMontant(reservation.montantServiceNettoyage)})
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Total */}
                      <div className="mt-4 pt-3 border-top">
                        <div className="d-flex justify-content-between align-items-center">
                          <span className="fw-bold fs-5">Total payé</span>
                          <span className="fs-4 fw-bold text-success">{formatMontant(reservation.montantTotal)}</span>
                        </div>
                        <div className="text-muted small mt-2">
                          <BiCheckCircle className="text-success me-1" />
                          Réservation confirmée le {formatDate(reservation.dateReservation)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {
              dossier?.scanFacturesDocument && (
                <div className="row mb-4">
                  <div className="col-md-12">
                    <div className="card">
                      <div className="card-header bg-light d-flex justify-content-between align-items-center">
                        <h6 className="mb-0">
                          <BiFile className="me-2" />
                          Factures transmises
                        </h6>

                        {(dossier?.dernierStatut === 'DOCS_ENVOYES' || dossier?.dernierStatut === 'RESCAN') && canRejectOrSelect &&
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => setShowModalRejetRescan(true)}
                          >
                            <BiX className="me-2" />
                            Rejeter pour rescan
                          </button>
                        }

                        <ModalRejetRescan
                          isOpen={showModalRejetRescan}
                          onClose={() => setShowModalRejetRescan(false)}
                          onConfirm={rejeterPourRescan}
                        />

                        {(dossier?.dernierStatut === 'DOCS_ENVOYES' || dossier?.dernierStatut === 'RESCAN') && canRejectOrSelect &&
                          <button
                            className="btn btn-success btn-sm"
                            onClick={validerFacturationDossier}
                          >
                            <BiCheck className="me-2" />
                            Valider la facturation
                          </button>}

                        {peutModifierFactures() && !editModeFactures && canRejectOrSelect && (
                          <button className="btn btn-warning btn-sm" onClick={() => setEditModeFactures(true)}>
                            Modifier les données
                          </button>
                        )}
                        {editModeFactures && (
                          <>
                            <button className="btn btn-success btn-sm" onClick={enregistrerFactures} disabled={savingFactures}>
                              {savingFactures ? 'Enregistrement...' : 'Enregistrer'}
                            </button>
                            <button className="btn btn-secondary btn-sm" onClick={annulerEditionFactures} disabled={savingFactures}>
                              Annuler
                            </button>
                          </>
                        )}
                        <button
                          className="btn btn-outline-primary btn-sm"
                          onClick={voirDocumentScan}
                        >
                          <BiFile className="me-2" />
                          Voir le document envoyé
                        </button>
                      </div>

                      <div className="card-body">
                        <div className="table-responsive">
                          <table className="table table-bordered">
                            <thead className="table-light">
                              <tr>
                                <th></th>
                                <th>Date d'entrée</th>
                                <th>Date de départ</th>
                                <th>Devise</th>
                                <th>Montant payé par nuitée</th>
                                <th>Nombre de jours</th>
                                <th>Montant remboursé (par nuitée)</th>
                                <th>Nombre de jours remboursés</th>
                                <th>Montant total de la facture</th>
                                <th>Montant total remboursé</th>
                              </tr>
                            </thead>

                            <tbody>
                              {(editModeFactures ? facturesEdit : facturesScan)?.map((facture, index) => {
                                const nbJours = facture.dateEntree && facture.dateDepart
                                  ? Math.ceil((new Date(facture.dateDepart).getTime() - new Date(facture.dateEntree).getTime()) / (1000 * 60 * 60 * 24))
                                  : 0;
                                const totalFacture = nbJours * facture.montantParNuitee;
                                const montantRembourse = Number(facture.montantRembourse) || 0;
                                const nbJoursRembourse = Number(facture.nbJoursRembourse) || 0;
                                const totalRembourse = montantRembourse * nbJoursRembourse;

                                return (
                                  <tr key={facture.id ?? index}>
                                    <td>{index + 1}</td>
                                    <td>
                                      {editModeFactures ? (
                                        <input type="date" className="form-control form-control-sm"
                                          value={facture.dateEntree?.substring(0, 10)}
                                          onChange={e => handleChangeFacture(index, 'dateEntree', e.target.value)} />
                                      ) : new Date(facture.dateEntree).toLocaleDateString("fr-FR")}
                                    </td>
                                    <td>
                                      {editModeFactures ? (
                                        <input type="date" className="form-control form-control-sm"
                                          value={facture.dateDepart?.substring(0, 10)}
                                          onChange={e => handleChangeFacture(index, 'dateDepart', e.target.value)} />
                                      ) : new Date(facture.dateDepart).toLocaleDateString("fr-FR")}
                                    </td>
                                    <td>
                                      {editModeFactures ? (
                                        <select className="form-select form-select-sm" value={facture.devise}
                                          onChange={e => handleChangeFacture(index, 'devise', e.target.value)}>
                                          {devises.map(d => <option key={d.code} value={d.code}>{d.code}</option>)}
                                        </select>
                                      ) : facture.devise}
                                    </td>
                                    <td>
                                      {editModeFactures ? (
                                        <input type="number" step="0.01" className="form-control form-control-sm"
                                          value={facture.montantParNuitee}
                                          onChange={e => handleChangeFacture(index, 'montantParNuitee', parseFloat(e.target.value))} />
                                      ) : `${facture.montantParNuitee.toLocaleString("fr-FR")} ${facture.devise}`}
                                    </td>
                                    <td>{nbJours}</td>
                                    {/* Montant remboursé : lecture seule, toujours recalculé côté serveur */}
                                    <td className="text-muted">
                                      {montantRembourse.toLocaleString("fr-FR")} DH
                                      {editModeFactures && <div><small className="fst-italic">recalculé à l'enregistrement</small></div>}
                                    </td>
                                    <td className="text-muted">
                                      {nbJoursRembourse}
                                      {editModeFactures && <div><small className="fst-italic">recalculé</small></div>}
                                    </td>
                                    <td className="fw-bold text-success">
                                      {editModeFactures ? (
                                        <input type="number" step="0.01" className="form-control form-control-sm"
                                          value={totalFacture}
                                          onChange={e => {
                                            const nouveauTotal = parseFloat(e.target.value);
                                            const nb = nbJours > 0 ? nbJours : 1;
                                            handleChangeFacture(index, 'montantParNuitee', Number.isFinite(nouveauTotal) ? nouveauTotal / nb : 0);
                                          }} />
                                      ) : `${totalFacture.toLocaleString("fr-FR")} ${facture.devise}`}
                                    </td>
                                    <td className="fw-bold text-success">{totalRembourse.toLocaleString("fr-FR")} DH</td>
                                  </tr>
                                );
                              })}

                              <tr className="table-primary fw-bold">
                                <td colSpan={4}>TOTAUX</td>

                                <td>
                                </td>

                                <td></td>
                                <td></td>

                                <td>
                                  {(facturesScan ?? []).reduce(
                                    (sum, f) => sum + (Number(f.nbJoursRembourse) || 0), 0
                                  )}
                                </td>

                                <td>

                                </td>

                                <td>
                                  {(facturesScan ?? [])
                                    .reduce((sum, f) => {
                                      const mr = Number(f.montantRembourse) || 0;
                                      const nr = Number(f.nbJoursRembourse) || 0;
                                      return sum + mr * nr;
                                    }, 0)
                                    .toLocaleString("fr-FR", {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}{" "}
                                  DH
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            }
            {/* Historique */}
            <div className="row mb-4">
              <div className="col-md-12">
                <div className="card">
                  <div className="card-header bg-light d-flex justify-content-between align-items-center">
                    <h6 className="mb-0">
                      <BiTime className="me-2" />
                      Historique
                    </h6>
                  </div>
                  <div className="card-body">
                    <div className="table-responsive">
                      <table className="table table-bordered">
                        <thead className="table-light">
                          <tr>
                            <th style={{ width: "180px" }}>Date</th>
                            <th style={{ width: "220px" }}>Workflow</th>
                            <th>Détail</th>
                            <th>Auteur</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...(dossier?.historique ?? [])]
                            .sort((a, b) => {
                              const dateA = new Date(a.dateModif ?? 0).getTime();
                              const dateB = new Date(b.dateModif ?? 0).getTime();
                              return dateA - dateB;
                            })
                            .map((h, index) => {
                              const status = getStatusConfig(h.statut!);

                              return (
                                <tr key={index}>
                                  <td>
                                    {h.dateModif
                                      ? formatDate(
                                        typeof h.dateModif === "string"
                                          ? h.dateModif
                                          : h.dateModif.toISOString()
                                      )
                                      : ""}
                                  </td>
                                  <td>
                                    <span className={`badge ${status.color} d-flex align-items-center gap-2`} style={{ backgroundColor: status.color.replace('bg-', '') }}>
                                      {status.icon}
                                      {status.text}
                                    </span>
                                  </td>
                                  <td>
                                    {h.detail}
                                  </td>
                                  <td>
                                    {h.auteur}
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="modal-footer">

            <button className="btn btn-secondary" onClick={onClose}>
              Fermer
            </button>
          </div>
        </div>
      </div>
      <AlertModal
        isOpen={showAlert}
        onClose={() => setShowAlert(false)}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        confirmText="Fermer"
      />
      <ConfirmationModal />
    </div>
  );
};

export default ModalDossierDetails;
