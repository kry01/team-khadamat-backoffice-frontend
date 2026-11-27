import { useEffect, useState } from "react";
import { chatbotAdminApi, errorMessage } from "../../api/chatbotAdminApi";
import type { ChatMessageLog } from "../../model/chatbot";
import { ArabicText, ErrorBanner, Modal, StatusBadge, formatDateTime } from "./ChatbotUi.tsx";

/** Fil complet d'une conversation adhérent ↔ chatbot. */
export default function ConversationModal({ sessionId, onClose }: { sessionId: string; onClose: () => void }) {
    const [messages, setMessages] = useState<ChatMessageLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        chatbotAdminApi
            .getLogs({ sessionId }, 0, 200, "asc")
            .then((p) => setMessages(p.content))
            .catch((e) => setError(errorMessage(e, "Impossible de charger la conversation.")))
            .finally(() => setLoading(false));
    }, [sessionId]);

    const matricule = messages.find((m) => m.matricule)?.matricule;

    return (
        <Modal title={matricule ? `Conversation de l'adhérent ${matricule}` : "Conversation"} onClose={onClose} wide>
            {loading && <p className="cb-muted">Chargement…</p>}
            {error && <ErrorBanner message={error} />}
            <ol className="cb-thread">
                {messages.map((m) => (
                    <li key={m.id} className="cb-thread__item">
                        <div className="cb-thread__meta">
                            <time>{formatDateTime(m.createdAt)}</time>
                            <StatusBadge status={m.status} />
                        </div>
                        <p className="cb-bubble cb-bubble--user">
                            <ArabicText>{m.question}</ArabicText>
                        </p>
                        <p className={`cb-bubble cb-bubble--bot ${m.status === "ESCALATED" ? "cb-bubble--escalated" : ""}`}>
                            <ArabicText>{m.answer}</ArabicText>
                        </p>
                    </li>
                ))}
            </ol>
        </Modal>
    );
}
