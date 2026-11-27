import axios, { AxiosError } from "axios";
import type {
    AnswerPayload,
    ChatMessageLog,
    ChatStats,
    FaqEntry,
    FaqEntryPayload,
    LogFilters,
    PageResponse,
    UnansweredQuestion,
    UnansweredStatus,
} from "../model/chatbot";

/**
 * Le chatbot vit dans auth-service, qui n'est pas forcément le service auquel
 * parle le reste du back-office. Renseignez son adresse dans le .env :
 *   VITE_CHATBOT_URL=http://localhost:8090
 * À défaut, on retombe sur VITE_API_URL en évitant le doublon /api/api.
 */
const CHATBOT_URL = (import.meta.env.VITE_CHATBOT_URL ?? "").replace(/\/$/, "");
const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

const ROOT = CHATBOT_URL
    ? `${CHATBOT_URL}/api`
    : API_URL.endsWith("/api")
        ? API_URL
        : `${API_URL}/api`;

const BASE = `${ROOT}/admin/chatbot`;

const http = axios.create();

http.interceptors.request.use((config) => {
    // Adapter au nom sous lequel le back-office stocke le jeton
    const token =
        localStorage.getItem("token") ??
        localStorage.getItem("jwt_token") ??
        localStorage.getItem("internal_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

/** Retire les filtres vides pour ne pas envoyer "status=" au serveur. */
function clean<T extends object>(params: T): Partial<T> {
    return Object.fromEntries(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""),
    ) as Partial<T>;
}

export function errorMessage(error: unknown, fallback: string): string {
    const e = error as AxiosError<{ message?: string }>;
    const serverMessage = e?.response?.data?.message;
    if (serverMessage && serverMessage !== "No message available") return serverMessage;
    if (e?.response?.status === 403) return "Accès refusé : ce compte n'a pas le rôle responsable.";
    if (e?.response?.status === 401) return "Session expirée : reconnectez-vous.";
    if (e?.code === "ERR_NETWORK")
        return `Serveur injoignable (${ROOT}) : vérifiez que auth-service est démarré.`;
    return fallback;
}

export const chatbotAdminApi = {
    getStats: (from?: string, to?: string) =>
        http.get<ChatStats>(`${BASE}/stats`, { params: clean({ from, to }) }).then((r) => r.data),

    getUnanswered: (status: UnansweredStatus, search = "", page = 0, size = 20) =>
        http
            .get<PageResponse<UnansweredQuestion>>(`${BASE}/unanswered`, {
                params: clean({ status, search, page, size }),
            })
            .then((r) => r.data),

    getPendingCount: () =>
        http.get<{ pending: number }>(`${BASE}/unanswered/count`).then((r) => r.data.pending),

    answer: (id: number, payload: AnswerPayload) =>
        http.post<UnansweredQuestion>(`${BASE}/unanswered/${id}/answer`, payload).then((r) => r.data),

    ignore: (id: number) =>
        http.post<UnansweredQuestion>(`${BASE}/unanswered/${id}/ignore`).then((r) => r.data),

    reopen: (id: number) =>
        http.post<UnansweredQuestion>(`${BASE}/unanswered/${id}/reopen`).then((r) => r.data),

    getLogs: (filters: LogFilters, page = 0, size = 20, direction: "asc" | "desc" = "desc") =>
        http
            .get<PageResponse<ChatMessageLog>>(`${BASE}/logs`, {
                params: clean({ ...filters, page, size, direction }),
            })
            .then((r) => r.data),

    async exportExcel(filters: LogFilters) {
        const response = await http.get<Blob>(`${BASE}/export`, {
            params: clean(filters),
            responseType: "blob",
        });
        const disposition = String(response.headers["content-disposition"] ?? "");
        const match = /filename="?([^";]+)"?/.exec(disposition);
        const fileName = match?.[1] ?? `chatbot_export_${new Date().toISOString().slice(0, 10)}.xlsx`;

        const url = URL.createObjectURL(response.data);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    },

    getFaqEntries: (search = "", page = 0, size = 20) =>
        http
            .get<PageResponse<FaqEntry>>(`${BASE}/faq-entries`, { params: clean({ search, page, size }) })
            .then((r) => r.data),

    createFaqEntry: (payload: FaqEntryPayload) =>
        http.post<FaqEntry>(`${BASE}/faq-entries`, payload).then((r) => r.data),

    updateFaqEntry: (id: number, payload: FaqEntryPayload) =>
        http.put<FaqEntry>(`${BASE}/faq-entries/${id}`, payload).then((r) => r.data),

    toggleFaqEntry: (id: number) =>
        http.patch<FaqEntry>(`${BASE}/faq-entries/${id}/toggle`).then((r) => r.data),

    deleteFaqEntry: (id: number) => http.delete(`${BASE}/faq-entries/${id}`),

    getCategories: () => http.get<string[]>(`${ROOT}/chatbot/categories`).then((r) => r.data),
};