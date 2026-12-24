import apiClient from '../api';
import type {
    BatchSendToDafResponse,
    BatchTransitionPayload,
    BatchTransitionResponse,
    BoDemandeDetail,
    BoDemandeFilterMetadata,
    BoDemandeListItem,
    CreatePretRolePayload,
    CreatePretUserPayload,
    CreatePretVersionPayload,
    ExecuteTransitionPayload,
    PretAdherentItem,
    PretMyAccess,
    PretPermissionItem,
    PretPositionAdherent,
    PretPrestationItem,
    PretReferentielCatalog,
    PretReferentielItem,
    PretRoleItem,
    PretSituationAdherent,
    PretTypePrestation,
    PretUserItem,
    PretVersionDetail,
    SavePretPrestationPayload,
    SavePretReferentielPayload,
    SavePretTypePayload,
    SavePretVersionFullPayload,
    UpdateNotaryPayload,
    UpdatePretReferentielPayload,
    UpdatePretRolePayload,
    UpdatePretUserPayload,
} from '../../model/pret/pretTypes';

export function extractPretError(err: unknown, fallback = 'Une erreur est survenue.'): string {
    const anyErr = err as { response?: { data?: { message?: string; error?: string } | string } };
    const data = anyErr?.response?.data;
    if (typeof data === 'string' && data.trim()) return data;
    if (data && typeof data === 'object') {
        if (data.message) return data.message;
        if (data.error) return data.error;
    }
    return fallback;
}

export const pretRoleApi = {
    myAccess: () => apiClient.get<PretMyAccess>('/pret/backoffice/me/access').then((r) => r.data),
    list: () => apiClient.get<PretRoleItem[]>('/pret/backoffice/roles').then((r) => r.data),
    listAssignable: () => apiClient.get<PretRoleItem[]>('/pret/backoffice/roles/assignable').then((r) => r.data),
    listPermissions: () =>
        apiClient.get<PretPermissionItem[]>('/pret/backoffice/roles/permissions').then((r) => r.data),
    create: (payload: CreatePretRolePayload) =>
        apiClient.post<PretRoleItem>('/pret/backoffice/roles', payload).then((r) => r.data),
    update: (id: number, payload: UpdatePretRolePayload) =>
        apiClient.put<PretRoleItem>(`/pret/backoffice/roles/${id}`, payload).then((r) => r.data),
    savePermissions: (id: number, permissions: string[]) =>
        apiClient
            .put<PretRoleItem>(`/pret/backoffice/roles/${id}/permissions`, { permissions })
            .then((r) => r.data),
    delete: (id: number) => apiClient.delete(`/pret/backoffice/roles/${id}`),
};

export const pretTypeApi = {
    list: () => apiClient.get<PretTypePrestation[]>('/pret/backoffice/types').then((r) => r.data),
    getById: (id: number) => apiClient.get<PretTypePrestation>(`/pret/backoffice/types/${id}`).then((r) => r.data),
    create: (payload: SavePretTypePayload) =>
        apiClient.post<PretTypePrestation>('/pret/backoffice/types', payload).then((r) => r.data),
    update: (id: number, payload: SavePretTypePayload) =>
        apiClient.put<PretTypePrestation>(`/pret/backoffice/types/${id}`, payload).then((r) => r.data),
    delete: (id: number) => apiClient.delete(`/pret/backoffice/types/${id}`),
};

export const pretPrestationApi = {
    list: () => apiClient.get<PretPrestationItem[]>('/pret/backoffice/prestations').then((r) => r.data),
    getById: (id: number) =>
        apiClient.get<PretPrestationItem>(`/pret/backoffice/prestations/${id}`).then((r) => r.data),
    create: (payload: SavePretPrestationPayload) =>
        apiClient.post<PretPrestationItem>('/pret/backoffice/prestations', payload).then((r) => r.data),
    update: (id: number, payload: SavePretPrestationPayload) =>
        apiClient.put<PretPrestationItem>(`/pret/backoffice/prestations/${id}`, payload).then((r) => r.data),
    toggleActive: (id: number) =>
        apiClient.put<PretPrestationItem>(`/pret/backoffice/prestations/${id}/toggle-active`).then((r) => r.data),
    delete: (id: number) => apiClient.delete(`/pret/backoffice/prestations/${id}`),
    createVersion: (prestationId: number, payload: CreatePretVersionPayload) =>
        apiClient
            .post<PretVersionDetail>(`/pret/backoffice/prestations/${prestationId}/versions`, payload)
            .then((r) => r.data),
    getVersionDetail: (versionId: number) =>
        apiClient.get<PretVersionDetail>(`/pret/backoffice/prestations/versions/${versionId}`).then((r) => r.data),
    saveVersionFull: (versionId: number, payload: SavePretVersionFullPayload) =>
        apiClient
            .put<PretVersionDetail>(`/pret/backoffice/prestations/versions/${versionId}`, payload)
            .then((r) => r.data),
    changeVersionStatus: (versionId: number, status: 'BROUILLON' | 'PUBLIEE' | 'CLOTUREE') =>
        apiClient
            .post<PretVersionDetail>(`/pret/backoffice/prestations/versions/${versionId}/status`, { status })
            .then((r) => r.data),
};

