import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

type ToastKind = 'success' | 'danger' | 'warning' | 'info';

interface ToastItem {
    id: number;
    kind: ToastKind;
    title: string;
    message?: string;
}

interface ToastApi {
    success: (title: string, message?: string) => void;
    error: (title: string, message?: string) => void;
    warning: (title: string, message?: string) => void;
    info: (title: string, message?: string) => void;
}

const PretToastContext = createContext<ToastApi | null>(null);

export const PretToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [items, setItems] = useState<ToastItem[]>([]);

    const push = useCallback((kind: ToastKind, title: string, message?: string) => {
        const id = Date.now() + Math.floor(Math.random() * 10000);
        setItems((cur) => [...cur, { id, kind, title, message }]);
        window.setTimeout(() => {
            setItems((cur) => cur.filter((t) => t.id !== id));
        }, 4500);
    }, []);

    const dismiss = useCallback((id: number) => {
        setItems((cur) => cur.filter((t) => t.id !== id));
    }, []);

    const api = useMemo<ToastApi>(
        () => ({
            success: (title, message) => push('success', title, message),
            error: (title, message) => push('danger', title, message),
            warning: (title, message) => push('warning', title, message),
            info: (title, message) => push('info', title, message),
        }),
        [push]
    );

    return (
        <PretToastContext.Provider value={api}>
            {children}
            <div className="pret-toast-stack" aria-live="polite">
                {items.map((item) => (
                    <div key={item.id} className={`pret-toast ${item.kind}`}>
                        <div className="pret-toast-content">
                            <strong>{item.title}</strong>
                            {item.message && <p>{item.message}</p>}
                        </div>
                        <button
                            type="button"
                            className="pret-toast-close"
                            onClick={() => dismiss(item.id)}
                            aria-label="Fermer la notification"
                        >
                            ×
                        </button>
                    </div>
                ))}
            </div>
        </PretToastContext.Provider>
    );
};

export function usePretToast(): ToastApi {
    const ctx = useContext(PretToastContext);
    if (!ctx) throw new Error('usePretToast must be used within PretToastProvider');
    return ctx;
}
