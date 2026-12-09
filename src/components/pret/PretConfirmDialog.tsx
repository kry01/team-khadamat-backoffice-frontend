import React from 'react';
import { PretModal } from './PretModal';

interface Props {
    open: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    kind?: 'danger' | 'warning' | 'info';
    pending?: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

export const PretConfirmDialog: React.FC<Props> = ({
    open,
    title,
    message,
    confirmLabel = 'Confirmer',
    kind = 'danger',
    pending = false,
    onCancel,
    onConfirm,
}) => {
    const btnClass = kind === 'danger' ? 'pret-btn danger' : kind === 'info' ? 'pret-btn navy' : 'pret-btn';

    return (
        <PretModal
            open={open}
            title={title}
            size="sm"
            onClose={() => !pending && onCancel()}
            footer={
                <>
                    <button
                        type="button"
                        className="pret-btn secondary"
                        disabled={pending}
                        onClick={onCancel}
                    >
                        Annuler
                    </button>
                    <button
                        type="button"
                        className={btnClass}
                        disabled={pending}
                        onClick={onConfirm}
                    >
                        {pending ? 'Traitement…' : confirmLabel}
                    </button>
                </>
            }
        >
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: '#153748' }}>{message}</p>
        </PretModal>
    );
};
