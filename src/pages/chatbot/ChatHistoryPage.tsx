import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { chatbotAdminApi, errorMessage } from "../../api/chatbotAdminApi";
import type { ChatMessageLog, ChatStatus, LogFilters, PageResponse } from "../../model/chatbot";
import {
    ArabicText,
    EmptyState,
    ErrorBanner,
    Pagination,
    STATUS_LABELS,
    StatusBadge,
    daysAgo,
    formatDateTime,
    toIsoDate,
} from "../../components/chatbot/ChatbotUi";
import ConversationModal from "../../components/chatbot/ConversationModal";

const STATUSES = (Object.keys(STATUS_LABELS) as ChatStatus[]).filter((s) => s !== "GREETING");

export default function ChatHistoryPage() {
    const [params, setParams] = useSearchParams();

    const initial: LogFilters = {
        matricule: params.get("matricule") ?? "",
        status: (params.get("status") as ChatStatus) ?? "",
        search: params.get("search") ?? "",
        from: params.get("from") ?? daysAgo(29),
        to: params.get("to") ?? toIsoDate(new Date()),
    };

    const [draft, setDraft] = useState<LogFilters>(initial);
    const [filters, setFilters] = useState<LogFilters>(initial);
    const [page, setPage] = useState(0);
    const [data, setData] = useState<PageResponse<ChatMessageLog> | null>(null);
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState("");
    const [expanded, setExpanded] = useState<number | null>(null);
    const [conversation, setConversation] = useState<string | null>(null);

    const load = useCallback(() => {
        setLoading(true);
        setError("");
        chatbotAdminApi
            .getLogs(filters, page)
            .then(setData)
            .catch((e) => setError(errorMessage(e, "Impossible de charger l'historique.")))
            .finally(() => setLoading(false));
    }, [filters, page]);

    useEffect(load, [load]);

    const apply = (next: LogFilters) => {
        setFilters(next);
        setPage(0);
        setParams(
            Object.fromEntries(Object.entries(next).filter(([, v]) => v)) as Record<string, string>,
            { replace: true },
        );
    };

    const exportFile = async () => {
        setExporting(true);
        try {
            await chatbotAdminApi.exportExcel(filters);
        } catch (e) {
            setError(errorMessage(e, "L'export Excel a échoué."));
        } finally {
            setExporting(false);
        }
    };

    const set = (key: keyof LogFilters) => (e: { target: { value: string } }) =>
        setDraft((d) => ({ ...d, [key]: e.target.value }));

    return (
        <>
            <form
                className="cb-filters"
                onSubmit={(e) => {
                    e.preventDefault();
                    apply(draft);
                }}
            >
                <label className="cb-field">
                    Matricule
                    <input value={draft.matricule} onChange={set("matricule")} placeholder="Tous les adhérents" />
                </label>
                <label className="cb-field">
                    Résultat
                    <select value={draft.status} onChange={set("status")}>
                        <option value="">Tous</option>
                        {STATUSES.map((s) => (
                            <option key={s} value={s}>
                                {STATUS_LABELS[s]}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="cb-field">
                    Mot dans la question ou la réponse
                    <input value={draft.search} onChange={set("search")} dir="auto" />
                </label>
                <label className="cb-field">
                    Du
                    <input type="date" value={draft.from} onChange={set("from")} />
                </label>
                <label className="cb-field">
                    Au
                    <input type="date" value={draft.to} onChange={set("to")} />
                </label>
                <div className="cb-filters__actions">
                    <button className="cb-btn cb-btn--ghost" type="submit">
                        Filtrer
                    </button>
                    <button className="cb-btn cb-btn--primary" type="button" onClick={exportFile} disabled={exporting}>
                        {exporting ? "Export en cours…" : "Exporter en Excel"}
                    </button>
                </div>
            </form>
            <p className="cb-muted cb-hint">
                Le fichier Excel contient trois onglets : l'historique détaillé, une synthèse par matricule et les questions
                transmises au responsable. Il reprend les filtres ci-dessus.
            </p>

            {error && <ErrorBanner message={error} onRetry={load} />}

            {data && data.content.length === 0 ? (
                <EmptyState title="Aucune question pour ces filtres">Élargissez la période ou retirez le matricule.</EmptyState>
            ) : (
                <div className={`cb-table-wrap ${loading ? "cb-dim" : ""}`}>
                    <table className="cb-table">
                        <thead>
                        <tr>
                            <th>Date</th>
                            <th>Matricule</th>
                            <th>Question posée</th>
                            <th>Réponse donnée</th>
                            <th>Résultat</th>
                            <th>
                                <span className="cb-sr">Actions</span>
                            </th>
                        </tr>
                        </thead>
                        <tbody>
                        {data?.content.map((m) => {
                            const open = expanded === m.id;
                            return (
                                <tr key={m.id}>
                                    <td className="cb-nowrap">{formatDateTime(m.createdAt)}</td>
                                    <td>
                                        {m.matricule ? (
                                            <button className="cb-link cb-link--button" onClick={() => {
                                                const next = { ...filters, matricule: m.matricule! };
                                                setDraft(next);
                                                apply(next);
                                            }}>
                                                {m.matricule}
                                            </button>
                                        ) : (
                                            <span className="cb-muted">—</span>
                                        )}
                                    </td>
                                    <td className="cb-table__text">
                                        <ArabicText>{m.question}</ArabicText>
                                    </td>
                                    <td className="cb-table__text">
                                        <ArabicText className={open ? "" : "cb-clamp"}>{m.answer}</ArabicText>
                                        {m.answer && m.answer.length > 160 && (
                                            <button className="cb-link cb-link--button" onClick={() => setExpanded(open ? null : m.id)}>
                                                {open ? "Réduire" : "Lire la suite"}
                                            </button>
                                        )}
                                    </td>
                                    <td>
                                        <StatusBadge status={m.status} />
                                        {m.sentToBackoffice && <small className="cb-muted cb-block">Transmise au responsable</small>}
                                    </td>
                                    <td>
                                        <button className="cb-link cb-link--button" onClick={() => setConversation(m.sessionId)}>
                                            Conversation
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                        </tbody>
                    </table>
                </div>
            )}

            {data && (
                <Pagination page={data.page} totalPages={data.totalPages} totalElements={data.totalElements} onChange={setPage} />
            )}

            {conversation && <ConversationModal sessionId={conversation} onClose={() => setConversation(null)} />}
        </>
    );
}
