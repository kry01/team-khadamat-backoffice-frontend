import { useEffect, useRef, type ReactNode } from "react";
import type { ChatStatus, UnansweredReason } from "../../model/chatbot";

export const STATUS_LABELS: Record<ChatStatus, string> = {
    ANSWERED: "Répondue",
    CLARIFICATION: "Clarification",
    SUGGESTED: "Suggestions",
    NO_MATCH: "Sans réponse",
    ESCALATED: "Numéro communiqué",
    GREETING: "Accueil",
};

export const REASON_LABELS: Record<UnansweredReason, string> = {
    NO_MATCH: "Aucune correspondance",
    ESCALATED: "Numéro communiqué",
};

export function StatusBadge({ status }: { status: ChatStatus }) {
    return <span className={`cb-badge cb-badge--${status.toLowerCase()}`}>{STATUS_LABELS[status]}</span>;
}

export function formatDateTime(value?: string | null) {
    if (!value) return "—";
    return new Date(value).toLocaleString("fr-MA", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

/** Date locale au format YYYY-MM-DD (toISOString décalerait d'un jour selon le fuseau). */
export function toIsoDate(d: Date) {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function daysAgo(days: number) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return toIsoDate(d);
}

/** Texte arabe : direction et police adaptées, détectées automatiquement. */
export function ArabicText({ children, className = "" }: { children: ReactNode; className?: string }) {
    return (
        <span dir="auto" className={`cb-ar ${className}`}>
      {children}
    </span>
    );
}

export function Pagination({
                               page,
                               totalPages,
                               totalElements,
                               onChange,
                           }: {
    page: number;
    totalPages: number;
    totalElements: number;
    onChange: (page: number) => void;
}) {
    if (totalPages <= 1) {
        return <p className="cb-pagination__count">{totalElements} résultat{totalElements > 1 ? "s" : ""}</p>;
    }
    return (
        <nav className="cb-pagination" aria-label="Pagination">
      <span className="cb-pagination__count">
        {totalElements} résultats · page {page + 1} sur {totalPages}
      </span>
            <button className="cb-btn cb-btn--ghost" disabled={page === 0} onClick={() => onChange(page - 1)}>
                Précédent
            </button>
            <button
                className="cb-btn cb-btn--ghost"
                disabled={page + 1 >= totalPages}
                onClick={() => onChange(page + 1)}
            >
                Suivant
            </button>
        </nav>
    );
}

export function Modal({
                          title,
                          onClose,
                          children,
                          wide = false,
                      }: {
    title: string;
    onClose: () => void;
    children: ReactNode;
    wide?: boolean;
}) {
    const dialogRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        document.addEventListener("keydown", onKey);
        dialogRef.current?.focus();
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <div className="cb-modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div
                ref={dialogRef}
                className={`cb-modal__dialog ${wide ? "cb-modal__dialog--wide" : ""}`}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                tabIndex={-1}
            >
                <header className="cb-modal__header">
                    <h2>{title}</h2>
                    <button className="cb-icon-btn" onClick={onClose} aria-label="Fermer">
                        ×
                    </button>
                </header>
                <div className="cb-modal__body">{children}</div>
            </div>
        </div>
    );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
    return (
        <div className="cb-empty">
            <p className="cb-empty__title">{title}</p>
            {children && <div className="cb-empty__text">{children}</div>}
        </div>
    );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
    return (
        <div className="cb-alert" role="alert">
            <span>{message}</span>
            {onRetry && (
                <button className="cb-btn cb-btn--ghost" onClick={onRetry}>
                    Réessayer
                </button>
            )}
        </div>
    );
}
