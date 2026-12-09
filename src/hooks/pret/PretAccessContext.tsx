import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { pretRoleApi } from '../../api/pret/pretApi';
import type { PretMyAccess } from '../../model/pret/pretTypes';

interface PretAccessContextValue {
    access: PretMyAccess | null;
    loading: boolean;
    hasPermission: (code: string) => boolean;
    hasAnyPermission: (codes: string[]) => boolean;
    refreshAccess: () => Promise<void>;
}

const PretAccessContext = createContext<PretAccessContextValue | null>(null);

export const PretAccessProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [access, setAccess] = useState<PretMyAccess | null>(null);
    const [loading, setLoading] = useState(true);

    const refreshAccess = useCallback(async () => {
        try {
            const data = await pretRoleApi.myAccess();
            setAccess(data);
        } catch {
            setAccess(null);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refreshAccess();
    }, [refreshAccess]);

    const value = useMemo<PretAccessContextValue>(
        () => ({
            access,
            loading,
            hasPermission: (code: string) => Boolean(access?.permissions?.includes(code)),
            hasAnyPermission: (codes: string[]) =>
                Boolean(access?.permissions && codes.some((c) => access.permissions.includes(c))),
            refreshAccess,
        }),
        [access, loading, refreshAccess]
    );

    return <PretAccessContext.Provider value={value}>{children}</PretAccessContext.Provider>;
};

export function usePretAccess(): PretAccessContextValue {
    const ctx = useContext(PretAccessContext);
    if (!ctx) throw new Error('usePretAccess must be used inside PretAccessProvider');
    return ctx;
}

export const PretPermissionGuard: React.FC<{ permission: string; children: React.ReactNode }> = ({
    permission,
    children,
}) => {
    const { loading, hasPermission } = usePretAccess();

    if (loading) {
        return <div className="pret-panel">Vérification des autorisations…</div>;
    }

    if (!hasPermission(permission)) {
        return (
            <div className="pret-panel pret-stack" style={{ maxWidth: 560 }}>
                <h3 className="pret-panel-title">Accès restreint</h3>
                <p style={{ margin: 0, fontSize: 13.5, color: '#5C707C' }}>
                    Votre compte ne dispose pas des autorisations requises pour accéder à cette section.
                </p>
                <div>
                    <Link to="/backoffice/pret" className="pret-btn secondary">
                        ← Retour à la vue d’ensemble
                    </Link>
                </div>
            </div>
        );
    }

    return <>{children}</>;
};
