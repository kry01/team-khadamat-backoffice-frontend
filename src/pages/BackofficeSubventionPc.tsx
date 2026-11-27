// BackofficeSubventionPc.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    BiCheck, BiCheckCircle, BiCheckShield, BiDetail, BiExport, BiFile, BiMoney,
    BiRefresh, BiSearch, BiSend, BiUndo, BiXCircle, BiBookOpen, BiWorld,
} from 'react-icons/bi';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

import { useAuth } from '../hooks/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { useOvSubventionPc, SEUIL_OV_MASSE } from '../hooks/useOvSubventionPc';
import AlertModal from '../components/AlertModal';
import SubventionPcApi from '../api/SubventionPcApi';
import ModalDetailSubventionPc from './ModalDetailSubventionPc';
import ModalRejetSubventionPc from './ModalRejetSubventionPc';
import ModalJustifPaiementSubventionPc from './ModalJustifPaiementSubventionPc'; // Fiche incident
import OrdresVirementSubventionPc from './OrdresVirementSubventionPc';
import type { TypeRejetSpc } from './ModalRejetSubventionPc';
import type { DemandeSubventionPc } from '../model/DemandeSubventionPc';
import { LIBELLES_STATUTS, LIBELLES_NIVEAUX, STATUTS_SPC } from '../model/DemandeSubventionPc';
import {
    CIRCULAIRE_PC, ageA, classerDemandes, formaterPeriodeDepot, formaterPlageAge,
    lireClassement, placesDisponibles, resumerAnomalies, virementsAutorises,
} from '../model/circulaireSubventionPc';
import '../style/BackofficeSubventionPc.css';

/**
 * Onglets alignés sur le circuit de traitement :
 * le métier (DPS) accepte, valide, rejette, envoie à la DAF et vise ;
 * la DAF génère l'ordre de virement sur les demandes visées.
 * « Classement » et « Non conformes » appliquent la circulaire CIR /26.
 * « Ordres de virement » liste les OV générés et donne accès au PDF et au UNL.
 */
const ONGLET_OV = 'ordres-virement';

const ONGLETS: { cle: string; libelle: string; statuts: string[] }[] = [
    { cle: 'a-traiter', libelle: 'À traiter', statuts: [STATUTS_SPC.ENVOYE, STATUTS_SPC.RESCAN, STATUTS_SPC.RETOUR_DAF] },
    { cle: 'classement', libelle: 'Classement', statuts: [] },
    { cle: 'non-conformes', libelle: 'Non conformes', statuts: [] },
    { cle: 'valides', libelle: 'Validés', statuts: [STATUTS_SPC.SELECTIONNE, STATUTS_SPC.VALIDE] },
    { cle: 'daf', libelle: 'Chez la DAF', statuts: [STATUTS_SPC.ENVOI_DAF] },
    { cle: 'vises', libelle: 'Visés', statuts: [STATUTS_SPC.VISE] },
    { cle: 'vires', libelle: 'Virés', statuts: [STATUTS_SPC.VIRE] },
    { cle: ONGLET_OV, libelle: 'Ordres de virement', statuts: [] },
    { cle: 'rejetes', libelle: 'Rejetés', statuts: [STATUTS_SPC.REJETE_METIER, STATUTS_SPC.REJETE_NOUVEAU_SCAN] },
    { cle: 'tous', libelle: 'Tous', statuts: [] },
];

const formaterDate = (valeur?: string) => {
    if (!valeur) return '—';
    const d = new Date(valeur);
    return isNaN(d.getTime()) ? valeur : d.toLocaleDateString('fr-FR');
};

