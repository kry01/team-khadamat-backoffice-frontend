import { useCallback, useEffect, useState, type FormEvent } from "react";
import { chatbotAdminApi, errorMessage } from "../../api/chatbotAdminApi";
import type { FaqEntry, FaqEntryPayload, PageResponse } from "../../model/chatbot";
import {
    ArabicText,
    EmptyState,
    ErrorBanner,
    Modal,
    Pagination,
    formatDateTime,
} from "../../components/chatbot/ChatbotUi";

export default function FaqEntriesPage() {
    const [search, setSearch] = useState("");
    const [appliedSearch, setAppliedSearch] = useState("");
    const [page, setPage] = useState(0);
    const [data, setData] = useState<PageResponse<FaqEntry> | null>(null);
    const [categories, setCategories] = useState<string[]>([]);
    const [editing, setEditing] = useState<FaqEntry | "new" | null>(null);
    const [error, setError] = useState("");

    const load = useCallback(() => {
        setError("");
        chatbotAdminApi
            .getFaqEntries(appliedSearch, page)
            .then(setData)
            .catch((e) => setError(errorMessage(e, "Impossible de charger les réponses.")));
    }, [appliedSearch, page]);

    useEffect(load, [load]);
    useEffect(() => {
        chatbotAdminApi.getCategories().then(setCategories).catch(() => undefined);
    }, []);

    const toggle = async (entry: FaqEntry) => {
        try {
            await chatbotAdminApi.toggleFaqEntry(entry.id);
            load();
        } catch (e) {
            setError(errorMessage(e, "La modification a échoué."));
        }
    };

    const remove = async (entry: FaqEntry) => {
        if (!window.confirm("Supprimer définitivement cette question du chatbot ?")) return;
        try {
            await chatbotAdminApi.deleteFaqEntry(entry.id);
            load();
        } catch (e) {
            setError(errorMessage(e, "La suppression a échoué."));
        }
    };

    return (
        <>
            <section className="cb-toolbar">
                <p className="cb-muted cb-toolbar__text">
                    Questions et réponses ajoutées par le centre de relation adhérent. Elles s'ajoutent à celles du fichier
                    Q-R_Prestations_2026.xlsx.
                </p>
                <form
                    className="cb-search"
                    onSubmit={(e) => {
                        e.preventDefault();
                        setPage(0);
                        setAppliedSearch(search);
                    }}
                >
                    <input type="search" placeholder="Rechercher" value={search} dir="auto"
                           onChange={(e) => setSearch(e.target.value)} />
                    <button className="cb-btn cb-btn--ghost" type="submit">Rechercher</button>
                </form>
                <button className="cb-btn cb-btn--primary" onClick={() => setEditing("new")}>
                    Ajouter une question
                </button>
            </section>

            {error && <ErrorBanner message={error} onRetry={load} />}

            {data && data.content.length === 0 ? (
                <EmptyState title="Aucune réponse ajoutée pour l'instant">
                    Répondez aux questions de l'onglet « À traiter » ou ajoutez une question directement.
                </EmptyState>
            ) : (
                <ul className="cb-faq">
                    {data?.content.map((entry) => (
                        <li key={entry.id} className={`cb-faq__item ${entry.active ? "" : "cb-faq__item--off"}`}>
                            <div className="cb-faq__content">
                                <ArabicText className="cb-faq__question">{entry.question}</ArabicText>
                                <ArabicText className="cb-faq__answer">{entry.answer}</ArabicText>
                                <p className="cb-faq__meta">
                                    {entry.category && <span className="cb-tag"><ArabicText>{entry.category}</ArabicText></span>}
                                    {entry.sourceUnansweredId && <span className="cb-tag cb-tag--saffron">Issue d'une question d'adhérent</span>}
                                    <span>
                    Modifiée le {formatDateTime(entry.updatedAt)}
                                        {entry.createdBy ? ` · ajoutée par ${entry.createdBy}` : ""}
                  </span>
                                </p>
                            </div>
                            <div className="cb-faq__actions">
                                <label className="cb-switch">
                                    <input type="checkbox" checked={entry.active} onChange={() => toggle(entry)} />
                                    <span>{entry.active ? "Utilisée par le chatbot" : "Désactivée"}</span>
                                </label>
                                <button className="cb-btn cb-btn--ghost" onClick={() => setEditing(entry)}>Modifier</button>
                                <button className="cb-btn cb-btn--danger" onClick={() => remove(entry)}>Supprimer</button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {data && (
                <Pagination page={data.page} totalPages={data.totalPages} totalElements={data.totalElements} onChange={setPage} />
            )}

            {editing && (
                <FaqEntryForm
                    entry={editing === "new" ? null : editing}
                    categories={categories}
                    onClose={() => setEditing(null)}
                    onSaved={() => {
                        setEditing(null);
                        load();
                    }}
                />
            )}
        </>
    );
}

function FaqEntryForm({
                          entry,
                          categories,
                          onClose,
                          onSaved,
                      }: {
    entry: FaqEntry | null;
    categories: string[];
    onClose: () => void;
    onSaved: () => void;
}) {
    const [form, setForm] = useState<FaqEntryPayload>({
        question: entry?.question ?? "",
        answer: entry?.answer ?? "",
        category: entry?.category ?? "",
        active: entry?.active ?? true,
    });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        try {
            if (entry) await chatbotAdminApi.updateFaqEntry(entry.id, form);
            else await chatbotAdminApi.createFaqEntry(form);
            onSaved();
        } catch (err) {
            setError(errorMessage(err, "L'enregistrement a échoué."));
            setSaving(false);
        }
    };

    return (
        <Modal title={entry ? "Modifier la question" : "Ajouter une question au chatbot"} onClose={onClose}>
            <form className="cb-form" onSubmit={submit}>
                {error && <ErrorBanner message={error} />}
                <label className="cb-field">
                    Question
                    <input dir="auto" className="cb-ar" required maxLength={2000} value={form.question}
                           onChange={(e) => setForm({ ...form, question: e.target.value })} />
                </label>
                <label className="cb-field">
                    Service
                    <input list="cb-faq-categories" dir="auto" value={form.category}
                           onChange={(e) => setForm({ ...form, category: e.target.value })} />
                    <datalist id="cb-faq-categories">
                        {categories.map((c) => <option key={c} value={c} />)}
                    </datalist>
                </label>
                <label className="cb-field">
                    Réponse
                    <textarea dir="auto" className="cb-ar" rows={8} required maxLength={4000} value={form.answer}
                              onChange={(e) => setForm({ ...form, answer: e.target.value })} />
                </label>
                <div className="cb-detail__actions">
                    <button className="cb-btn cb-btn--primary" type="submit" disabled={saving}>
                        {saving ? "Enregistrement…" : "Enregistrer"}
                    </button>
                    <button className="cb-btn cb-btn--ghost" type="button" onClick={onClose}>Annuler</button>
                </div>
            </form>
        </Modal>
    );
}
