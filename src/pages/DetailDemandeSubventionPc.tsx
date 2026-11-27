import { useEffect, useState, type FC } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import "../css/subventionpc.css";
import "../css/mesdemandes.css";

import SubventionPcApi, { rescanner } from "../api/SubventionPcApi";
import { useAuth } from "../hooks/AuthContext";

/* ------------------------------------------------------------------ */
/* Types et constantes locales                                         */
/* Si ces éléments existent déjà dans ton projet, supprime-les ici et   */
/* importe-les depuis leur fichier d'origine.                          */
/* ------------------------------------------------------------------ */

type TypeDocument = "facture" | "attestation";

interface DemandeAdherent {
    id: number;
    numeroDossier: string;
    dernierStatut: string;
    dateCreation?: string;
    motif?: string;
    refOv?: string;
    prenomEnfant?: string;
    nomEnfant?: string;
    dateNaissanceEnfant?: string;
    codeMassar?: string;
    montant?: number | null;
    rib?: string;
    email?: string;
    telephone?: string;
    adresse?: string;
    scanFacture?: string | null;
    scanAttestationScolarite?: string | null;
}

// À ADAPTER : doit être exactement la valeur renvoyée par le back pour « Rejeté pour nouveau scan »
const STATUT_NOUVEAU_SCAN = "REJETE_POUR_RESCAN";

// À ADAPTER : remplace par ta vraie fonction de libellés si elle existe déjà
function libelleStatut(statut?: string): string {
    return statut ?? "—";
}

interface DocumentCharge {
    url: string;
    mime: string;
}

type EtatDocument = DocumentCharge | "chargement" | "absent" | "erreur";

// Mêmes règles qu'au dépôt de la demande
const TAILLE_MAX = 5 * 1024 * 1024; // 5 Mo
const TYPES_ACCEPTES = ["application/pdf", "image/jpeg", "image/png"];

function verifierFichier(fichier: File): string | null {
    if (!TYPES_ACCEPTES.includes(fichier.type)) {
        return "Formats acceptés : PDF, JPG ou PNG.";
    }
    if (fichier.size > TAILLE_MAX) {
        return "Le fichier dépasse 5 Mo.";
    }
    return null;
}

function formaterDate(valeur?: string): string {
    if (!valeur) return "—";
    const d = new Date(valeur);
    return isNaN(d.getTime()) ? valeur : d.toLocaleDateString("fr-FR");
}