export const pretUserApi = {
    list: (q = '', status = 'all') =>
        apiClient
            .get<PretUserItem[]>('/pret/backoffice/users', { params: { q, status } })
            .then((r) => r.data),
    getById: (id: number) => apiClient.get<PretUserItem>(`/pret/backoffice/users/${id}`).then((r) => r.data),
    create: (payload: CreatePretUserPayload) =>
        apiClient.post<PretUserItem>('/pret/backoffice/users', payload).then((r) => r.data),
    update: (id: number, payload: UpdatePretUserPayload) =>
        apiClient.put<PretUserItem>(`/pret/backoffice/users/${id}`, payload).then((r) => r.data),
    activate: (id: number) =>
        apiClient.post<PretUserItem>(`/pret/backoffice/users/${id}/activate`).then((r) => r.data),
    deactivate: (id: number) =>
        apiClient.post<PretUserItem>(`/pret/backoffice/users/${id}/deactivate`).then((r) => r.data),
    resetPassword: (id: number, nouveauPassword: string) =>
        apiClient
            .post<PretUserItem>(`/pret/backoffice/users/${id}/reset-password`, { nouveauPassword })
            .then((r) => r.data),
};

export const pretAdherentApi = {
    list: () => apiClient.get<PretAdherentItem[]>('/adherents').then((r) => r.data),
    listPositions: () => apiClient.get<PretPositionAdherent[]>('/adherents/positions').then((r) => r.data),
    listSituations: () => apiClient.get<PretSituationAdherent[]>('/adherents/situations').then((r) => r.data),
    getById: (id: number) => apiClient.get<PretAdherentItem>(`/adherents/${id}`).then((r) => r.data),
    create: (payload: PretAdherentItem) =>
        apiClient.post<PretAdherentItem>('/adherents', payload).then((r) => r.data),
    update: (id: number, payload: PretAdherentItem) =>
        apiClient.put<PretAdherentItem>(`/adherents/${id}`, payload).then((r) => r.data),
    delete: (id: number) => apiClient.delete(`/adherents/${id}`),
};

export const pretReferentielApi = {
    getCatalog: () =>
        apiClient.get<PretReferentielCatalog>('/pret/backoffice/referentiels').then((r) => r.data),
    listStructures: () =>
        apiClient.get<PretReferentielItem[]>('/pret/backoffice/referentiels/structures').then((r) => r.data),
    create: (payload: SavePretReferentielPayload) =>
        apiClient.post<PretReferentielItem>('/pret/backoffice/referentiels', payload).then((r) => r.data),
    update: (id: number, payload: UpdatePretReferentielPayload) =>
        apiClient.put<PretReferentielItem>(`/pret/backoffice/referentiels/${id}`, payload).then((r) => r.data),
    delete: (id: number) => apiClient.delete(`/pret/backoffice/referentiels/${id}`),
};

export const pretDemandeApi = {
    getFilters: () =>
        apiClient.get<BoDemandeFilterMetadata>('/pret/backoffice/demandes/filters').then((r) => r.data),
    list: (q = '', status = 'all', prestationId?: number | null, year?: number | null) =>
        apiClient
            .get<BoDemandeListItem[]>('/pret/backoffice/demandes', {
                params: {
                    q,
                    status,
                    ...(prestationId != null ? { prestationId } : {}),
                    ...(year != null ? { year } : {}),
                },
            })
            .then((r) => r.data),
    exportAll: (q = '', status = 'all', prestationId?: number | null, year?: number | null) =>
        apiClient
            .get<Record<string, unknown>[]>('/pret/backoffice/demandes/export', {
                params: {
                    q,
                    status,
                    ...(prestationId != null ? { prestationId } : {}),
                    ...(year != null ? { year } : {}),
                },
            })
            .then((r) => r.data),
    batchSendToDaf: (demandeIds: number[], comment?: string) =>
        apiClient
            .post<BatchSendToDafResponse>('/pret/backoffice/demandes/batch-send-daf', { demandeIds, comment })
            .then((r) => r.data),
    batchTransition: (payload: BatchTransitionPayload) =>
        apiClient
            .post<BatchTransitionResponse>('/pret/backoffice/demandes/batch-transition', payload)
            .then((r) => r.data),
    getById: (id: number) =>
        apiClient.get<BoDemandeDetail>(`/pret/backoffice/demandes/${id}`).then((r) => r.data),
    executeTransition: (id: number, payload: ExecuteTransitionPayload) =>
        apiClient
            .post<BoDemandeDetail>(`/pret/backoffice/demandes/${id}/transition`, payload)
            .then((r) => r.data),
    updateNotary: (id: number, payload: UpdateNotaryPayload) =>
        apiClient
            .put<BoDemandeDetail>(`/pret/backoffice/demandes/${id}/notary`, payload)
            .then((r) => r.data),
    downloadFile: async (fileId: number, fileName?: string) => {
        const res = await apiClient.get(`/pret/backoffice/demandes/files/${fileId}`, { responseType: 'blob' });
        const headerType = res.headers?.['content-type'] || res.data?.type || '';
        const mimeType =
            headerType && headerType !== 'application/octet-stream'
                ? headerType
                : fileName?.toLowerCase().endsWith('.pdf')
                ? 'application/pdf'
                : headerType || 'application/pdf';
        const blob = new Blob([res.data], { type: mimeType });
        const blobUrl = window.URL.createObjectURL(blob);
        const win = window.open(blobUrl, '_blank', 'noopener,noreferrer');
        if (!win) {
            const a = document.createElement('a');
            a.href = blobUrl;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            document.body.appendChild(a);
            a.click();
            a.remove();
        }
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
    },
};
