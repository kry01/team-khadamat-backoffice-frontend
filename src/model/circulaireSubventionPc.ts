// src/model/circulaireSubventionPc.ts
//
// Règles de la circulaire CIR /26 — « دعم اقتناء حواسيب محمولة لأبناء المنخرطين »
// 2e année du cycle baccalauréat, année scolaire 2026-2027.
//
// Le niveau scolaire n'est pas renseigné au dépôt : il est confirmé par le
// service Massar, ou manuellement par le gestionnaire. À défaut, l'âge de
// l'enfant à la rentrée (16-19 ans) sert de présomption.

import { NIVEAUX_SCOLAIRES } from './DemandeSubventionPc';
import type { DemandeSubventionPc } from './DemandeSubventionPc';

export const CIRCULAIRE_PC = {
    reference: 'CIR /26',
    anneeScolaire: '2026-2027',
    anneeBudget: 2026,
    /** Montant forfaitaire de la subvention, en dirhams. */
    MONTANT: 2000,
    /** La facture doit être au moins égale au montant de la subvention. */
    MONTANT_FACTURE_MIN: 2000,
    /** Seule la 2e année du cycle baccalauréat est concernée. */
    NIVEAU_REQUIS: NIVEAUX_SCOLAIRES.DEUXIEME_BAC,
    /** Faute de niveau confirmé, plage d'âge admise pour une 2e année bac. */
    AGE_MIN: 16,
    AGE_MAX: 19,
    /** Âge apprécié à la rentrée de l'année scolaire visée. */
    DATE_REFERENCE_AGE: new Date('2026-09-01T00:00:00'),
    /** Dépôt exclusivement sur le portail, entre ces deux bornes. */
    OUVERTURE_DEPOT: new Date('2026-10-23T10:00:00'),
    CLOTURE_DEPOT: new Date('2026-11-16T16:00:00'),
    /** « سيتم تحويل المنحة ابتداء من يوم الجمعة 20 نونبر 2026 ». */
    DEBUT_VIREMENTS: new Date('2026-11-20T00:00:00'),
    /** Aîné, puis 2e et 3e enfant selon le reliquat budgétaire. */
    ENFANTS_MAX: 3,
    /** Au-delà, la facture n'est plus considérée comme récente. */
    FACTURE_MOIS_MAX: 12,
} as const;

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type CodeAnomalie =
    | 'HORS_DELAI'
    | 'NIVEAU'
    | 'NIVEAU_A_CONFIRMER'
    | 'AGE_HORS_PLAGE'
    | 'AGE_INCONNU'
    | 'SITUATION'
    | 'SITUATION_INCONNUE'
    | 'MASSAR'
    | 'DOUBLON'
    | 'RIB'
    | 'FACTURE_MONTANT'
    | 'FACTURE_ANCIENNE'
    | 'PIECE_FACTURE'
    | 'QUOTA_ENFANTS';

export interface Anomalie {
    code: CodeAnomalie;
    libelle: string;
    /** Bloquante = la demande est écartée du classement. */
    bloquant: boolean;
}

export interface Classement {
    /** Rang de priorité, null si la demande est écartée. */
    rang: number | null;
    /** 1 = enfant aîné de l'adhérent, 2 = deuxième, 3 = troisième. */
    rangEnfant: number;
    /** Couvert par l'enveloppe budgétaire saisie. */
    finance: boolean;
    anomalies: Anomalie[];
    /** Au moins une anomalie bloquante. */
    bloquante: boolean;
}

/** Niveaux confirmés via le service Massar, indexés par code Massar normalisé. */
export type NiveauxVerifies = Map<string, string>;

const CLASSEMENT_VIDE: Classement = {
    rang: null,
    rangEnfant: 0,
    finance: false,
    anomalies: [],
    bloquante: false,
};

/* ------------------------------------------------------------------ */
/* Utilitaires                                                         */
/* ------------------------------------------------------------------ */

const parse = (valeur?: string | Date | null): Date | null => {
    if (!valeur) return null;
    const d = valeur instanceof Date ? valeur : new Date(valeur);
    return isNaN(d.getTime()) ? null : d;
};

/** « ترجح الدرجات الأدنى » : plus l'échelle est basse, plus la priorité est forte. */
const echelleNum = (echelle?: string | number | null): number => {
    const n = Number(String(echelle ?? '').replace(/[^\d]/g, ''));
    return Number.isFinite(n) && n > 0 ? n : 999;
};