const DetailDemandeSubventionPc: FC = () => {
    const { id } = useParams();
    const { state } = useLocation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const matricule = user?.matricule || state?.matricule;

    const retourListe = () => navigate("/mes-demandes", { state: { matricule } });

    const [chargement, setChargement] = useState(true);
    const [erreur, setErreur] = useState<string | null>(null);
    const [succes, setSucces] = useState<string | null>(null);
    const [demande, setDemande] = useState<DemandeAdherent | null>(null);
    // Incrémentée après un nouvel envoi de documents pour recharger la demande
    const [version, setVersion] = useState(0);
    const [documents, setDocuments] = useState<Record<TypeDocument, EtatDocument>>({
        facture: "chargement",
        attestation: "chargement",
    });

    // 1. La demande
    useEffect(() => {
        if (!matricule) {
            // Pas de route /login : la connexion est gérée par ProtectedRoute (App.jsx)
            navigate("/espace-personnel", { replace: true });
            return;
        }
        if (!id) return;
        let annule = false;
        SubventionPcApi.getDetailDemande(id)
            .then((data: DemandeAdherent) => !annule && setDemande(data))
            .catch(() => !annule && setErreur("Impossible de charger cette demande pour le moment."))
            .finally(() => !annule && setChargement(false));
        return () => {
            annule = true;
        };
    }, [id, matricule, navigate, version]);

    // 2. Les documents scannés, une fois la demande chargée
    useEffect(() => {
        if (!demande) return;
        let annule = false;
        const urls: string[] = [];
        setDocuments({ facture: "chargement", attestation: "chargement" });

        const charger = (type: TypeDocument, present: boolean) => {
            if (!present) {
                setDocuments((prev) => ({ ...prev, [type]: "absent" }));
                return;
            }
            SubventionPcApi.telechargerDocumentBlob(demande.id, type)
                .then((fichier) => {
                    if (annule) return;
                    const url = URL.createObjectURL(fichier);
                    urls.push(url);
                    setDocuments((prev) => ({ ...prev, [type]: { url, mime: fichier.type } }));
                })
                .catch(() => !annule && setDocuments((prev) => ({ ...prev, [type]: "erreur" })));
        };

        charger("facture", Boolean(demande.scanFacture));
        charger("attestation", Boolean(demande.scanAttestationScolarite));

        return () => {
            annule = true;
            urls.forEach((url) => URL.revokeObjectURL(url));
        };
    }, [demande]);

    const apresNouvelEnvoi = () => {
        setSucces("Vos nouveaux documents ont bien été envoyés. Votre demande reprend son traitement.");
        setVersion((v) => v + 1);
    };

    if (chargement) {
        return <p className="sp-info">Chargement de la demande…</p>;
    }

    if (!demande) {
        return (
            <section className="sp">
                <p className="sp-erreur">{erreur ?? "Cette demande est introuvable."}</p>
                <div className="sp-actions">
                    <button type="button" onClick={retourListe}>
                        Retour à mes demandes
                    </button>
                </div>
            </section>
        );
    }

    const enfant = `${demande.prenomEnfant ?? ""} ${demande.nomEnfant ?? ""}`.trim();
    const documentsARenvoyer = demande.dernierStatut === STATUT_NOUVEAU_SCAN;

    return (
        <section className="sp sp-detail">
            <h1>Demande n° {demande.numeroDossier}</h1>

            {succes && <p className="sp-succes">{succes}</p>}

            <section className="sp-bloc">
                <h2>Suivi</h2>
                <dl className="sp-recap">
                    <dt>Statut</dt>
                    <dd>
                        <span className="sp-statut">{libelleStatut(demande.dernierStatut)}</span>
                    </dd>
                    <dt>Date de dépôt</dt>
                    <dd>{formaterDate(demande.dateCreation)}</dd>
                    {demande.motif && (
                        <>
                            <dt>Motif</dt>
                            <dd>{demande.motif}</dd>
                        </>
                    )}
                    {demande.refOv && (
                        <>
                            <dt>Référence du virement</dt>
                            <dd>{demande.refOv}</dd>
                        </>
                    )}
                </dl>
            </section>

            {documentsARenvoyer && <RemplacerDocuments demandeId={demande.id} onEnvoye={apresNouvelEnvoi} />}

            <section className="sp-bloc">
                <h2>Enfant bénéficiaire</h2>
                <dl className="sp-recap">
                    <dt>Nom et prénom</dt>
                    <dd>{enfant || "—"}</dd>
                    <dt>Date de naissance</dt>
                    <dd>{formaterDate(demande.dateNaissanceEnfant)}</dd>
                    <dt>Code Massar</dt>
                    <dd>{demande.codeMassar || "—"}</dd>
                </dl>
            </section>

            <section className="sp-bloc">
                <h2>Versement et coordonnées</h2>
                <dl className="sp-recap">
                    <dt>Montant de la subvention</dt>
                    <dd>{demande.montant != null ? `${demande.montant} Dhs` : "—"}</dd>
                    <dt>RIB</dt>
                    <dd>{demande.rib || "—"}</dd>
                    <dt>E-mail</dt>
                    <dd>{demande.email || "—"}</dd>
                    <dt>Téléphone</dt>
                    <dd>{demande.telephone || "—"}</dd>
                    <dt>Adresse</dt>
                    <dd>{demande.adresse || "—"}</dd>
                </dl>
            </section>

            <section className="sp-bloc">
                <h2>Documents scannés</h2>
                <div className="sp-docs">
                    <ApercuDocument libelle="Facture d'achat" etat={documents.facture} />
                    <ApercuDocument libelle="Attestation de scolarité" etat={documents.attestation} />
                </div>
            </section>

            <div className="sp-actions">
                <button type="button" onClick={retourListe}>
                    Retour à mes demandes
                </button>
            </div>
        </section>
    );
};

