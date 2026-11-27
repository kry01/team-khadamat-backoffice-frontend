import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useOutletContext } from "react-router-dom";
import { chatbotAdminApi } from "../../api/chatbotAdminApi";
import "../../style/chatbot-admin.css";

interface ChatbotLayoutContext {
    pendingCount: number;
    refreshPendingCount: () => void;
}

export function useChatbotLayout() {
    return useOutletContext<ChatbotLayoutContext>();
}

const REFRESH_MS = 60_000;

export default function ChatbotLayout() {
    const [pendingCount, setPendingCount] = useState(0);

    const refreshPendingCount = useCallback(() => {
        chatbotAdminApi
            .getPendingCount()
            .then(setPendingCount)
            .catch(() => undefined);
    }, []);

    useEffect(() => {
        refreshPendingCount();
        const timer = window.setInterval(refreshPendingCount, REFRESH_MS);
        return () => window.clearInterval(timer);
    }, [refreshPendingCount]);

    const tabClass = ({ isActive }: { isActive: boolean }) => `cb-tab ${isActive ? "cb-tab--active" : ""}`;

    return (
        <div className="cb-root">
            <header className="cb-header">
                <div>
                    <h1 className="cb-title">Assistant des prestations</h1>
                    <p className="cb-subtitle">Suivi des questions posées par les adhérents au chatbot</p>
                </div>
                <nav className="cb-tabs" aria-label="Sections du chatbot">
                    <NavLink to="." end className={tabClass}>
                        Tableau de bord
                    </NavLink>
                    <NavLink to="a-traiter" className={tabClass}>
                        À traiter
                        {pendingCount > 0 && <span className="cb-tab__count">{pendingCount}</span>}
                    </NavLink>
                    <NavLink to="historique" className={tabClass}>
                        Historique et export
                    </NavLink>
                    <NavLink to="reponses" className={tabClass}>
                        Réponses ajoutées
                    </NavLink>
                </nav>
            </header>
            <main className="cb-main">
                <Outlet context={{ pendingCount, refreshPendingCount } satisfies ChatbotLayoutContext} />
            </main>
        </div>
    );
}