const RIB_OK = /^\d{24}$/;
const MASSAR_OK = /^[A-Za-z]{1,2}\d{6,12}$/;

export const normaliserMassar = (valeur?: string | null) =>
    (valeur ?? '').trim().toUpperCase();

/** Âge révolu à une date donnée, par défaut la rentrée de l'année visée. */
export function ageA(
    dateNaissance?: string | Date | null,
    reference: Date = CIRCULAIRE_PC.DATE_REFERENCE_AGE
): number | null {
    const naissance = parse(dateNaissance);
    if (!naissance) return null;
    let age = reference.getFullYear() - naissance.getFullYear();
    const anniversairePasse =
        reference.getMonth() > naissance.getMonth() ||
        (reference.getMonth() === naissance.getMonth() && reference.getDate() >= naissance.getDate());
    if (!anniversairePasse) age -= 1;
    return age;
}

export const ageCompatible2Bac = (age: number | null) =>
    age !== null && age >= CIRCULAIRE_PC.AGE_MIN && age <= CIRCULAIRE_PC.AGE_MAX;

export const formaterPeriodeDepot = () =>
    `du ${CIRCULAIRE_PC.OUVERTURE_DEPOT.toLocaleString('fr-FR')} au ${CIRCULAIRE_PC.CLOTURE_DEPOT.toLocaleString('fr-FR')}`;

export const formaterPlageAge = () =>
    `${CIRCULAIRE_PC.AGE_MIN} à ${CIRCULAIRE_PC.AGE_MAX} ans au ${CIRCULAIRE_PC.DATE_REFERENCE_AGE.toLocaleDateString('fr-FR')}`;

export const depotOuvert = (maintenant = new Date()) =>
    maintenant >= CIRCULAIRE_PC.OUVERTURE_DEPOT && maintenant <= CIRCULAIRE_PC.CLOTURE_DEPOT;

export const virementsAutorises = (maintenant = new Date()) =>
    maintenant >= CIRCULAIRE_PC.DEBUT_VIREMENTS;

/** Nombre de dossiers finançables pour une enveloppe donnée. */
export const placesDisponibles = (enveloppe: number) =>
    enveloppe > 0 ? Math.floor(enveloppe / CIRCULAIRE_PC.MONTANT) : 0;

/**
 * Niveau retenu pour une demande : celui enregistré en base, sinon celui
 * confirmé par le service Massar au cours de la session.
 */
export function niveauRetenu(
    d: DemandeSubventionPc,
    niveauxVerifies?: NiveauxVerifies
): string | undefined {
    if (d.niveauScolaire) return d.niveauScolaire;
    return niveauxVerifies?.get(normaliserMassar(d.codeMassar));
}

/* ------------------------------------------------------------------ */
/* Contrôle de conformité                                              */
/* ------------------------------------------------------------------ */

/**
 * Contrôle tout le lot d'un coup : les doublons de code Massar
 * ne se détectent qu'en regardant l'ensemble des demandes.
 */
