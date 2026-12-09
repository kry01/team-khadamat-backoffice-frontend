import React, { useEffect } from 'react';
import { PretIcon } from './PretIcon';

interface Props {
    open: boolean;
    title: string;
    subtitle?: string;
    size?: 'sm' | 'md' | 'lg';
    onClose: () => void;
    footer?: React.ReactNode;
    children: React.ReactNode;
}

export const PretModal: React.FC<Props> = ({
    open,
    title,
    subtitle,
    size = 'md',
    onClose,
    footer,
    children,
}) => {
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            className="pret-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className={`pret-modal-card size-${size}`}>
                <div className="pret-modal-header">
                    <div>
                        <h3>{title}</h3>
                        {subtitle && <p>{subtitle}</p>}
                    </div>
                    <button
                        type="button"
                        className="pret-modal-close"
                        onClick={onClose}
                        aria-label="Fermer"
                    >
                        <PretIcon name="close" />
                    </button>
                </div>
                <div className="pret-modal-body">{children}</div>
                {footer && <div className="pret-modal-footer">{footer}</div>}
            </div>
        </div>
    );
};
