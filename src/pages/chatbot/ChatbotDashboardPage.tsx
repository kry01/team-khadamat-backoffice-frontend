import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { chatbotAdminApi, errorMessage } from "../../api/chatbotAdminApi";
import type { ChatStats } from "../../model/chatbot";
import { ArabicText, ErrorBanner, REASON_LABELS, daysAgo, toIsoDate } from "../../components/chatbot/ChatbotUi";

const PRESETS = [
    { label: "7 jours", days: 6 },
    { label: "30 jours", days: 29 },
    { label: "90 jours", days: 89 },
];

export default function ChatbotDashboardPage() {
    const [from, setFrom] = useState(daysAgo(29));
    const [to, setTo] = useState(toIsoDate(new Date()));
    const [stats, setStats] = useState<ChatStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [exporting, setExporting] = useState(false);

    const load = useCallback(() => {
        setLoading(true);
        setError("");
        chatbotAdminApi
            .getStats(from, to)
            .then(setStats)
            .catch((e) => setError(errorMessage(e, "Impossible de charger les statistiques.")))
            .finally(() => setLoading(false));
    }, [from, to]);

    useEffect(load, [load]);

    const exportFile = async () => {
        setExporting(true);
        try {
            await chatbotAdminApi.exportExcel({ from, to });
        } catch (e) {
            setError(errorMessage(e, "L'export Excel a échoué."));
        } finally {
            setExporting(false);
        }
    };

    const failed = stats ? stats.totalQuestions - stats.answered : 0;

    return (
        <>
            <section className="cb-toolbar" aria-label="Période">
                <div className="cb-presets">
                    {PRESETS.map((p) => (
                        <button
                            key={p.label}
                            className={`cb-chip ${from === daysAgo(p.days) && to === toIsoDate(new Date()) ? "cb-chip--on" : ""}`}
                            onClick={() => {
                                setFrom(daysAgo(p.days));
                                setTo(toIsoDate(new Date()));
                            }}
                        >
                            {p.label}
                        </button>
                    ))}
                </div>
                <label className="cb-field cb-field--inline">
                    Du
                    <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
                </label>
                <label className="cb-field cb-field--inline">
                    au
                    <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
                </label>
                <button className="cb-btn cb-btn--primary cb-toolbar__end" onClick={exportFile} disabled={exporting}>
                    {exporting ? "Export en cours…" : "Télécharger le fichier Excel"}
                </button>
            </section>

            {error && <ErrorBanner message={error} onRetry={load} />}
            {loading && !stats && <p className="cb-muted">Chargement des statistiques…</p>}

            {stats && (
                <div className={loading ? "cb-dim" : ""}>
                    <section className="cb-summary">
                        <div className="cb-summary__lead">
                            <p className="cb-summary__rate">
                                {stats.resolutionRate.toLocaleString("fr-FR")}
                                <span>%</span>
                            </p>
                            <p className="cb-summary__caption">
                                des {stats.totalQuestions.toLocaleString("fr-FR")} questions ont reçu une réponse directe
                            </p>
                            <StatusBar stats={stats} />
                        </div>
                        <dl className="cb-summary__facts">
                            <Fact label="Adhérents ayant utilisé le chatbot" value={stats.distinctAdherents} />
                            <Fact label="Conversations" value={stats.conversations} />
                            <Fact label="Numéro du centre communiqué" value={stats.escalated} tone="brick" />
                            <Fact label="Questions en attente du responsable" value={stats.pendingUnanswered} tone="saffron" link="a-traiter" />
                            <Fact label="Réponses ajoutées sur la période" value={stats.faqEntriesAdded} />
                        </dl>
                    </section>

                    <section className="cb-panel">
                        <header className="cb-panel__header">
                            <h2>Questions par jour</h2>
                            <p className="cb-legend">
                                <span className="cb-legend__dot cb-legend__dot--ok" /> Répondues
                                <span className="cb-legend__dot cb-legend__dot--ko" /> Non résolues ({failed})
                            </p>
                        </header>
                        <DailyChart daily={stats.daily} />
                    </section>

                    <div className="cb-grid-2">
                        <section className="cb-panel">
                            <header className="cb-panel__header">
                                <h2>Questions les plus demandées sans réponse</h2>
                                <Link to="a-traiter" className="cb-link">
                                    Tout traiter
                                </Link>
                            </header>
                            {stats.topUnanswered.length === 0 ? (
                                <p className="cb-muted">Aucune question en attente.</p>
                            ) : (
                                <ul className="cb-rank">
                                    {stats.topUnanswered.map((q) => (
                                        <li key={q.id} className="cb-rank__item">
                                            <span className="cb-rank__count">{q.occurrences}×</span>
                                            <span className="cb-rank__label">
                        <ArabicText>{q.question}</ArabicText>
                        <small className="cb-muted">{REASON_LABELS[q.reason]}</small>
                      </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        <section className="cb-panel">
                            <header className="cb-panel__header">
                                <h2>Services les plus consultés</h2>
                            </header>
                            <BarList items={stats.topCategories} empty="Aucune catégorie reconnue sur la période." />
                        </section>
                    </div>

                    <section className="cb-panel">
                        <header className="cb-panel__header">
                            <h2>Adhérents les plus actifs</h2>
                            <p className="cb-muted">Cliquez sur un matricule pour voir ses questions et réponses.</p>
                        </header>
                        <BarList
                            items={stats.topAdherents}
                            empty="Aucun matricule enregistré sur la période."
                            linkTo={(label) => `historique?matricule=${encodeURIComponent(label)}&from=${from}&to=${to}`}
                        />
                    </section>
                </div>
            )}
        </>
    );
}

function Fact({ label, value, tone, link }: { label: string; value: number; tone?: "brick" | "saffron"; link?: string }) {
    const content = <dd className={`cb-fact__value ${tone ? `cb-fact__value--${tone}` : ""}`}>{value.toLocaleString("fr-FR")}</dd>;
    return (
        <div className="cb-fact">
            <dt>{link ? <Link to={link} className="cb-link">{label}</Link> : label}</dt>
            {content}
        </div>
    );
}

function StatusBar({ stats }: { stats: ChatStats }) {
    const parts = [
        { key: "answered", label: "Répondues", value: stats.answered },
        { key: "clarification", label: "Clarification", value: stats.clarification },
        { key: "suggested", label: "Suggestions", value: stats.suggested },
        { key: "no_match", label: "Sans réponse", value: stats.noMatch },
        { key: "escalated", label: "Numéro communiqué", value: stats.escalated },
    ];
    const total = stats.totalQuestions || 1;
    return (
        <div>
            <div className="cb-statusbar" role="img" aria-label="Répartition des questions par résultat">
                {parts.map((p) =>
                    p.value > 0 ? (
                        <span
                            key={p.key}
                            className={`cb-statusbar__seg cb-statusbar__seg--${p.key}`}
                            style={{ width: `${(p.value / total) * 100}%` }}
                            title={`${p.label} : ${p.value}`}
                        />
                    ) : null,
                )}
            </div>
            <ul className="cb-statusbar__legend">
                {parts.map((p) => (
                    <li key={p.key}>
                        <span className={`cb-legend__dot cb-statusbar__seg--${p.key}`} />
                        {p.label} <strong>{p.value}</strong>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function DailyChart({ daily }: { daily: ChatStats["daily"] }) {
    const max = Math.max(1, ...daily.map((d) => d.total));
    const labelEvery = Math.ceil(daily.length / 10);
    return (
        <div className="cb-daily-scroll">
            <div className="cb-daily" style={{ minWidth: `${Math.max(daily.length * 14, 300)}px` }}>
                {daily.map((d, i) => (
                    <div key={d.date} className="cb-daily__col" title={`${d.date} : ${d.answered} répondues, ${d.failed} non résolues`}>
                        <div className="cb-daily__bar">
                            <span className="cb-daily__ko" style={{ height: `${(d.failed / max) * 100}%` }} />
                            <span className="cb-daily__ok" style={{ height: `${(d.answered / max) * 100}%` }} />
                        </div>
                        <span className="cb-daily__label">{i % labelEvery === 0 ? d.date.slice(8, 10) + "/" + d.date.slice(5, 7) : ""}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function BarList({
                     items,
                     empty,
                     linkTo,
                 }: {
    items: { label: string; count: number }[];
    empty: string;
    linkTo?: (label: string) => string;
}) {
    if (items.length === 0) return <p className="cb-muted">{empty}</p>;
    const max = Math.max(...items.map((i) => i.count));
    return (
        <ul className="cb-bars">
            {items.map((item) => (
                <li key={item.label} className="cb-bars__row">
          <span className="cb-bars__label">
            {linkTo ? (
                <Link to={linkTo(item.label)} className="cb-link">
                    <ArabicText>{item.label}</ArabicText>
                </Link>
            ) : (
                <ArabicText>{item.label}</ArabicText>
            )}
          </span>
                    <span className="cb-bars__track">
            <span className="cb-bars__fill" style={{ width: `${(item.count / max) * 100}%` }} />
          </span>
                    <span className="cb-bars__count">{item.count}</span>
                </li>
            ))}
        </ul>
    );
}