export function controlerDemandes(
    demandes: DemandeSubventionPc[],
    niveauxVerifies?: NiveauxVerifies
): Map<number, Anomalie[]> {
    const occurrencesMassar = new Map<string, number>();
    demandes.forEach((d) => {
        const cle = normaliserMassar(d.codeMassar);
        if (cle) occurrencesMassar.set(cle, (occurrencesMassar.get(cle) ?? 0) + 1);
    });

    const limiteFacture = new Date(CIRCULAIRE_PC.OUVERTURE_DEPOT);
    limiteFacture.setMonth(limiteFacture.getMonth() - CIRCULAIRE_PC.FACTURE_MOIS_MAX);

    const resultat = new Map<number, Anomalie[]>();

    for (const d of demandes) {
        const a: Anomalie[] = [];

        // Délai de dépôt
        const depot = parse(d.dateCreation);
        if (!depot || depot < CIRCULAIRE_PC.OUVERTURE_DEPOT || depot > CIRCULAIRE_PC.CLOTURE_DEPOT) {
            a.push({
                code: 'HORS_DELAI',
                libelle: `Dépôt hors période (${formaterPeriodeDepot()})`,
                bloquant: true,
            });
        }

        /* --- Niveau scolaire : niveau confirmé, sinon présomption par l'âge --- */
        const niveau = niveauRetenu(d, niveauxVerifies);
        const age = ageA(d.dateNaissanceEnfant);

        if (niveau) {
            if (niveau !== CIRCULAIRE_PC.NIVEAU_REQUIS) {
                a.push({
                    code: 'NIVEAU',
                    libelle: `Niveau confirmé « ${niveau} » : l'enfant n'est pas en 2e année du baccalauréat`,
                    bloquant: true,
                });
            }
        } else if (age === null) {
            a.push({
                code: 'AGE_INCONNU',
                libelle: "Date de naissance de l'enfant absente : âge et niveau invérifiables",
                bloquant: true,
            });
        } else if (!ageCompatible2Bac(age)) {
            a.push({
                code: 'AGE_HORS_PLAGE',
                libelle: `Enfant de ${age} ans, hors de la plage admise pour une 2e année bac (${formaterPlageAge()})`,
                bloquant: true,
            });
        } else {
            a.push({
                code: 'NIVEAU_A_CONFIRMER',
                libelle: `Âge compatible (${age} ans) mais niveau non confirmé : lancer la vérification Massar`,
                bloquant: false,
            });
        }

        // Situation de l'adhérent vis-à-vis de la Fondation
        // if (!d.situationAdherent) {
        //     a.push({
        //         code: 'SITUATION_INCONNUE',
        //         libelle: "Situation de l'adhérent non renseignée",
        //         bloquant: false,
        //     });
        // } else if (d.situationAdherent !== 'SAINE') {
        //     a.push({
        //         code: 'SITUATION',
        //         libelle: 'Adhérent en situation irrégulière vis-à-vis de la Fondation',
        //         bloquant: true,
        //     });
        // }

        // Code Massar
        const massar = normaliserMassar(d.codeMassar);
        if (!MASSAR_OK.test(massar)) {
            a.push({
                code: 'MASSAR',
                libelle: 'Code Massar absent ou de format invalide',
                bloquant: true,
            });
        } else if ((occurrencesMassar.get(massar) ?? 0) > 1) {
            a.push({
                code: 'DOUBLON',
                libelle: 'Plusieurs demandes pour le même code Massar',
                bloquant: true,
            });
        }

        // RIB déposé auprès de la Fondation
        if (!RIB_OK.test(String(d.rib ?? '').replace(/\s/g, ''))) {
            a.push({
                code: 'RIB',
                libelle: 'RIB absent ou non conforme (24 chiffres attendus)',
                bloquant: true,
            });
        }

        // Facture : « فاتورة حديثة تفوق أو تساوي قيمتها 2000 درهم »
        if (d.montantFacture != null && d.montantFacture < CIRCULAIRE_PC.MONTANT_FACTURE_MIN) {
            a.push({
                code: 'FACTURE_MONTANT',
                libelle: `Facture inférieure à ${CIRCULAIRE_PC.MONTANT_FACTURE_MIN} Dhs`,
                bloquant: true,
            });
        }
        const dateFacture = parse(d.dateFacture);
        if (dateFacture && dateFacture < limiteFacture) {
            a.push({
                code: 'FACTURE_ANCIENNE',
                libelle: "Facture de plus de 12 mois : vérifier qu'elle est récente",
                bloquant: false,
            });
        }

        // Seule pièce exigée par la circulaire : la copie de la facture.
        if (!d.scanFacture) {
            a.push({
                code: 'PIECE_FACTURE',
                libelle: 'Copie de la facture non déposée',
                bloquant: true,
            });
        }
        // if (!d.scanAttestationScolarite) {
        //     a.push({
        //         code: 'PIECE_ATTESTATION',
        //         libelle: 'Attestation de scolarité non déposée',
        //         bloquant: true,
        //     });
        // }

        resultat.set(d.id, a);
    }

    return resultat;
}

/* ------------------------------------------------------------------ */
/* Classement                                                          */
/* ------------------------------------------------------------------ */

/**
 * Ordre de priorité entre adhérents, dans l'ordre de la circulaire :
 * 1. l'échelle administrative (la plus basse d'abord),
 * 2. l'ancienneté au ministère,
 * 3. l'âge de l'adhérent (le plus âgé d'abord).
 */
