export type ChatStatus =
    | "ANSWERED"
    | "CLARIFICATION"
    | "SUGGESTED"
    | "NO_MATCH"
    | "ESCALATED"
    | "GREETING";

export type UnansweredStatus = "PENDING" | "ANSWERED" | "IGNORED";
export type UnansweredReason = "NO_MATCH" | "ESCALATED";

export interface PageResponse<T> {
    content: T[];
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
}

export interface UnansweredQuestion {
    id: number;
    question: string;
    normalizedKey: string;
    category: string | null;
    occurrences: number;
    status: UnansweredStatus;
    reason: UnansweredReason;
    matricule: string | null;
    sessionId: string | null;
    responseText: string | null;
    answeredBy: string | null;
    faqEntryId: number | null;
    createdAt: string;
    lastAskedAt: string;
    answeredAt: string | null;
}

export interface ChatMessageLog {
    id: number;
    sessionId: string;
    matricule: string | null;
    question: string;
    answer: string | null;
    matchedQuestion: string | null;
    category: string | null;
    score: number;
    status: ChatStatus;
    sentToBackoffice: boolean;
    createdAt: string;
}

export interface FaqEntry {
    id: number;
    question: string;
    answer: string;
    category: string | null;
    active: boolean;
    createdBy: string | null;
    sourceUnansweredId: number | null;
    createdAt: string;
    updatedAt: string;
}

export interface LabelCount {
    label: string;
    count: number;
}

export interface ChatStats {
    from: string;
    to: string;
    totalQuestions: number;
    answered: number;
    clarification: number;
    suggested: number;
    noMatch: number;
    escalated: number;
    resolutionRate: number;
    distinctAdherents: number;
    conversations: number;
    pendingUnanswered: number;
    answeredByResponsable: number;
    faqEntriesAdded: number;
    daily: { date: string; total: number; answered: number; failed: number }[];
    topCategories: LabelCount[];
    topAdherents: LabelCount[];
    topUnanswered: { id: number; question: string; occurrences: number; reason: UnansweredReason }[];
}

export interface LogFilters {
    matricule?: string;
    sessionId?: string;
    status?: ChatStatus | "";
    search?: string;
    from?: string;
    to?: string;
}

export interface AnswerPayload {
    question: string;
    answer: string;
    category: string;
    addToFaq: boolean;
}

export interface FaqEntryPayload {
    question: string;
    answer: string;
    category: string;
    active?: boolean;
}