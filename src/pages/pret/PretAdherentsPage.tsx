import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { extractPretError, pretAdherentApi, pretReferentielApi } from '../../api/pret/pretApi';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretModal } from '../../components/pret/PretModal';
import { usePretToast } from '../../components/pret/PretToast';
import { parseNonNegativeInt, preventNegativeKeyDown } from '../../components/pret/pretInputUtils';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type { PretAdherentItem, PretReferentielItem } from '../../model/pret/pretTypes';

const EMPTY_ADHERENT: PretAdherentItem = {
    matricule: undefined,
    nom_adherent: '',
    prenom_adherent: '',
    nom_prenom_adherent: '',
    cin: '',
    email: '',
    gsm: '',
    rib: '',
    type: 'FONCTIONNAIRE',
    direction: '',
    service: '',
    ville: '',
    region: '',
    adresse: '',
    genre: 'M',
    situation_famille: 'C',
    echelle: 10,
    echelon: 1,
    grade: '',
    date_naissance: '',
    date_adhesion: '',
};

const PretAdherentsPage: React.FC = () => {
    const { hasPermission } = usePretAccess();
    const toast = usePretToast();
    const canWrite = hasPermission('members:write');

    const [adherents, setAdherents] = useState<PretAdherentItem[]>([]);
    const [echelles, setEchelles] = useState<PretReferentielItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [search, setSearch] = useState('');

    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<PretAdherentItem | null>(null);
    const [form, setForm] = useState<PretAdherentItem>(EMPTY_ADHERENT);
    const [detailTarget, setDetailTarget] = useState<PretAdherentItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<PretAdherentItem | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const list = await pretAdherentApi.list();
            setAdherents(list);
        } catch (err) {
            toast.error('Chargement impossible', extractPretError(err));
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        load();
        pretReferentielApi
            .getCatalog()
            .then((cat) => setEchelles((cat.echelles || []).filter((e) => e.active)))
            .catch(() => {});
    }, [load]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return adherents;
        return adherents.filter((a) =>
            [
                a.matricule != null ? String(a.matricule) : '',
                a.nom_adherent || '',
                a.prenom_adherent || '',
                a.nom_prenom_adherent || '',
                a.cin || '',
                a.email || '',
                a.direction || '',
                a.ville || '',
            ].some((val) => val.toLowerCase().includes(q))
        );
    }, [adherents, search]);

    const openCreate = () => {
        setEditing(null);
        setForm(EMPTY_ADHERENT);
        setModalOpen(true);
    };

    const openEdit = (item: PretAdherentItem) => {
        setEditing(item);
        setForm({
            ...EMPTY_ADHERENT,
            ...item,
            date_naissance: item.date_naissance || '',
            date_adhesion: item.date_adhesion || '',
        });
        setModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        try {
            const fullName =
                `${form.nom_adherent || ''} ${form.prenom_adherent || ''}`.trim() ||
                form.nom_prenom_adherent ||
                '';
            const payload: PretAdherentItem = {
                ...form,
                nom_prenom_adherent: fullName,
                date_naissance: form.date_naissance || null,
                date_adhesion: form.date_adhesion || null,
            };

            if (editing?.id) {
                const updated = await pretAdherentApi.update(editing.id, payload);
                toast.success(
                    'Adhérent mis à jour',
                    `La fiche de ${updated.nom_prenom_adherent || updated.matricule} a été mise à jour avec succès.`
                );
            } else {
                const created = await pretAdherentApi.create(payload);
                toast.success(
                    'Adhérent créé avec succès',
                    `L’adhérent matricule ${created.matricule} a été enregistré et synchronisé sur le portail.`
                );
            }
            setModalOpen(false);
            await load();
        } catch (err) {
            toast.error('Enregistrement impossible', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget?.id || saving) return;
        setSaving(true);
        try {
            await pretAdherentApi.delete(deleteTarget.id);
            toast.info('Adhérent supprimé', `L’adhérent ${deleteTarget.matricule} a été supprimé.`);
            setDeleteTarget(null);
            await load();
        } catch (err) {
            toast.error('Suppression impossible', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <h2>Référentiel des Adhérents</h2>
                    <p>
                        Consultez, créez et mettez à jour les fiches adhérents ; les informations du profil sont
                        automatiquement actualisées sur le portail adhérent.
                    </p>
                </div>
                {canWrite && (
                    <button type="button" className="pret-btn" onClick={openCreate}>
                        <PretIcon name="plus" size={15} /> Créer un adhérent
                    </button>
                )}
            </div>

            <div className="pret-table-wrap">
                <div className="pret-toolbar">
                    <div className="pret-field" style={{ flex: '1 1 280px' }}>
                        <label>Rechercher un adhérent</label>
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Matricule, nom, CIN, e-mail, direction ou ville…"
                        />
                    </div>
                    <button type="button" className="pret-btn secondary" onClick={load} disabled={loading}>
                        Actualiser
                    </button>
                </div>

                <div className="pret-table-scroll">
                    <table className="pret-table">
                        <thead>
                            <tr>
                                <th>Matricule</th>
                                <th>Nom & Prénom</th>
                                <th>Type / Échelle</th>
                                <th>Direction & Ville</th>
                                <th>Contact & RIB</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <div className="pret-empty">
                                            <strong>
                                                {loading ? 'Chargement des adhérents…' : 'Aucun adhérent trouvé'}
                                            </strong>
                                            Cliquez sur « Créer un adhérent » pour ajouter une fiche.
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filtered.map((a) => (
                                    <tr key={a.id ?? a.matricule}>
                                        <td>
                                            <span className="pret-code">{a.matricule ?? '—'}</span>
                                            {a.cin && <span className="pret-sub">CIN : {a.cin}</span>}
                                        </td>
                                        <td>
                                            <strong>
                                                {a.nom_prenom_adherent ||
                                                    `${a.nom_adherent || ''} ${a.prenom_adherent || ''}`.trim() ||
                                                    '—'}
                                            </strong>
                                            <span className="pret-sub">
                                                {a.genre === 'F' ? 'Féminin' : a.genre === 'M' ? 'Masculin' : '—'} ·{' '}
                                                {a.situation_famille || '—'}
                                            </span>
                                        </td>
                                        <td>
                                            <span className="pret-badge">{a.type || 'Actif'}</span>
                                            {a.echelle != null && (
                                                <span className="pret-sub">
                                                    Échelle {a.echelle}
                                                    {a.echelon != null ? ` · Éch. ${a.echelon}` : ''}
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            {a.direction || '—'}
                                            <span className="pret-sub">{a.ville || a.region || '—'}</span>
                                        </td>
                                        <td>
                                            {a.email || '—'}
                                            <span className="pret-sub">
                                                {a.gsm || '—'} {a.rib ? `· RIB OK` : '· Sans RIB'}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="pret-actions">
                                                <button
                                                    type="button"
                                                    className="pret-btn small secondary"
                                                    onClick={() => setDetailTarget(a)}
                                                >
                                                    Fiche
                                                </button>
                                                {canWrite && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            className="pret-btn small secondary"
                                                            onClick={() => openEdit(a)}
                                                        >
                                                            <PretIcon name="edit" size={13} /> Modifier
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="pret-btn small ghost"
                                                            onClick={() => setDeleteTarget(a)}
                                                        >
                                                            <PretIcon name="trash" size={13} />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MODAL: CREATE / EDIT ADHERENT */}
            <PretModal
                open={modalOpen}
                title={editing ? `Modifier l’adhérent — ${editing.matricule}` : 'Créer une fiche adhérent'}
                subtitle="Les informations de profil sont synchronisées automatiquement sur le portail adhérent."
                size="lg"
                onClose={() => !saving && setModalOpen(false)}
                footer={
                    <>
                        <button
                            type="button"
                            className="pret-btn secondary"
                            disabled={saving}
                            onClick={() => setModalOpen(false)}
                        >
                            Annuler
                        </button>
                        <button type="submit" form="pret-adherent-form" className="pret-btn" disabled={saving}>
                            <PretIcon name="check" size={15} />{' '}
                            {saving ? 'Enregistrement…' : editing ? 'Enregistrer' : 'Créer l’adhérent'}
                        </button>
                    </>
                }
            >
                <form id="pret-adherent-form" onSubmit={handleSubmit}>
                    <div className="pret-formgrid">
                        <div className="pret-field">
                            <label>Matricule (PPR) *</label>
                            <input
                                type="number"
                                min={1}
                                value={form.matricule ?? ''}
                                onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        matricule: parseNonNegativeInt(e.target.value, 1) ?? undefined,
                                    })
                                }
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>CIN</label>
                            <input
                                value={form.cin || ''}
                                onChange={(e) => setForm({ ...form, cin: e.target.value.toUpperCase() })}
                                placeholder="ex: AB123456"
                            />
                        </div>
                        <div className="pret-field">
                            <label>Nom *</label>
                            <input
                                value={form.nom_adherent || ''}
                                onChange={(e) => setForm({ ...form, nom_adherent: e.target.value })}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Prénom *</label>
                            <input
                                value={form.prenom_adherent || ''}
                                onChange={(e) => setForm({ ...form, prenom_adherent: e.target.value })}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>E-mail *</label>
                            <input
                                type="email"
                                value={form.email || ''}
                                onChange={(e) => setForm({ ...form, email: e.target.value })}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Téléphone (GSM)</label>
                            <input
                                value={form.gsm || ''}
                                onChange={(e) => setForm({ ...form, gsm: e.target.value })}
                                placeholder="0600000000"
                            />
                        </div>
                        <div className="pret-field">
                            <label>Type d’adhérent</label>
                            <select
                                value={form.type || 'FONCTIONNAIRE'}
                                onChange={(e) => setForm({ ...form, type: e.target.value })}
                            >
                                <option value="FONCTIONNAIRE">Actif (FONCTIONNAIRE)</option>
                                <option value="Ret">Retraité (Ret)</option>
                            </select>
                        </div>
                        <div className="pret-field">
                            <label>Direction</label>
                            <input
                                value={form.direction || ''}
                                onChange={(e) => setForm({ ...form, direction: e.target.value })}
                                placeholder="ex: Direction du Budget"
                            />
                        </div>
                        <div className="pret-field">
                            <label>Échelle</label>
                            <select
                                value={form.echelle ?? ''}
                                onChange={(e) =>
                                    setForm({ ...form, echelle: e.target.value ? Number(e.target.value) : null })
                                }
                            >
                                <option value="">— Sélectionner une échelle —</option>
                                {(echelles.length > 0
                                    ? echelles.map((ech) => ({ code: ech.code, label: ech.label }))
                                    : [
                                          ...Array.from({ length: 11 }, (_, i) => ({
                                              code: String(i + 1),
                                              label: `Échelle ${i + 1}`,
                                          })),
                                          { code: '12', label: 'Hors échelle (HE)' },
                                      ]
                                ).map((opt) => (
                                    <option key={opt.code} value={opt.code}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="pret-field">
                            <label>Échelon</label>
                            <input
                                type="number"
                                min={1}
                                max={15}
                                value={form.echelon ?? ''}
                                onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                onChange={(e) =>
                                    setForm({ ...form, echelon: parseNonNegativeInt(e.target.value, 1) })
                                }
                            />
                        </div>
                        <div className="pret-field">
                            <label>Genre</label>
                            <select
                                value={form.genre || 'M'}
                                onChange={(e) => setForm({ ...form, genre: e.target.value })}
                            >
                                <option value="M">Masculin (M)</option>
                                <option value="F">Féminin (F)</option>
                            </select>
                        </div>
                        <div className="pret-field">
                            <label>Situation familiale</label>
                            <select
                                value={form.situation_famille || 'C'}
                                onChange={(e) => setForm({ ...form, situation_famille: e.target.value })}
                            >
                                <option value="C">Célibataire (C)</option>
                                <option value="M">Marié(e) (M)</option>
                                <option value="D">Divorcé(e) (D)</option>
                                <option value="V">Veuf / Veuve (V)</option>
                            </select>
                        </div>
                        <div className="pret-field">
                            <label>Ville</label>
                            <input
                                value={form.ville || ''}
                                onChange={(e) => setForm({ ...form, ville: e.target.value })}
                                placeholder="Rabat"
                            />
                        </div>
                        <div className="pret-field">
                            <label>Région</label>
                            <input
                                value={form.region || ''}
                                onChange={(e) => setForm({ ...form, region: e.target.value })}
                                placeholder="Rabat-Salé-Kénitra"
                            />
                        </div>
                        <div className="pret-field">
                            <label>Date de naissance</label>
                            <input
                                type="date"
                                value={form.date_naissance || ''}
                                onChange={(e) => setForm({ ...form, date_naissance: e.target.value })}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Date d’adhésion</label>
                            <input
                                type="date"
                                value={form.date_adhesion || ''}
                                onChange={(e) => setForm({ ...form, date_adhesion: e.target.value })}
                            />
                        </div>
                        <div className="pret-field full">
                            <label>RIB (24 chiffres)</label>
                            <input
                                value={form.rib || ''}
                                onChange={(e) => setForm({ ...form, rib: e.target.value })}
                                maxLength={24}
                                placeholder="000000000000000000000000"
                            />
                        </div>
                        <div className="pret-field full">
                            <label>Adresse</label>
                            <input
                                value={form.adresse || ''}
                                onChange={(e) => setForm({ ...form, adresse: e.target.value })}
                            />
                        </div>
                    </div>
                </form>
            </PretModal>

            {/* MODAL: DETAIL ADHERENT */}
            <PretModal
                open={Boolean(detailTarget)}
                title={`Fiche Adhérent — ${detailTarget?.nom_prenom_adherent || detailTarget?.matricule || ''}`}
                size="md"
                onClose={() => setDetailTarget(null)}
                footer={
                    <button type="button" className="pret-btn secondary" onClick={() => setDetailTarget(null)}>
                        Fermer
                    </button>
                }
            >
                {detailTarget && (
                    <div className="pret-datalist">
                        <div>
                            <span>Matricule</span>
                            <strong>{detailTarget.matricule ?? '—'}</strong>
                        </div>
                        <div>
                            <span>CIN</span>
                            <strong>{detailTarget.cin || '—'}</strong>
                        </div>
                        <div>
                            <span>Nom complet</span>
                            <strong>{detailTarget.nom_prenom_adherent || '—'}</strong>
                        </div>
                        <div>
                            <span>Type / Échelle / Échelon</span>
                            <strong>
                                {detailTarget.type || '—'} · Échelle {detailTarget.echelle ?? '—'} · Échelon{' '}
                                {detailTarget.echelon ?? '—'}
                            </strong>
                        </div>
                        <div>
                            <span>Direction</span>
                            <strong>{detailTarget.direction || '—'}</strong>
                        </div>
                        <div>
                            <span>E-mail</span>
                            <strong>{detailTarget.email || '—'}</strong>
                        </div>
                        <div>
                            <span>GSM</span>
                            <strong>{detailTarget.gsm || '—'}</strong>
                        </div>
                        <div>
                            <span>RIB</span>
                            <strong>{detailTarget.rib || '—'}</strong>
                        </div>
                        <div>
                            <span>Ville / Région</span>
                            <strong>
                                {detailTarget.ville || '—'} / {detailTarget.region || '—'}
                            </strong>
                        </div>
                        <div>
                            <span>Adresse</span>
                            <strong>{detailTarget.adresse || '—'}</strong>
                        </div>
                    </div>
                )}
            </PretModal>

            <PretConfirmDialog
                open={Boolean(deleteTarget)}
                title="Supprimer cette fiche adhérent ?"
                message={`Voulez-vous supprimer l’adhérent matricule ${deleteTarget?.matricule} (${deleteTarget?.nom_prenom_adherent || ''}) ?`}
                confirmLabel="Supprimer"
                kind="danger"
                pending={saving}
                onCancel={() => setDeleteTarget(null)}
                onConfirm={confirmDelete}
            />
        </div>
    );
};

export default PretAdherentsPage;