const BackofficeSubventionPc: React.FC = () => {
    const { user } = useAuth();
    const { canRejectOrSelect, canExport, isDAF, isDPS, isAdmin } = usePermissions();

    const [annee, setAnnee] = useState<number>(CIRCULAIRE_PC.anneeBudget);
    const ov = useOvSubventionPc(annee);
    const [demandes, setDemandes] = useState<DemandeSubventionPc[]>([]);
    const [chargement, setChargement] = useState(true);
    const [onglet, setOnglet] = useState('a-traiter');
    const [recherche, setRecherche] = useState('');
    const [selection, setSelection] = useState<number[]>([]);

    /* Circulaire : enveloppe budgétaire et interrupteur des contrôles */
    const [enveloppe, setEnveloppe] = useState<number>(0);
    const [controlesActifs, setControlesActifs] = useState(true);

    const [detail, setDetail] = useState<DemandeSubventionPc | null>(null);
    const [rejetOuvert, setRejetOuvert] = useState(false);
    const [traitement, setTraitement] = useState(false);

    /* Fiche incident : demande concernée par l'upload (null = modale fermée) */
    const [demandeJustif, setDemandeJustif] = useState<DemandeSubventionPc | null>(null);
    const peutAjouterJustif = canRejectOrSelect || isDAF || isAdmin;

    const [alerte, setAlerte] = useState<{
        ouverte: boolean; titre: string; message: string;
        type: 'info' | 'success' | 'warning' | 'error';
    }>({ ouverte: false, titre: '', message: '', type: 'info' });

    const notifier = (titre: string, message: string,
                      type: 'info' | 'success' | 'warning' | 'error' = 'info') =>
        setAlerte({ ouverte: true, titre, message, type });

    /* ------------------------------------------------------------------ */
    /* Chargement                                                          */
    /* ------------------------------------------------------------------ */

    const charger = useCallback(async () => {
        setChargement(true);
        try {
            const res = await SubventionPcApi.rechercher({ annee });
            setDemandes(res.data ?? []);
        } catch {
            notifier('Erreur', 'Le chargement des demandes a échoué.', 'error');
        } finally {
            setChargement(false);
        }
    }, [annee]);

    useEffect(() => { charger(); }, [charger]);

    /* ------------------------------------------------------------------ */
    /* Classement selon la circulaire                                      */
    /* ------------------------------------------------------------------ */

    const classement = useMemo(
        () => classerDemandes(demandes, enveloppe),
        [demandes, enveloppe]
    );

    const info = useCallback(
        (id: number) => lireClassement(classement, id),
        [classement]
    );

    const places = placesDisponibles(enveloppe);
    const nbFinances = [...classement.values()].filter((c) => c.finance && c.rang).length;
    const nbNonConformes = [...classement.values()].filter((c) => c.bloquante).length;

    /* ------------------------------------------------------------------ */
    /* Compteurs et filtrage                                               */
    /* ------------------------------------------------------------------ */

    const compter = useCallback(
        (cle: string, statuts: string[]) => {
            if (cle === 'classement') {
                return demandes.filter((d) => info(d.id).rang !== null).length;
            }
            if (cle === 'non-conformes') {
                return demandes.filter((d) => info(d.id).bloquante).length;
            }
            return statuts.length === 0
                ? demandes.length
                : demandes.filter((d) => statuts.includes(d.dernierStatut ?? '')).length;
        },
        [demandes, info]
    );

    const statistiques = useMemo(() => [
        { cle: 'total', libelle: 'Dossiers', valeur: demandes.length, couleur: 'bleu' },
        { cle: 'attente', libelle: 'À traiter', valeur: compter('a-traiter', [STATUTS_SPC.ENVOYE, STATUTS_SPC.RESCAN, STATUTS_SPC.RETOUR_DAF]), couleur: 'orange' },
        { cle: 'finances', libelle: places > 0 ? `Financés / ${places}` : 'Classés', valeur: nbFinances, couleur: 'vert' },
        { cle: 'nonconformes', libelle: 'Non conformes', valeur: nbNonConformes, couleur: 'rouge' },
        { cle: 'valides', libelle: 'Validés', valeur: compter('valides', [STATUTS_SPC.SELECTIONNE, STATUTS_SPC.VALIDE]), couleur: 'indigo' },
        { cle: 'daf', libelle: 'Chez la DAF', valeur: compter('daf', [STATUTS_SPC.ENVOI_DAF]), couleur: 'violet' },
        { cle: 'vires', libelle: 'Virés', valeur: compter('vires', [STATUTS_SPC.VIRE]), couleur: 'vert-fonce' },
    ], [demandes, compter, places, nbFinances, nbNonConformes]);

    const statutsOnglet = useMemo(
        () => ONGLETS.find((o) => o.cle === onglet)?.statuts ?? [],
        [onglet]
    );

    const demandesFiltrees = useMemo(() => {
        const terme = recherche.trim().toLowerCase();

        let liste = demandes.filter(
            (d) => statutsOnglet.length === 0 || statutsOnglet.includes(d.dernierStatut ?? '')
        );

        if (onglet === 'classement') liste = liste.filter((d) => info(d.id).rang !== null);
        if (onglet === 'non-conformes') liste = liste.filter((d) => info(d.id).bloquante);

        liste = liste.filter((d) => {
            if (!terme) return true;
            const cible = [
                d.numeroDossier, d.nomAdherent, d.prenomAdherent,
                d.nomEnfant, d.prenomEnfant, d.codeMassar, d.matricule,
            ].filter(Boolean).join(' ').toLowerCase();
            return cible.includes(terme);
        });

        if (onglet === 'classement') {
            liste = [...liste].sort(
                (a, b) => (info(a.id).rang ?? 1e9) - (info(b.id).rang ?? 1e9)
            );
        }

        return liste;
    }, [demandes, statutsOnglet, recherche, onglet, info]);

    useEffect(() => { setSelection([]); }, [onglet, recherche, annee]);

    /* ------------------------------------------------------------------ */
    /* Sélection                                                           */
    /* ------------------------------------------------------------------ */

    const basculer = (id: number) =>
        setSelection((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

    const toutSelectionner = () =>
        setSelection(
            selection.length === demandesFiltrees.length ? [] : demandesFiltrees.map((d) => d.id)
        );

    const demandesSelectionnees = demandes.filter((d) => selection.includes(d.id));
    const montantSelection = demandesSelectionnees.reduce((t, d) => t + (d.montant ?? 0), 0);

    const tousAuDepot = demandesSelectionnees.length > 0 && demandesSelectionnees.every(
        (d) => d.dernierStatut === STATUTS_SPC.ENVOYE || d.dernierStatut === STATUTS_SPC.RESCAN
    );
    const tousVises = demandesSelectionnees.length > 0 && demandesSelectionnees.every(
        (d) => d.dernierStatut === STATUTS_SPC.VISE
    );

    const bloquantesSelection = demandesSelectionnees.filter((d) => info(d.id).bloquante);

    /** Dossiers sélectionnés dont le niveau scolaire est encore « à confirmer ». */
    const nonConfirmesSelection = demandesSelectionnees.filter((d) => !d.niveauScolaire);

    /** Bloque l'action si un dossier sélectionné a un niveau « à confirmer ». */
    const verifierNiveauxConfirmes = (action: string): boolean => {
        if (nonConfirmesSelection.length === 0) return true;
        const liste = nonConfirmesSelection
            .slice(0, 5)
            .map((d) => `• ${d.numeroDossier}`)
            .join('\n');
        notifier(
            'Niveau scolaire à confirmer',
            `${nonConfirmesSelection.length} dossier(s) ont un niveau scolaire « à confirmer » ` +
            `et ne peuvent pas être ${action} :\n\n${liste}` +
            (nonConfirmesSelection.length > 5 ? '\n…' : '') +
            `\n\nConfirmez d'abord leur niveau (Massar ou attestation), ou retirez-les de la sélection.`,
            'warning'
        );
        return false;
    };

    /* ------------------------------------------------------------------ */
    /* Actions de workflow                                                 */
    /* ------------------------------------------------------------------ */

    const executer = async (
        libelle: string,
        appel: () => Promise<{ data: any }>,
        verifierConformite = false
    ) => {
        if (selection.length === 0) {
            notifier('Sélection vide', 'Choisissez au moins une demande.', 'warning');
            return;
        }

        if (verifierConformite && controlesActifs && bloquantesSelection.length > 0) {
            const details = bloquantesSelection
                .slice(0, 5)
                .map((d) => `• ${d.numeroDossier} : ${resumerAnomalies(info(d.id))}`)
                .join('\n');
            notifier(
                'Dossiers non conformes',
                `${bloquantesSelection.length} dossier(s) ne remplissent pas les conditions ` +
                `de la circulaire :\n\n${details}` +
                (bloquantesSelection.length > 5 ? '\n…' : '') +
                `\n\nRejetez-les ou retirez-les de la sélection.`,
                'error'
            );
            return;
        }

        setTraitement(true);
        try {
            const res = await appel();
            const n = res.data?.traitees ?? selection.length;
            notifier('Action effectuée', `${libelle} : ${n} demande(s) traitée(s).`, 'success');
            setSelection([]);
            await charger();
        } catch (err: any) {
            notifier('Action impossible',
                err?.response?.data?.message ?? "L'action n'a pas pu être effectuée.", 'error');
        } finally {
            setTraitement(false);
        }
    };

    /** Sélection : bloquée si un niveau est « à confirmer ». */
    const accepter = () => {
        if (!verifierNiveauxConfirmes('sélectionnés')) return;
        return executer('Acceptation',
            () => SubventionPcApi.accepterGroupe({ ids: selection }),
            true);
    };

    /** Validation : bloquée si un niveau est « à confirmer ». */
    const valider = () => {
        if (!verifierNiveauxConfirmes('validés')) return;
        return executer('Validation',
            () => SubventionPcApi.validerGroupe({ ids: selection }),
            true);
    };

    const envoyerDaf = () => executer('Envoi à la DAF',
        () => SubventionPcApi.envoyerDafGroupe({ ids: selection }));

    /** Visa (profil DPS) : bloqué si un niveau est « à confirmer ». */
    const viser = () => {
        if (!verifierNiveauxConfirmes('visés')) return;
        return executer('Visa',
            () => SubventionPcApi.viserGroupe({ ids: selection}));
    };

    const retourDaf = async () => {
        const motif = window.prompt('Motif du retour vers le métier :');
        if (!motif) return;
        await executer('Retour DAF',
            () => SubventionPcApi.retourDafGroupe({ ids: selection, motif }));
    };

    const confirmerRejet = async (motif: string, type: TypeRejetSpc) => {
        setRejetOuvert(false);
        const requete = { ids: selection, motif };
        await executer(
            type === 'REJET_RESCAN' ? 'Rejet pour nouveau scan' : 'Rejet',
            () => type === 'REJET_RESCAN'
                ? SubventionPcApi.rejeterPourRescanGroupe(requete)
                : SubventionPcApi.rejeterGroupe(requete)
        );
    };

    /* ------------------------------------------------------------------ */
    /* Niveau scolaire                                                     */
    /* ------------------------------------------------------------------ */

    /** Confirmation du niveau d'après l'attestation de scolarité. */
    const confirmerNiveau = (niveau: string) => {
        const libelle = LIBELLES_NIVEAUX[niveau] ?? niveau;
        if (!window.confirm(
            `Confirmer « ${libelle} » pour ${selection.length} dossier(s) ?\n\n` +
            `Cette confirmation doit reposer sur l'attestation de scolarité.`
        )) return;

        return executer(`Niveau confirmé (${libelle})`,
            () => SubventionPcApi.definirNiveauManuel({
                ids: selection, niveau
            }));
    };

    /**
     * Vérification du niveau auprès du service Massar.
     * Ne sollicite que les dossiers affichés dont le niveau n'est pas encore
     * enregistré, pour ne pas interroger l'API inutilement.
     */
    const verifierMassar = async () => {
        const codes = demandesFiltrees
            .filter((d) => !d.niveauScolaire && d.codeMassar)
            .map((d) => d.codeMassar as string);

        if (codes.length === 0) {
            notifier('Rien à vérifier',
                'Tous les dossiers affichés ont déjà un niveau confirmé.', 'info');
            return;
        }

        setTraitement(true);
        try {
            const { data } = await SubventionPcApi.verifierMassarLot(codes);

            const introuvables = data.filter((i) => !i.trouve).length;
            const verifies = data.length - introuvables;
            const eligibles = data.filter((i) => i.niveau === '2BAC').length;
            const incertains = data.filter((i) => i.trouve && i.niveauCertain === false).length;

            notifier('Vérification Massar',
                `${eligibles} enfant(s) en 2e année bac sur ${verifies} vérifié(s).` +
                (introuvables ? ` ${introuvables} code(s) introuvable(s).` : '') +
                (incertains ? ` ${incertains} niveau(x) à contrôler sur l'attestation.` : ''),
                introuvables || incertains ? 'warning' : 'success');

            await charger();
        } catch {
            notifier('Service indisponible',
                "Le service Massar n'a pas répondu. Confirmez les niveaux d'après les attestations.",
                'error');
        } finally {
            setTraitement(false);
        }
    };

    /* ------------------------------------------------------------------ */
    /* Génération de l'ordre de virement                                   */
    /* ------------------------------------------------------------------ */

    const genererOv = async () => {
        if (!tousVises) {
            notifier('Sélection invalide',
                'Seules des demandes visées peuvent être virées.', 'warning');
            return;
        }

        if (!virementsAutorises() && !window.confirm(
            `La circulaire prévoit le virement à partir du ` +
            `${CIRCULAIRE_PC.DEBUT_VIREMENTS.toLocaleDateString('fr-FR')}.\n\n` +
            `Générer l'ordre de virement malgré tout ?`
        )) return;

        const enMasse = selection.length >= SEUIL_OV_MASSE;
        const apercu = enMasse
            ? `${selection.length} dossiers — un PDF et un fichier UNL seront générés et enregistrés.`
            : `${selection.length} dossier(s) — seul le PDF sera généré et enregistré (UNL à partir de ${SEUIL_OV_MASSE}).`;

        if (!window.confirm(
            `Générer l'ordre de virement ?\n\n${apercu}\nMontant total : ${montantSelection} Dhs.\n\n` +
            `Les demandes passeront au statut Viré.`
        )) return;

        setTraitement(true);
        const resultat = await ov.genererOv(selection, user?.username);
        setTraitement(false);

        notifier(
            resultat.ok ? 'Ordre de virement généré' : 'Génération impossible',
            resultat.message,
            resultat.ok ? 'success' : 'error'
        );

        // Même en cas d'échec de l'envoi des fichiers, l'OV est créé et les statuts ont changé :
        // on recharge toujours la liste.
        setSelection([]);
        await charger();
    };

    /* ------------------------------------------------------------------ */
    /* Export (annexe 4)                                                   */
    /* ------------------------------------------------------------------ */

    const exporter = () => {
        const lignes = demandesFiltrees.map((d) => {
            const c = info(d.id);
            return {
                'Rang circulaire': c.rang ?? '',
                'Rang enfant': c.rangEnfant || '',
                'Financé': c.rang ? (c.finance ? 'Oui' : 'Non') : '',
                'Conformité': c.bloquante ? 'Non conforme' : 'Conforme',
                'Anomalies': resumerAnomalies(c),
                'Matricule': d.matricule,
                'Nom adhérent': d.nomAdherent,
                'Prénom adhérent': d.prenomAdherent,
                'Catégorie': d.actifRetraite,
                'Date de naissance': d.dateNaissance,
                'Situation familiale': d.situationFamille,
                'Lieu de travail': d.lieuTravail,
                'Échelle': d.echelle,
                'Sexe': d.genre,
                'Direction': d.direction,
                'RIB': d.rib,
                'Date de recrutement': d.dateRecrutement,
                'Région': d.region,
                'Nom enfant': d.nomEnfant,
                'Prénom enfant': d.prenomEnfant,
                'Date de naissance enfant': d.dateNaissanceEnfant,
                'Âge à la rentrée': ageA(d.dateNaissanceEnfant) ?? '',
                'Code Massar': d.codeMassar,
                'Niveau scolaire': LIBELLES_NIVEAUX[d.niveauScolaire ?? ''] ?? d.niveauScolaire ?? '',
                'Niveau vérifié par': d.niveauVerifiePar ?? '',
                'Établissement': d.etablissement ?? '',
                'Prestation': 'Subvention achat PC',
                'Numéro de dossier': d.numeroDossier,
                'Date de création': formaterDate(d.dateCreation),
                'Montant facture': d.montantFacture ?? '',
                'Montant': d.montant ?? CIRCULAIRE_PC.MONTANT,
                'Statut': LIBELLES_STATUTS[d.dernierStatut ?? ''] ?? d.dernierStatut,
                'Référence OV': d.refOv,
                'Date de référence': d.dateRef,
            };
        });

        const feuille = XLSX.utils.json_to_sheet(lignes);
        const classeur = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(classeur, feuille, 'Subvention PC');
        const buffer = XLSX.write(classeur, { bookType: 'xlsx', type: 'array' });
        saveAs(new Blob([buffer], { type: 'application/octet-stream' }),
            `subvention-pc-${annee}.xlsx`);
    };

    /* ------------------------------------------------------------------ */
    /* Actions depuis la fiche détaillée                                   */
    /* ------------------------------------------------------------------ */

    const accepterDepuisDetail = async (demande: DemandeSubventionPc) => {
        const c = info(demande.id);

        // Un dossier au niveau « à confirmer » ne peut pas être sélectionné
        if (!demande.niveauScolaire) {
            setDetail(null);
            notifier('Niveau scolaire à confirmer',
                `Le dossier ${demande.numeroDossier} a un niveau scolaire « à confirmer » : ` +
                `confirmez-le avant de le sélectionner.`, 'warning');
            return;
        }

        if (controlesActifs && c.bloquante) {
            setDetail(null);
            notifier('Dossier non conforme',
                `Le dossier ${demande.numeroDossier} ne remplit pas les conditions de la circulaire :\n\n` +
                resumerAnomalies(c), 'error');
            return;
        }

        setDetail(null);
        setTraitement(true);
        try {
            await SubventionPcApi.accepter(demande.id);
            notifier('Demande acceptée',
                `Le dossier ${demande.numeroDossier} est sélectionné : il peut maintenant être validé.`, 'success');
            await charger();
        } catch (err: any) {
            notifier('Action impossible',
                err?.response?.data?.message ?? "L'acceptation a échoué.", 'error');
        } finally {
            setTraitement(false);
        }
    };

    const validerDepuisDetail = async (demande: DemandeSubventionPc) => {
        const c = info(demande.id);

        // Un dossier au niveau « à confirmer » ne peut pas être validé
        if (!demande.niveauScolaire) {
            setDetail(null);
            notifier('Niveau scolaire à confirmer',
                `Le dossier ${demande.numeroDossier} a un niveau scolaire « à confirmer » : ` +
                `confirmez-le avant de le valider.`, 'warning');
            return;
        }

        if (controlesActifs && c.bloquante) {
            setDetail(null);
            notifier('Dossier non conforme',
                `Le dossier ${demande.numeroDossier} ne remplit pas les conditions :\n\n` +
                resumerAnomalies(c), 'error');
            return;
        }

        setDetail(null);
        setTraitement(true);
        try {
            await SubventionPcApi.valider(demande.id);
            notifier('Demande validée', `Le dossier ${demande.numeroDossier} est validé.`, 'success');
            await charger();
        } catch (err: any) {
            notifier('Action impossible',
                err?.response?.data?.message ?? 'La validation a échoué.', 'error');
        } finally {
            setTraitement(false);
        }
    };

    const rejeterDepuisDetail = (demande: DemandeSubventionPc) => {
        setDetail(null);
        setSelection([demande.id]);
        setRejetOuvert(true);
    };

    /* ------------------------------------------------------------------ */
    /* Fiche incident / justificatif de paiement                           */
    /* ------------------------------------------------------------------ */

    const enregistrerJustifPaiement = async (fichier: File) => {
        if (!demandeJustif) return;
        const numero = demandeJustif.numeroDossier;
        try {
            await SubventionPcApi.uploadJustifPaiement(demandeJustif.id, fichier);
            setDemandeJustif(null);
            notifier('Fiche incident enregistrée',
                `La fiche incident / le justificatif de paiement du dossier ${numero} a été enregistré.`,
                'success');
            await charger();
        } catch (err: any) {
            // Affiche le code HTTP et le détail renvoyé par le back, pour faciliter le diagnostic
            const statut = err?.response?.status;
            const detail = err?.response?.data?.message
                ?? err?.response?.data?.error
                ?? err?.message;
            notifier('Envoi impossible',
                `Le fichier n'a pas pu être enregistré${statut ? ` (erreur ${statut})` : ''}.`
                + (detail ? `\n${detail}` : ''),
                'error');
        }
    };

    /* ------------------------------------------------------------------ */
    /* Rendu                                                               */
    /* ------------------------------------------------------------------ */

    const occupe = traitement || ov.loading;
    const vueClassement = onglet === 'classement' || onglet === 'non-conformes';

    return (
        <div className="spc-bo">
            <header className="spc-bo-entete">
                <div>
                    <h1><BiFile /> Subvention achat PC</h1>
                    <p>
                        {user?.prenom} {user?.nom} — {isAdmin ? 'Accès total'
                        : isDAF ? 'Profil DAF' : 'Profil métier'}
                    </p>
                </div>
                <div className="spc-bo-actions-entete">
                    <select className="spc-input spc-input-court" value={annee}
                            onChange={(e) => setAnnee(Number(e.target.value))}>
                        <option value={CIRCULAIRE_PC.anneeBudget}>{CIRCULAIRE_PC.anneeBudget}</option>
                    </select>
                    <button className="spc-btn spc-btn-secondaire" onClick={charger}>
                        <BiRefresh /> Actualiser
                    </button>
                    {canExport && (
                        <button className="spc-btn spc-btn-secondaire" onClick={exporter}>
                            <BiExport /> Exporter
                        </button>
                    )}
                </div>
            </header>

            <div className="spc-circulaire">
                <strong>Circulaire {CIRCULAIRE_PC.reference}</strong> — 2<sup>e</sup> année
                du cycle baccalauréat, année scolaire {CIRCULAIRE_PC.anneeScolaire}.
                Montant forfaitaire {CIRCULAIRE_PC.MONTANT} Dhs · dépôt {formaterPeriodeDepot()} ·
                virements à partir du {CIRCULAIRE_PC.DEBUT_VIREMENTS.toLocaleDateString('fr-FR')}.

                <div className="spc-circulaire-reglages">
                    <label className="spc-enveloppe">
                        Enveloppe {CIRCULAIRE_PC.anneeBudget} (Dhs)
                        <input className="spc-input spc-input-court" type="number" min={0}
                               step={CIRCULAIRE_PC.MONTANT}
                               value={enveloppe || ''} placeholder="ex. 600000"
                               onChange={(e) => setEnveloppe(Number(e.target.value) || 0)} />
                        {places > 0 && <span className="spc-aide">{places} place(s)</span>}
                    </label>

                    <label className="spc-bascule">
                        <input type="checkbox" checked={controlesActifs}
                               onChange={(e) => setControlesActifs(e.target.checked)} />
                        Bloquer les dossiers non conformes
                    </label>
                </div>
            </div>

            <div className="spc-stats">
                {statistiques.map((s) => (
                    <div key={s.cle} className={`spc-stat spc-stat-${s.couleur}`}>
                        <span className="spc-stat-valeur">{s.valeur}</span>
                        <span className="spc-stat-libelle">{s.libelle}</span>
                    </div>
                ))}
            </div>

            <nav className="spc-onglets">
                {ONGLETS.map((o) => (
                    <button
                        key={o.cle}
                        className={`spc-onglet ${onglet === o.cle ? 'actif' : ''}`}
                        onClick={() => setOnglet(o.cle)}
                    >
                        {o.libelle}
                        {o.cle !== ONGLET_OV && (
                            <span className="spc-onglet-compteur">{compter(o.cle, o.statuts)}</span>
                        )}
                    </button>
                ))}
            </nav>

            {onglet === ONGLET_OV ? (
                <OrdresVirementSubventionPc annee={annee} notifier={notifier} />
            ) : (
            <>
            <div className="spc-barre">
                <div className="spc-recherche">
                    <BiSearch />
                    <input
                        className="spc-input"
                        placeholder="Numéro de dossier, matricule, nom, code Massar…"
                        value={recherche}
                        onChange={(e) => setRecherche(e.target.value)}
                    />
                </div>

                <div className="spc-actions">
                    {canRejectOrSelect && (
                        <>
                            <button className="spc-btn spc-btn-secondaire" disabled={occupe}
                                    onClick={verifierMassar}
                                    title="Vérifie le niveau des dossiers affichés auprès de Massar">
                                <BiWorld /> Vérifier (Massar)
                            </button>
                            <button className="spc-btn spc-btn-secondaire" disabled={occupe || !selection.length}
                                    onClick={() => confirmerNiveau('2BAC')}
                                    title="D'après l'attestation de scolarité">
                                <BiBookOpen /> Confirmer 2<sup>e</sup> bac
                            </button>
                            <button className="spc-btn spc-btn-primaire" disabled={occupe} onClick={accepter}>
                                <BiCheck /> Selectionner
                            </button>
                            <button className="spc-btn spc-btn-primaire" disabled={occupe} onClick={valider}>
                                <BiCheckCircle /> Valider
                            </button>
                            <button className="spc-btn spc-btn-danger" disabled={occupe}
                                    onClick={() => selection.length ? setRejetOuvert(true)
                                        : notifier('Sélection vide', 'Choisissez au moins une demande.', 'warning')}>
                                <BiXCircle /> Rejeter
                            </button>
                            <button className="spc-btn spc-btn-secondaire" disabled={occupe} onClick={envoyerDaf}>
                                <BiSend /> Envoyer à la DAF
                            </button>
                        </>
                    )}

                    {/* Visa : profil DPS (et administrateur) */}
                    {(isDPS || isAdmin) && (
                        <button className="spc-btn spc-btn-primaire" disabled={occupe} onClick={viser}>
                            <BiCheckShield /> Viser
                        </button>
                    )}

                    {/* DAF : retour métier et génération de l'OV sur les demandes visées */}
                    {(isDAF || isAdmin) && (
                        <>
                            <button className="spc-btn spc-btn-secondaire" disabled={occupe} onClick={retourDaf}>
                                <BiUndo /> Retour métier
                            </button>
                            <button className="spc-btn spc-btn-succes"
                                    disabled={occupe || !tousVises}
                                    onClick={genererOv}>
                                <BiMoney /> {ov.loading ? 'Génération…' : "Générer l'OV"}
                            </button>
                        </>
                    )}
                </div>
            </div>

            {selection.length > 0 && (
                <p className="spc-selection-info">
                    {selection.length} demande(s) sélectionnée(s) — montant total {montantSelection} Dhs
                    {bloquantesSelection.length > 0 && (
                        <span className="spc-selection-alerte">
                            {' '}· {bloquantesSelection.length} non conforme(s)
                        </span>
                    )}
                    {nonConfirmesSelection.length > 0 && (
                        <span className="spc-selection-alerte">
                            {' '}· {nonConfirmesSelection.length} niveau(x) à confirmer
                        </span>
                    )}
                    {tousVises && (
                        <span className="spc-selection-ov">
                            {selection.length >= SEUIL_OV_MASSE
                                ? ` · OV de masse : PDF + fichier UNL`
                                : ` · OV individuel : PDF seul (UNL à partir de ${SEUIL_OV_MASSE} dossiers)`}
                        </span>
                    )}
                </p>
            )}

            <div className="spc-tableau-conteneur">
                <table className="spc-table">
                    <thead>
                    <tr>
                        <th className="spc-col-case">
                            <input
                                type="checkbox"
                                checked={demandesFiltrees.length > 0 && selection.length === demandesFiltrees.length}
                                onChange={toutSelectionner}
                            />
                        </th>
                        <th>Rang</th>
                        <th>Dossier</th>
                        <th>Matricule</th>
                        <th>Adhérent</th>
                        <th>Éch.</th>
                        <th>Enfant</th>
                        <th>Niveau</th>
                        <th>Code Massar</th>
                        <th>Dépôt</th>
                        <th>Montant</th>
                        <th>Statut</th>
                        <th>Réf. OV</th>
                        <th></th>
                    </tr>
                    </thead>
                    <tbody>
                    {chargement ? (
                        <tr><td colSpan={14} className="spc-vide">Chargement des demandes…</td></tr>
                    ) : demandesFiltrees.length === 0 ? (
                        <tr><td colSpan={14} className="spc-vide">
                            {vueClassement
                                ? 'Aucun dossier dans cette catégorie.'
                                : 'Aucune demande dans cet onglet.'}
                        </td></tr>
                    ) : demandesFiltrees.map((d) => {
                        const c = info(d.id);
                        const age = ageA(d.dateNaissanceEnfant);
                        const titreAnomalies = c.anomalies.map((a) => `• ${a.libelle}`).join('\n');

                        return (
                            <tr key={d.id} className={selection.includes(d.id) ? 'selectionnee' : ''}>
                                <td className="spc-col-case">
                                    <input
                                        type="checkbox"
                                        checked={selection.includes(d.id)}
                                        onChange={() => basculer(d.id)}
                                    />
                                </td>

                                <td>
                                    {c.rang ? (
                                        <span className={`spc-rang ${c.finance ? 'spc-rang-finance' : 'spc-rang-attente'}`}
                                              title={c.finance ? 'Couvert par l\'enveloppe' : 'Hors enveloppe'}>
                                            #{c.rang}{c.rangEnfant > 1 ? ` · e${c.rangEnfant}` : ''}
                                        </span>
                                    ) : (
                                        <span className="spc-rang spc-rang-ecarte" title={titreAnomalies}>
                                            Écarté
                                        </span>
                                    )}
                                    {c.anomalies.length > 0 && (
                                        <span className={`spc-anomalie ${c.bloquante ? 'bloquante' : ''}`}
                                              title={titreAnomalies}>
                                            {c.bloquante ? '⛔' : '⚠'} {c.anomalies.length}
                                        </span>
                                    )}
                                </td>

                                <td className="spc-mono">{d.numeroDossier}</td>
                                <td>{d.matricule}</td>
                                <td>{`${d.nomAdherent ?? ''} ${d.prenomAdherent ?? ''}`.trim() || '—'}</td>
                                <td>{d.echelle ?? '—'}</td>

                                <td>
                                    {`${d.nomEnfant ?? ''} ${d.prenomEnfant ?? ''}`.trim() || '—'}
                                    {age !== null && <span className="spc-age"> · {age} ans</span>}
                                </td>

                                <td>
                                    {d.niveauScolaire ? (
                                        <span className={d.niveauScolaire === '2BAC' ? 'spc-niveau' : 'spc-niveau-non'}
                                              title={d.niveauVerifiePar
                                                  ? `Confirmé par ${d.niveauVerifiePar}`
                                                  : undefined}>
                                            {LIBELLES_NIVEAUX[d.niveauScolaire] ?? d.niveauScolaire}
                                            {d.niveauCertain === false && ' ?'}
                                        </span>
                                    ) : (
                                        <span className="spc-niveau-doute" title={formaterPlageAge()}>
                                            à confirmer
                                        </span>
                                    )}
                                </td>

                                <td className="spc-mono">{d.codeMassar ?? '—'}</td>
                                <td>{formaterDate(d.dateCreation)}</td>
                                <td>{d.montant ?? CIRCULAIRE_PC.MONTANT} Dhs</td>
                                <td>
                                    <span className={`spc-badge spc-badge-${(d.dernierStatut ?? '').toLowerCase()}`}>
                                        {LIBELLES_STATUTS[d.dernierStatut ?? ''] ?? d.dernierStatut}
                                    </span>
                                </td>
                                <td className="spc-mono">{d.refOv ?? '—'}</td>
                                <td>
                                    <button className="spc-btn-icone" title="Détail du dossier"
                                            onClick={() => setDetail(d)}>
                                        <BiDetail />
                                    </button>
                                    {/* Fiche incident : visible tant qu'aucune fiche n'est déposée */}
                                    {peutAjouterJustif && !d.justifPaiement && (
                                        <button className="spc-btn-icone"
                                                title="Ajouter une fiche incident / un justificatif de paiement"
                                                onClick={() => setDemandeJustif(d)}>
                                            <BiFile />
                                        </button>
                                    )}
                                </td>
                            </tr>
                        );
                    })}
                    </tbody>
                </table>
            </div>
            </>
            )}

            {detail && (
                <ModalDetailSubventionPc
                    demande={detail}
                    peutTraiter={canRejectOrSelect}
                    onAccepter={accepterDepuisDetail}
                    onValider={validerDepuisDetail}
                    onRejeter={rejeterDepuisDetail}
                    onClose={() => setDetail(null)}
                />
            )}

            {rejetOuvert && (
                <ModalRejetSubventionPc
                    nombre={selection.length}
                    rescanPossible={tousAuDepot}
                    onClose={() => setRejetOuvert(false)}
                    onConfirm={confirmerRejet}
                />
            )}

            {/* Fiche incident / justificatif de paiement */}
            {demandeJustif && (
                <ModalJustifPaiementSubventionPc
                    demande={demandeJustif}
                    onClose={() => setDemandeJustif(null)}
                    onConfirm={enregistrerJustifPaiement}
                />
            )}

            <AlertModal
                isOpen={alerte.ouverte}
                onClose={() => setAlerte((a) => ({ ...a, ouverte: false }))}
                title={alerte.titre}
                message={alerte.message}
                type={alerte.type}
            />
        </div>
    );
};

export default BackofficeSubventionPc;