const ChampFichier: FC<{
    id: string;
    libelle: string;
    fichier: File | null;
    onChange: (f: File | null) => void;
    onErreur: (message: string | null) => void;
}> = ({ id, libelle, fichier, onChange, onErreur }) => (
    <div className="sp-fichier">
        <label htmlFor={id}>{libelle}</label>
        <input
            id={id}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={(ev) => {
                const f = ev.target.files?.[0] ?? null;
                if (!f) return onChange(null);
                const probleme = verifierFichier(f);
                if (probleme) {
                    onErreur(`${libelle} : ${probleme}`);
                    ev.target.value = "";
                    return onChange(null);
                }
                onErreur(null);
                onChange(f);
            }}
        />
        {fichier && <span className="sp-aide">{fichier.name}</span>}
    </div>
);

/** Renvoi des pièces sur le même dossier, après un « Rejeté pour nouveau scan » du back-office. */
const RemplacerDocuments: FC<{ demandeId: number; onEnvoye: () => void }> = ({ demandeId, onEnvoye }) => {
    const [facture, setFacture] = useState<File | null>(null);
    const [attestation, setAttestation] = useState<File | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [envoi, setEnvoi] = useState(false);

    const envoyer = async () => {
        if (!facture && !attestation) return;
        setEnvoi(true);
        setMessage(null);
        try {
            await rescanner(demandeId, {
                facture: facture ?? undefined,
                attestationScolarite: attestation ?? undefined,
            });
            onEnvoye();
        } catch {
            setMessage("L'envoi a échoué. Réessayez dans quelques instants.");
        } finally {
            setEnvoi(false);
        }
    };

    return (
        <section className="sp-bloc">
            <h2>Documents à renvoyer</h2>
            <p className="sp-intro">
                Votre dossier a été renvoyé pour un nouveau scan : le motif est indiqué ci-dessus. Envoyez le ou
                les documents concernés, votre demande reprendra ensuite son traitement.
            </p>
            <ChampFichier
                id="rescan-facture"
                libelle="Facture d'achat"
                fichier={facture}
                onChange={setFacture}
                onErreur={setMessage}
            />
            <ChampFichier
                id="rescan-attestation"
                libelle="Attestation de scolarité"
                fichier={attestation}
                onChange={setAttestation}
                onErreur={setMessage}
            />
            <p className="sp-aide">PDF, JPG ou PNG — 5 Mo maximum par fichier.</p>
            {message && <p className="sp-erreur">{message}</p>}
            <div className="sp-actions">
                <button type="button" onClick={envoyer} disabled={envoi || (!facture && !attestation)}>
                    {envoi ? "Envoi en cours…" : "Envoyer les nouveaux documents"}
                </button>
            </div>
        </section>
    );
};

const ApercuDocument: FC<{ libelle: string; etat: EtatDocument }> = ({ libelle, etat }) => (
    <figure className="sp-doc">
        <figcaption>{libelle}</figcaption>
        {etat === "chargement" && <p className="sp-aide">Chargement du document…</p>}
        {etat === "absent" && <p className="sp-aide">Aucun document transmis.</p>}
        {etat === "erreur" && <p className="sp-erreur">Le document n'a pas pu être chargé.</p>}
        {typeof etat === "object" && (
            <>
                {etat.mime.startsWith("image/") ? (
                    <img src={etat.url} alt={libelle} className="sp-doc-apercu" />
                ) : (
                    <object
                        data={etat.url}
                        type={etat.mime || "application/pdf"}
                        title={libelle}
                        className="sp-doc-apercu"
                    >
                        <p className="sp-aide">Aperçu indisponible sur cet appareil.</p>
                    </object>
                )}
                <a href={etat.url} target="_blank" rel="noopener noreferrer">
                    Ouvrir dans un nouvel onglet
                </a>
            </>
        )}
    </figure>
);

export default DetailDemandeSubventionPc;
