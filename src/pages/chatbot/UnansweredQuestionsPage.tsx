import { useCallback, useEffect, useState, type FormEvent } from "react";
import { chatbotAdminApi, errorMessage } from "../../api/chatbotAdminApi";
import type { PageResponse, UnansweredQuestion, UnansweredStatus } from "../../model/chatbot";
import {
    ArabicText,
    EmptyState,
    ErrorBanner,
    Pagination,
    REASON_LABELS,
    formatDateTime,
} from "../../components/chatbot/ChatbotUi";
import ConversationModal from "../../components/chatbot/ConversationModal";
import { useChatbotLayout } from "./ChatbotLayout";

const STATUS_TABS: { value: UnansweredStatus; label: string }[] = [
    { value: "PENDING", label: "En attente" },
    { value: "ANSWERED", label: "Répondues" },
    { value: "IGNORED", label: "Ignorées" },
];

const MAX_ANSWER = 4000;

export default function UnansweredQuestionsPage() {
    const { refreshPendingCount } = useChatbotLayout();
    const [status, setStatus] = useState<UnansweredStatus>("PENDING");
    const [search, setSearch] = useState("");
    const [appliedSearch, setAppliedSearch] = useState("");
    const [page, setPage] = useState(0);
    const [data, setData] = useState<PageResponse<UnansweredQuestion> | null>(null);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [categories, setCategories] = useState<string[]>([]);
    const [conversation, setConversation] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const load = useCallback(() => {
        setError("");
        chatbotAdminApi
            .getUnanswered(status, appliedSearch, page)
            .then((result) => {
                setData(result);
                setSelectedId((current) =>
                    result.content.some((q) => q.id === current) ? current : (result.content[0]?.id ?? null),
                );
            })
            .catch((e) => setError(errorMessage(e, "Impossible de charger les questions.")));
    }, [status, appliedSearch, page]);

    useEffect(load, [load]);

    useEffect(() => {
        chatbotAdminApi.getCategories().then(setCategories).catch(() => undefined);
    }, []);

    const selected = data?.content.find((q) => q.id === selectedId) ?? null;

    const afterAction = (message: string) => {
        setNotice(message);
        refreshPendingCount();
        load();
        window.setTimeout(() => setNotice(""), 4000);
    };

    return (
        <>
            <section className="cb-toolbar">
                <div className="cb-segmented" role="tablist">
                    {STATUS_TABS.map((t) => (
                        <button
                            key={t.value}
                            role="tab"
                            aria-selected={status === t.value}
                            className={`cb-segmented__item ${status === t.value ? "cb-segmented__item--on" : ""}`}
                            onClick={() => {
                                setStatus(t.value);
                                setPage(0);
                            }}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
                <form
                    className="cb-search cb-toolbar__end"
                    onSubmit={(e) => {
                        e.preventDefault();
                        setPage(0);
                        setAppliedSearch(search);
                    }}
                >
                    <input
                        type="search"
                        placeholder="Rechercher dans les questions"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        dir="auto"
                    />
                    <button className="cb-btn cb-btn--ghost" type="submit">
                        Rechercher
                    </button>
                </form>
            </section>

            {error && <ErrorBanner message={error} onRetry={load} />}
            {notice && (
                <p className="cb-notice" role="status">
                    {notice}
                </p>
            )}

            {data && data.content.length === 0 ? (
                <EmptyState title={status === "PENDING" ? "Aucune question en attente" : "Aucune question dans cette liste"}>
                    {status === "PENDING"
                        ? "Les questions auxquelles le chatbot ne sait pas répondre apparaîtront ici."
                        : "Changez de filtre ou de recherche."}
                </EmptyState>
            ) : (
                <div className="cb-inbox">
                    <div className="cb-inbox__list">
                        <ul>
                            {data?.content.map((q) => (
                                <li key={q.id}>
                                    <button
                                        className={`cb-inbox__row ${q.id === selectedId ? "cb-inbox__row--on" : ""}`}
                                        onClick={() => setSelectedId(q.id)}
                                    >
                    <span className="cb-inbox__occ" title="Nombre de fois où la question a été posée">
                      {q.occurrences}
                    </span>
                                        <span className="cb-inbox__body">
                      <ArabicText className="cb-inbox__question">{q.question}</ArabicText>
                      <span className="cb-inbox__meta">
                        <span className={q.reason === "ESCALATED" ? "cb-tag cb-tag--brick" : "cb-tag"}>
                          {REASON_LABELS[q.reason]}
                        </span>
                          {formatDateTime(q.lastAskedAt)}
                      </span>
                    </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                        {data && (
                            <Pagination
                                page={data.page}
                                totalPages={data.totalPages}
                                totalElements={data.totalElements}
                                onChange={setPage}
                            />
                        )}
                    </div>

                    <div className="cb-inbox__detail">
                        {selected ? (
                            <QuestionDetail
                                key={selected.id}
                                question={selected}
                                categories={categories}
                                onShowConversation={setConversation}
                                onDone={afterAction}
                                onError={setError}
                            />
                        ) : (
                            <p className="cb-muted">Sélectionnez une question.</p>
                        )}
                    </div>
                </div>
            )}

            {conversation && <ConversationModal sessionId={conversation} onClose={() => setConversation(null)} />}
        </>
    );
}

function QuestionDetail({
                            question,
                            categories,
                            onShowConversation,
                            onDone,
                            onError,
                        }: {
    question: UnansweredQuestion;
    categories: string[];
    onShowConversation: (sessionId: string) => void;
    onDone: (message: string) => void;
    onError: (message: string) => void;
}) {
    const [reformulated, setReformulated] = useState(question.question);
    const [answer, setAnswer] = useState(question.responseText ?? "");
    const [category, setCategory] = useState(question.category ?? "");
    const [addToFaq, setAddToFaq] = useState(true);
    const [saving, setSaving] = useState(false);

    const isPending = question.status === "PENDING";

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (!answer.trim()) return;
        setSaving(true);
        try {
            await chatbotAdminApi.answer(question.id, { question: reformulated, answer, category, addToFaq });
            onDone(
                addToFaq
                    ? "Réponse enregistrée. Le chatbot l'utilise dès maintenant."
                    : "Réponse enregistrée sans l'ajouter au chatbot.",
            );
        } catch (err) {
            onError(errorMessage(err, "L'enregistrement de la réponse a échoué."));
        } finally {
            setSaving(false);
        }
    };

    const run = async (action: () => Promise<unknown>, message: string) => {
        setSaving(true);
        try {
            await action();
            onDone(message);
        } catch (err) {
            onError(errorMessage(err, "L'action a échoué."));
        } finally {
            setSaving(false);
        }
    };

    return (
        <article>
            <header className="cb-detail__header">
                <ArabicText className="cb-detail__question">{question.question}</ArabicText>
                <dl className="cb-detail__facts">
                    <div>
                        <dt>Posée</dt>
                        <dd>{question.occurrences} fois</dd>
                    </div>
                    <div>
                        <dt>Dernier adhérent</dt>
                        <dd>{question.matricule ?? "Non identifié"}</dd>
                    </div>
                    <div>
                        <dt>Première demande</dt>
                        <dd>{formatDateTime(question.createdAt)}</dd>
                    </div>
                    {question.answeredBy && (
                        <div>
                            <dt>{question.status === "IGNORED" ? "Ignorée par" : "Répondue par"}</dt>
                            <dd>
                                {question.answeredBy}, {formatDateTime(question.answeredAt)}
                            </dd>
                        </div>
                    )}
                </dl>
                {question.sessionId && (
                    <button className="cb-link cb-link--button" onClick={() => onShowConversation(question.sessionId!)}>
                        Voir la conversation complète
                    </button>
                )}
            </header>

            {question.status === "IGNORED" ? (
                <div className="cb-detail__actions">
                    <button className="cb-btn cb-btn--primary" disabled={saving}
                            onClick={() => run(() => chatbotAdminApi.reopen(question.id), "Question remise en attente.")}>
                        Remettre en attente
                    </button>
                </div>
            ) : (
                <form className="cb-form" onSubmit={submit}>
                    <label className="cb-field">
                        Question telle qu'elle sera enregistrée
                        <input dir="auto" className="cb-ar" value={reformulated} maxLength={2000}
                               onChange={(e) => setReformulated(e.target.value)} />
                        <small className="cb-muted">Corrigez les fautes ou reformulez pour que d'autres adhérents la trouvent.</small>
                    </label>

                    <label className="cb-field">
                        Service
                        <input list="cb-categories" value={category} onChange={(e) => setCategory(e.target.value)} dir="auto" />
                        <datalist id="cb-categories">
                            {categories.map((c) => (
                                <option key={c} value={c} />
                            ))}
                        </datalist>
                    </label>

                    <label className="cb-field">
                        Réponse
                        <textarea dir="auto" className="cb-ar" rows={7} value={answer} maxLength={MAX_ANSWER} required
                                  onChange={(e) => setAnswer(e.target.value)} />
                        <small className="cb-muted">{answer.length} / {MAX_ANSWER}</small>
                    </label>

                    <label className="cb-check">
                        <input type="checkbox" checked={addToFaq} onChange={(e) => setAddToFaq(e.target.checked)} />
                        Ajouter cette question et sa réponse au chatbot
                    </label>

                    <div className="cb-detail__actions">
                        <button className="cb-btn cb-btn--primary" type="submit" disabled={saving || !answer.trim()}>
                            {saving ? "Enregistrement…" : isPending ? "Enregistrer la réponse" : "Mettre à jour la réponse"}
                        </button>
                        {isPending && (
                            <button type="button" className="cb-btn cb-btn--ghost" disabled={saving}
                                    onClick={() => run(() => chatbotAdminApi.ignore(question.id), "Question ignorée.")}>
                                Ignorer
                            </button>
                        )}
                    </div>
                </form>
            )}
        </article>
    );
}