export function comparerAdherents(a: DemandeSubventionPc, b: DemandeSubventionPc): number {
    const ecart = echelleNum(a.echelle) - echelleNum(b.echelle);
    if (ecart !== 0) return ecart;

    const recA = parse(a.dateRecrutement)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const recB = parse(b.dateRecrutement)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    if (recA !== recB) return recA - recB;          // recruté le plus tôt = plus ancien

    const nesA = parse(a.dateNaissance)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const nesB = parse(b.dateNaissance)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    if (nesA !== nesB) return nesA - nesB;          // né le plus tôt = plus âgé

    return String(a.matricule ?? '').localeCompare(String(b.matricule ?? ''));
}

/**
 * Classement de la circulaire : un tour par rang d'enfant.
 * Tour 1 = l'enfant aîné de chaque adhérent, tour 2 = le deuxième, tour 3 = le troisième,
 * chaque tour suivant l'ordre de priorité des adhérents.
 *
 * @param enveloppe budget disponible en dirhams ; 0 = plafond inconnu, tout est « financé ».
 * @param niveauxVerifies niveaux confirmés via Massar au cours de la session.
 */
export function classerDemandes(
    demandes: DemandeSubventionPc[],
    enveloppe = 0,
    niveauxVerifies?: NiveauxVerifies
): Map<number, Classement> {
    const anomalies = controlerDemandes(demandes, niveauxVerifies);
    const classement = new Map<number, Classement>();

    const eligibles = demandes.filter(
        (d) => !(anomalies.get(d.id) ?? []).some((x) => x.bloquant)
    );

    // Regroupement par adhérent
    const groupes = new Map<string, DemandeSubventionPc[]>();
    eligibles.forEach((d) => {
        const cle = String(d.matricule ?? `id-${d.id}`);
        const liste = groupes.get(cle);
        if (liste) liste.push(d);
        else groupes.set(cle, [d]);
    });

    // Enfant aîné d'abord à l'intérieur de chaque fratrie, puis quota de 3
    groupes.forEach((liste) => {
        liste.sort((x, y) => {
            const nx = parse(x.dateNaissanceEnfant)?.getTime() ?? Number.MAX_SAFE_INTEGER;
            const ny = parse(y.dateNaissanceEnfant)?.getTime() ?? Number.MAX_SAFE_INTEGER;
            return nx - ny;
        });
        liste.slice(CIRCULAIRE_PC.ENFANTS_MAX).forEach((d) => {
            anomalies.get(d.id)?.push({
                code: 'QUOTA_ENFANTS',
                libelle: `Au-delà de ${CIRCULAIRE_PC.ENFANTS_MAX} enfants pour le même adhérent`,
                bloquant: true,
            });
        });
    });

    const ordre = [...groupes.values()].sort((g1, g2) => comparerAdherents(g1[0], g2[0]));
    const places = enveloppe > 0 ? placesDisponibles(enveloppe) : Number.POSITIVE_INFINITY;

    let rang = 0;
    for (let tour = 0; tour < CIRCULAIRE_PC.ENFANTS_MAX; tour++) {
        for (const groupe of ordre) {
            const d = groupe[tour];
            if (!d) continue;
            rang += 1;
            classement.set(d.id, {
                rang,
                rangEnfant: tour + 1,
                finance: rang <= places,
                anomalies: anomalies.get(d.id) ?? [],
                bloquante: false,
            });
        }
    }

    // Demandes écartées (anomalie bloquante ou quota dépassé)
    demandes.forEach((d) => {
        if (classement.has(d.id)) return;
        classement.set(d.id, {
            ...CLASSEMENT_VIDE,
            anomalies: anomalies.get(d.id) ?? [],
            bloquante: true,
        });
    });

    return classement;
}

/** Lecture sûre du classement d'une demande. */
export const lireClassement = (
    classement: Map<number, Classement>,
    id: number
): Classement => classement.get(id) ?? CLASSEMENT_VIDE;

/** Libellés des anomalies d'une demande, pour un export ou une infobulle. */
export const resumerAnomalies = (c: Classement) =>
    c.anomalies.map((a) => a.libelle).join(' ; ');

/** Vrai si le niveau de cette demande reste à confirmer. */
export const niveauAConfirmer = (c: Classement) =>
    c.anomalies.some((a) => a.code === 'NIVEAU_A_CONFIRMER');