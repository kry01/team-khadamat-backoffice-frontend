import React, { useState } from 'react';

interface PretCollapsibleSectionProps {
    title: React.ReactNode;
    subtitle?: React.ReactNode;
    badge?: React.ReactNode;
    actions?: React.ReactNode;
    defaultOpen?: boolean;
    variant?: 'section' | 'card';
    children: React.ReactNode;
    style?: React.CSSProperties;
}

export const PretCollapsibleSection: React.FC<PretCollapsibleSectionProps> = ({
    title,
    subtitle,
    badge,
    actions,
    defaultOpen = true,
    variant = 'section',
    children,
    style,
}) => {
    const [open, setOpen] = useState(defaultOpen);

    return (
        <div
            className={`pret-collapse ${variant === 'card' ? 'pret-collapse-card' : 'pret-collapse-section'}${
                open ? ' is-open' : ' is-closed'
            }`}
            style={style}
        >
            <div className="pret-collapse-head">
                <button
                    type="button"
                    className="pret-collapse-trigger"
                    aria-expanded={open}
                    onClick={() => setOpen((prev) => !prev)}
                >
                    <span className={`pret-collapse-arrow${open ? ' open' : ''}`} aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="6 9 12 15 18 9" />
                        </svg>
                    </span>
                    <span className="pret-collapse-title-wrap">
                        <span className="pret-collapse-title">{title}</span>
                        {subtitle && <span className="pret-collapse-sub">{subtitle}</span>}
                    </span>
                    {badge && <span className="pret-collapse-badge">{badge}</span>}
                </button>
                {actions && (
                    <div className="pret-collapse-actions" onClick={(e) => e.stopPropagation()}>
                        {actions}
                    </div>
                )}
            </div>
            {open && <div className="pret-collapse-body">{children}</div>}
        </div>
    );
};
