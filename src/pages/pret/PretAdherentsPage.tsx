import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { extractPretError, pretAdherentApi, pretReferentielApi } from '../../api/pret/pretApi';
import { PretArabicInput } from '../../components/pret/PretArabicInput';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretModal } from '../../components/pret/PretModal';
import { usePretToast } from '../../components/pret/PretToast';
import {
    formatDateFr,
    formatDh,
    parseNonNegativeInt,
    preventNegativeKeyDown,
} from '../../components/pret/pretInputUtils';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type {
    PretAdherentItem,
    PretPositionAdherent,
    PretReferentielItem,
    PretSituationAdherent,
} from '../../model/pret/pretTypes';

type AdherentStatut = 'ACTIF' | 'RETRAITE' | 'DECEDE';

function resolveStatut(a: PretAdherentItem): AdherentStatut {
    if (a.date_deces) return 'DECEDE';
    const posHint = [
        a.position?.type,
        a.position?.position,
        a.position?.typeDetail,
        a.categorie_position,
    ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
    if (a.date_retraite || (a.pension && a.pension.trim()) || posHint.includes('ret')) {
        return 'RETRAITE';
    }
    return 'ACTIF';
}

function statutLabel(st: AdherentStatut): string {
    if (st === 'DECEDE') return 'Décédé';
    if (st === 'RETRAITE') return 'Retraité';
    return 'Actif';
}

function statutBadgeClass(st: AdherentStatut): string {
    if (st === 'DECEDE') return 'danger';
    if (st === 'RETRAITE') return 'warning';
    return 'success';
}

function formatSituationFamille(code?: string | null): string {
    if (!code) return '—';
    const u = code.trim().toUpperCase();
    if (u === 'C') return 'Célibataire';
    if (u === 'M') return 'Marié(e)';
    if (u === 'D') return 'Divorcé(e)';
    if (u === 'V') return 'Veuf / Veuve';
    return code;
}

const EMPTY_ADHERENT: PretAdherentItem = {
    matricule: undefined,
    numadh: undefined,
    nom_adherent: '',
    prenom_adherent: '',
    nom_prenom_adherent: '',
    nom_ar: '',
    prenom_ar: '',
    cin: '',
    email: '',
    gsm: '',
    rib: '',
    statut_rib: '',
    rib_date_validation: '',
    adresse: '',
    direction: '',
    service: '',
    fonction: '',
    code_grade: '',
    echelle: '10',
    echelon: '1',
    imputation: '',
    genre: 'M',
    situation_famille: 'C',
    date_naissance: '',
    date_adhesion: '',
    date_finadhesion: '',
    date_entree: '',
    date_recrutement: '',
    date_integration: '',
    type_recrutement: '',
    date_retraite: '',
    date_deces: '',
    pension: '',
    aDroitAaccesAprestation: true,
    position: null,
    categorie_position: '',
    code_position_stat: '',
    code_residence: '',
    code_lt: '',
    carte: '',
};

const PretAdherentsPage: React.FC = () => {
    const { hasPermission } = usePretAccess();
    const toast = usePretToast();
    const canWrite = hasPermission('members:write');

    const [adherents, setAdherents] = useState<PretAdherentItem[]>([]);
    const [positions, setPositions] = useState<PretPositionAdherent[]>([]);
    const [situationsByMatricule, setSituationsByMatricule] = useState<Record<number, PretSituationAdherent>>({});
    const [echelles, setEchelles] = useState<PretReferentielItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Search & Filters
    const [search, setSearch] = useState('');
    const [statutFilter, setStatutFilter] = useState<'all' | AdherentStatut>('all');
    const [echelleFilter, setEchelleFilter] = useState('all');
    const [directionFilter, setDirectionFilter] = useState('all');
    const [droitFilter, setDroitFilter] = useState<'all' | 'yes' | 'no'>('all');
    const [ribFilter, setRibFilter] = useState<'all' | 'ok' | 'missing'>('all');

    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<PretAdherentItem | null>(null);
    const [form, setForm] = useState<PretAdherentItem>(EMPTY_ADHERENT);
    const [detailTarget, setDetailTarget] = useState<PretAdherentItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<PretAdherentItem | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [list, posList, sitList] = await Promise.all([
                pretAdherentApi.list(),
                pretAdherentApi.listPositions().catch(() => [] as PretPositionAdherent[]),
                pretAdherentApi.listSituations().catch(() => [] as PretSituationAdherent[]),
            ]);
            setAdherents(list);
            setPositions(posList);
            const sitMap: Record<number, PretSituationAdherent> = {};
            for (const s of sitList) {
                if (s.matricule != null) sitMap[s.matricule] = s;
            }
            setSituationsByMatricule(sitMap);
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

    const directionOptions = useMemo(
        () =>
            Array.from(
                new Set(adherents.map((a) => (a.direction || '').trim()).filter(Boolean))
            ).sort((a, b) => a.localeCompare(b, 'fr')),
        [adherents]
    );

    const echelleOptions = useMemo(() => {
        const set = new Set<string>();
        echelles.forEach((e) => set.add(String(e.code)));
        adherents.forEach((a) => {
            if (a.echelle != null && String(a.echelle).trim()) set.add(String(a.echelle).trim());
        });
        return Array.from(set).sort((a, b) => Number(a) - Number(b));
    }, [echelles, adherents]);

    const hasActiveFilter =
        Boolean(search.trim()) ||
        statutFilter !== 'all' ||
        echelleFilter !== 'all' ||
        directionFilter !== 'all' ||
        droitFilter !== 'all' ||
        ribFilter !== 'all';

    const resetFilters = () => {
        setSearch('');
        setStatutFilter('all');
        setEchelleFilter('all');
        setDirectionFilter('all');
        setDroitFilter('all');
        setRibFilter('all');
    };

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return adherents.filter((a) => {
            if (q) {
                const matches = [
                    a.matricule != null ? String(a.matricule) : '',
                    a.numadh != null ? String(a.numadh) : '',
                    a.nom_adherent || '',
                    a.prenom_adherent || '',
                    a.nom_prenom_adherent || '',
                    a.nom_ar || '',
                    a.prenom_ar || '',
                    a.cin || '',
                    a.email || '',
                    a.gsm || '',
                    a.direction || '',
                    a.service || '',
                    a.fonction || '',
                    a.pension || '',
                    a.position?.position || '',
                ].some((val) => val.toLowerCase().includes(q));
                if (!matches) return false;
            }
            if (statutFilter !== 'all' && resolveStatut(a) !== statutFilter) return false;
            if (echelleFilter !== 'all' && String(a.echelle ?? '').trim() !== echelleFilter) return false;
            if (directionFilter !== 'all' && (a.direction || '').trim() !== directionFilter) return false;
            if (droitFilter === 'yes' && a.aDroitAaccesAprestation === false) return false;
            if (droitFilter === 'no' && a.aDroitAaccesAprestation !== false) return false;
            const hasRib = Boolean(a.rib && a.rib.trim().length > 0);
            if (ribFilter === 'ok' && !hasRib) return false;
            if (ribFilter === 'missing' && hasRib) return false;
            return true;
        });
    }, [adherents, search, statutFilter, echelleFilter, directionFilter, droitFilter, ribFilter]);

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
            echelle: item.echelle != null ? String(item.echelle) : '',
            echelon: item.echelon != null ? String(item.echelon) : '',
            date_naissance: item.date_naissance || '',
            date_adhesion: item.date_adhesion || '',
            date_finadhesion: item.date_finadhesion || '',
            date_entree: item.date_entree || '',
            date_recrutement: item.date_recrutement || '',
            date_integration: item.date_integration || '',
            date_retraite: item.date_retraite || '',
            date_deces: item.date_deces || '',
            rib_date_validation: item.rib_date_validation || '',
            aDroitAaccesAprestation: item.aDroitAaccesAprestation !== false,
        });
        setModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        try {
            const fullName =
                `${form.prenom_adherent || ''} ${form.nom_adherent || ''}`.trim() ||
                form.nom_prenom_adherent ||
                '';
            const payload: PretAdherentItem = {
                ...form,
                nom_prenom_adherent: fullName,
                echelle: form.echelle ? String(form.echelle).trim().slice(0, 2) : null,
                echelon: form.echelon ? String(form.echelon).trim().slice(0, 2) : null,
                date_naissance: form.date_naissance || null,
                date_adhesion: form.date_adhesion || null,
                date_finadhesion: form.date_finadhesion || null,
                date_entree: form.date_entree || null,
                date_recrutement: form.date_recrutement || null,
                date_integration: form.date_integration || null,
                date_retraite: form.date_retraite || null,
                date_deces: form.date_deces || null,
                rib_date_validation: form.rib_date_validation || null,
                position: form.position?.pos != null ? { pos: form.position.pos } : null,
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

    const detailSituation =
        detailTarget?.matricule != null ? situationsByMatricule[detailTarget.matricule] || null : null;

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <h2>Référentiel des Adhérents ({filtered.length})</h2>
                </div>
                {canWrite && (
                    <button type="button" className="pret-btn" onClick={openCreate}>
                        <PretIcon name="plus" size={15} /> Créer un adhérent
                    </button>
                )}
            </div>

            <div className="pret-table-wrap">
                <div className="pret-toolbar" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div className="pret-field" style={{ flex: '1 1 240px' }}>
                        <label htmlFor="pret-adh-search">Rechercher un adhérent</label>
                        <input
                            id="pret-adh-search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Matricule, N° adh., nom FR/AR, CIN, e-mail, direction…"
                        />
                    </div>
                    <div className="pret-field" style={{ minWidth: 145 }}>
                        <label htmlFor="pret-adh-statut">Statut</label>
                        <select
                            id="pret-adh-statut"
                            value={statutFilter}
                            onChange={(e) => setStatutFilter(e.target.value as 'all' | AdherentStatut)}
                        >
                            <option value="all">Tous les statuts</option>
                            <option value="ACTIF">Actifs</option>
                            <option value="RETRAITE">Retraités</option>
                            <option value="DECEDE">Décédés</option>
                        </select>
                    </div>
                    <div className="pret-field" style={{ minWidth: 145 }}>
                        <label htmlFor="pret-adh-echelle">Échelle</label>
                        <select
                            id="pret-adh-echelle"
                            value={echelleFilter}
                            onChange={(e) => setEchelleFilter(e.target.value)}
                        >
                            <option value="all">Toutes les échelles</option>
                            {echelleOptions.map((ech) => (
                                <option key={ech} value={ech}>
                                    {ech === '12' || ech.toUpperCase() === 'HE' ? 'Hors échelle (HE)' : `Échelle ${ech}`}
                                </option>
                            ))}
                        </select>
                    </div>
                    {directionOptions.length > 0 && (
                        <div className="pret-field" style={{ minWidth: 165 }}>
                            <label htmlFor="pret-adh-direction">Direction</label>
                            <select
                                id="pret-adh-direction"
                                value={directionFilter}
                                onChange={(e) => setDirectionFilter(e.target.value)}
                            >
                                <option value="all">Toutes les directions</option>
                                {directionOptions.map((dir) => (
                                    <option key={dir} value={dir}>
                                        {dir}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    <div className="pret-field" style={{ minWidth: 155 }}>
                        <label htmlFor="pret-adh-droit">Accès prestations</label>
                        <select
                            id="pret-adh-droit"
                            value={droitFilter}
                            onChange={(e) => setDroitFilter(e.target.value as 'all' | 'yes' | 'no')}
                        >
                            <option value="all">Tous</option>
                            <option value="yes">Autorisé</option>
                            <option value="no">Restreint</option>
                        </select>
                    </div>
                    <div className="pret-field" style={{ minWidth: 135 }}>
                        <label htmlFor="pret-adh-rib">RIB</label>
                        <select
                            id="pret-adh-rib"
                            value={ribFilter}
                            onChange={(e) => setRibFilter(e.target.value as 'all' | 'ok' | 'missing')}
                        >
                            <option value="all">Tous</option>
                            <option value="ok">RIB renseigné</option>
                            <option value="missing">Sans RIB</option>
                        </select>
                    </div>
                    <div className="pret-actions" style={{ gap: 8 }}>
                        {hasActiveFilter && (
                            <button type="button" className="pret-btn small secondary" onClick={resetFilters}>
                                Réinitialiser
                            </button>
                        )}
                        <button type="button" className="pret-btn small secondary" onClick={load} disabled={loading}>
                            Actualiser
                        </button>
                    </div>
                </div>

                <div className="pret-table-scroll">
                    <table className="pret-table">
                        <thead>
                            <tr>
                                <th>Matricule &amp; CIN</th>
                                <th>Nom &amp; Prénom</th>
                                <th>Statut &amp; Carrière</th>
                                <th>Affectation</th>
                                <th>Contact &amp; Bancaire</th>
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
                                            {hasActiveFilter
                                                ? 'Aucun adhérent ne correspond aux filtres sélectionnés.'
                                                : 'Cliquez sur « Créer un adhérent » pour ajouter une fiche.'}
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filtered.map((a) => {
                                    const st = resolveStatut(a);
                                    const sit = a.matricule != null ? situationsByMatricule[a.matricule] : undefined;
                                    const arName = `${a.prenom_ar || ''} ${a.nom_ar || ''}`.trim();
                                    return (
                                        <tr key={a.id ?? a.matricule}>
                                            <td>
                                                <span className="pret-code">{a.matricule ?? '—'}</span>
                                                {a.cin && <span className="pret-sub">CIN : {a.cin}</span>}
                                                {a.numadh != null && (
                                                    <span className="pret-sub">N° Adh : {a.numadh}</span>
                                                )}
                                            </td>
                                            <td>
                                                <strong>
                                                    {a.nom_prenom_adherent ||
                                                        `${a.prenom_adherent || ''} ${a.nom_adherent || ''}`.trim() ||
                                                        '—'}
                                                </strong>
                                                {arName && (
                                                    <span className="pret-sub" dir="rtl" style={{ display: 'block' }}>
                                                        {arName}
                                                    </span>
                                                )}
                                                <span className="pret-sub">
                                                    {a.genre === 'F' ? 'Féminin' : a.genre === 'M' ? 'Masculin' : '—'} ·{' '}
                                                    {formatSituationFamille(a.situation_famille)}
                                                </span>
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                                    <span className={`pret-badge ${statutBadgeClass(st)}`}>
                                                        {statutLabel(st)}
                                                    </span>
                                                    {a.aDroitAaccesAprestation === false && (
                                                        <span className="pret-badge danger">Accès restreint</span>
                                                    )}
                                                </div>
                                                <span className="pret-sub">
                                                    {a.echelle != null && String(a.echelle).trim()
                                                        ? `Échelle ${a.echelle}`
                                                        : 'Échelle —'}
                                                    {a.echelon != null && String(a.echelon).trim()
                                                        ? ` · Éch. ${a.echelon}`
                                                        : ''}
                                                    {a.code_grade ? ` · ${a.code_grade}` : ''}
                                                </span>
                                                {(a.position?.position || a.categorie_position) && (
                                                    <span className="pret-sub">
                                                        {a.position?.position || a.categorie_position}
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <strong>{a.direction || '—'}</strong>
                                                {a.service && <span className="pret-sub">Service : {a.service}</span>}
                                                {a.fonction && <span className="pret-sub">{a.fonction}</span>}
                                            </td>
                                            <td>
                                                <span>{a.email || '—'}</span>
                                                <span className="pret-sub">
                                                    {a.gsm || '—'} ·{' '}
                                                    {a.rib
                                                        ? a.statut_rib
                                                            ? `RIB (${a.statut_rib})`
                                                            : 'RIB OK'
                                                        : 'Sans RIB'}
                                                </span>
                                                {sit?.quotiteCessible != null && (
                                                    <span className="pret-sub">
                                                        QC : <strong>{formatDh(sit.quotiteCessible)}</strong>
                                                    </span>
                                                )}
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
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MODAL: CREATE / EDIT ADHERENT */}
            <PretModal
                open={modalOpen}
                title={editing ? `Modifier l’adhérent — ${editing.matricule}` : 'Créer une fiche adhérent'}
                subtitle="Informations complètes liées à la table Adhérent."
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
                            <label>N° Adhérent</label>
                            <input
                                type="number"
                                min={1}
                                value={form.numadh ?? ''}
                                onKeyDown={(e) => preventNegativeKeyDown(e, false)}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        numadh: parseNonNegativeInt(e.target.value, 1) ?? undefined,
                                    })
                                }
                            />
                        </div>
                        <div className="pret-field">
                            <label>Nom (FR) *</label>
                            <input
                                value={form.nom_adherent || ''}
                                onChange={(e) => setForm({ ...form, nom_adherent: e.target.value })}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Prénom (FR) *</label>
                            <input
                                value={form.prenom_adherent || ''}
                                onChange={(e) => setForm({ ...form, prenom_adherent: e.target.value })}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Nom (AR)</label>
                            <PretArabicInput
                                value={form.nom_ar || ''}
                                onChange={(v) => setForm({ ...form, nom_ar: v })}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Prénom (AR)</label>
                            <PretArabicInput
                                value={form.prenom_ar || ''}
                                onChange={(v) => setForm({ ...form, prenom_ar: v })}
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
                            <label>Date de naissance</label>
                            <input
                                type="date"
                                value={form.date_naissance || ''}
                                onChange={(e) => setForm({ ...form, date_naissance: e.target.value })}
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

                        {positions.length > 0 && (
                            <div className="pret-field">
                                <label>Position administrative</label>
                                <select
                                    value={form.position?.pos != null ? String(form.position.pos) : ''}
                                    onChange={(e) => {
                                        const posId = e.target.value ? Number(e.target.value) : null;
                                        const found = positions.find((p) => p.pos === posId) || null;
                                        setForm({ ...form, position: found });
                                    }}
                                >
                                    <option value="">— Sélectionner une position —</option>
                                    {positions.map((pos) => (
                                        <option key={pos.pos} value={String(pos.pos)}>
                                            {pos.position || pos.type || `Position #${pos.pos}`}
                                            {pos.type && pos.position ? ` (${pos.type})` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                        <div className="pret-field">
                            <label>Catégorie position</label>
                            <input
                                value={form.categorie_position || ''}
                                onChange={(e) => setForm({ ...form, categorie_position: e.target.value })}
                                placeholder="ex: Actif, Retraité…"
                            />
                        </div>
                        <div className="pret-field">
                            <label>Direction</label>
                            <input
                                value={form.direction || ''}
                                maxLength={15}
                                onChange={(e) => setForm({ ...form, direction: e.target.value })}
                                placeholder="ex: TGR, DGI, DB"
                            />
                        </div>
                        <div className="pret-field">
                            <label>Service</label>
                            <input
                                value={form.service || ''}
                                maxLength={20}
                                onChange={(e) => setForm({ ...form, service: e.target.value })}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Fonction</label>
                            <input
                                value={form.fonction || ''}
                                onChange={(e) => setForm({ ...form, fonction: e.target.value })}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Code grade</label>
                            <input
                                value={form.code_grade || ''}
                                onChange={(e) => setForm({ ...form, code_grade: e.target.value })}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Échelle</label>
                            <select
                                value={form.echelle != null ? String(form.echelle) : ''}
                                onChange={(e) => setForm({ ...form, echelle: e.target.value || null })}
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
                                value={form.echelon != null ? String(form.echelon) : ''}
                                maxLength={2}
                                onChange={(e) => setForm({ ...form, echelon: e.target.value })}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Imputation</label>
                            <input
                                value={form.imputation || ''}
                                maxLength={4}
                                onChange={(e) => setForm({ ...form, imputation: e.target.value })}
                            />
                        </div>
                        <div className="pret-field">
                            <label>N° Pension (Retraité / CMR)</label>
                            <input
                                value={form.pension || ''}
                                maxLength={10}
                                onChange={(e) => setForm({ ...form, pension: e.target.value })}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Date de recrutement</label>
                            <input
                                type="date"
                                value={form.date_recrutement || ''}
                                onChange={(e) => setForm({ ...form, date_recrutement: e.target.value })}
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
                        <div className="pret-field">
                            <label>Date de retraite</label>
                            <input
                                type="date"
                                value={form.date_retraite || ''}
                                onChange={(e) => setForm({ ...form, date_retraite: e.target.value })}
                            />
                        </div>
                        <div className="pret-field">
                            <label>Date de fin d’adhésion</label>
                            <input
                                type="date"
                                value={form.date_finadhesion || ''}
                                onChange={(e) => setForm({ ...form, date_finadhesion: e.target.value })}
                            />
                        </div>
                        <div className="pret-field">
                            <label>RIB (24 chiffres)</label>
                            <input
                                value={form.rib || ''}
                                onChange={(e) => setForm({ ...form, rib: e.target.value })}
                                maxLength={24}
                                placeholder="000000000000000000000000"
                            />
                        </div>
                        <div className="pret-field">
                            <label>Statut RIB</label>
                            <input
                                value={form.statut_rib || ''}
                                onChange={(e) => setForm({ ...form, statut_rib: e.target.value })}
                                placeholder="ex: VALIDE, EN_ATTENTE"
                            />
                        </div>
                        <div className="pret-field full">
                            <label>Adresse</label>
                            <input
                                value={form.adresse || ''}
                                onChange={(e) => setForm({ ...form, adresse: e.target.value })}
                            />
                        </div>
                        <div className="pret-field full">
                            <label className="pret-check">
                                <input
                                    type="checkbox"
                                    checked={form.aDroitAaccesAprestation !== false}
                                    onChange={(e) =>
                                        setForm({ ...form, aDroitAaccesAprestation: e.target.checked })
                                    }
                                />
                                <span>Droit d’accès aux prestations FOS activé</span>
                            </label>
                        </div>
                    </div>
                </form>
            </PretModal>

            {/* MODAL: DETAIL ADHERENT */}
            <PretModal
                open={Boolean(detailTarget)}
                title={`Fiche Adhérent — ${detailTarget?.nom_prenom_adherent || detailTarget?.matricule || ''}`}
                subtitle={
                    detailTarget
                        ? `PPR ${detailTarget.matricule ?? '—'} · ${statutLabel(resolveStatut(detailTarget))}`
                        : undefined
                }
                size="lg"
                onClose={() => setDetailTarget(null)}
                footer={
                    <button type="button" className="pret-btn secondary" onClick={() => setDetailTarget(null)}>
                        Fermer
                    </button>
                }
            >
                {detailTarget && (
                    <div className="pret-stack" style={{ gap: 16 }}>
                        <div className="pret-datalist">
                            <div>
                                <span>Matricule (PPR) / N° Adh.</span>
                                <strong>
                                    {detailTarget.matricule ?? '—'}
                                    {detailTarget.numadh != null ? ` · N° ${detailTarget.numadh}` : ''}
                                </strong>
                            </div>
                            <div>
                                <span>CIN</span>
                                <strong>{detailTarget.cin || '—'}</strong>
                            </div>
                            <div>
                                <span>Nom complet (FR)</span>
                                <strong>{detailTarget.nom_prenom_adherent || '—'}</strong>
                            </div>
                            <div>
                                <span>Nom complet (AR)</span>
                                <strong dir="rtl">
                                    {`${detailTarget.prenom_ar || ''} ${detailTarget.nom_ar || ''}`.trim() || '—'}
                                </strong>
                            </div>
                            <div>
                                <span>Genre / Situation familiale</span>
                                <strong>
                                    {detailTarget.genre === 'F'
                                        ? 'Féminin'
                                        : detailTarget.genre === 'M'
                                        ? 'Masculin'
                                        : '—'}{' '}
                                    · {formatSituationFamille(detailTarget.situation_famille)}
                                </strong>
                            </div>
                            <div>
                                <span>Date de naissance</span>
                                <strong>{formatDateFr(detailTarget.date_naissance)}</strong>
                            </div>
                            <div>
                                <span>Statut / Position</span>
                                <strong>
                                    {statutLabel(resolveStatut(detailTarget))}
                                    {detailTarget.position?.position ? ` · ${detailTarget.position.position}` : ''}
                                    {detailTarget.categorie_position ? ` (${detailTarget.categorie_position})` : ''}
                                </strong>
                            </div>
                            <div>
                                <span>Droit d’accès prestations</span>
                                <strong>
                                    {detailTarget.aDroitAaccesAprestation === false ? 'Restreint' : 'Autorisé'}
                                </strong>
                            </div>
                            <div>
                                <span>Échelle / Échelon / Grade</span>
                                <strong>
                                    Échelle {detailTarget.echelle ?? '—'} · Échelon {detailTarget.echelon ?? '—'}
                                    {detailTarget.code_grade ? ` · ${detailTarget.code_grade}` : ''}
                                </strong>
                            </div>
                            <div>
                                <span>Direction / Service</span>
                                <strong>
                                    {detailTarget.direction || '—'}
                                    {detailTarget.service ? ` · ${detailTarget.service}` : ''}
                                </strong>
                            </div>
                            <div>
                                <span>Fonction / Imputation</span>
                                <strong>
                                    {detailTarget.fonction || '—'}
                                    {detailTarget.imputation ? ` · Imp. ${detailTarget.imputation}` : ''}
                                </strong>
                            </div>
                            <div>
                                <span>Recrutement / Adhésion</span>
                                <strong>
                                    {formatDateFr(detailTarget.date_recrutement)} · Adh.{' '}
                                    {formatDateFr(detailTarget.date_adhesion)}
                                </strong>
                            </div>
                            {(detailTarget.date_retraite || detailTarget.pension) && (
                                <div>
                                    <span>Retraite / N° Pension</span>
                                    <strong>
                                        {formatDateFr(detailTarget.date_retraite)}
                                        {detailTarget.pension ? ` · Pension ${detailTarget.pension}` : ''}
                                    </strong>
                                </div>
                            )}
                            {detailTarget.date_deces && (
                                <div>
                                    <span>Date de décès</span>
                                    <strong>{formatDateFr(detailTarget.date_deces)}</strong>
                                </div>
                            )}
                            <div>
                                <span>E-mail / GSM</span>
                                <strong>
                                    {detailTarget.email || '—'} · {detailTarget.gsm || '—'}
                                </strong>
                            </div>
                            <div>
                                <span>RIB / Statut RIB</span>
                                <strong>
                                    {detailTarget.rib || '—'}
                                    {detailTarget.statut_rib ? ` (${detailTarget.statut_rib})` : ''}
                                </strong>
                            </div>
                            <div>
                                <span>Adresse</span>
                                <strong>{detailTarget.adresse || '—'}</strong>
                            </div>
                            {(detailTarget.carte || detailTarget.code_residence || detailTarget.code_lt) && (
                                <div>
                                    <span>Carte / Résidence / LT</span>
                                    <strong>
                                        {detailTarget.carte || '—'} · {detailTarget.code_residence || '—'} ·{' '}
                                        {detailTarget.code_lt || '—'}
                                    </strong>
                                </div>
                            )}
                        </div>

                        {detailSituation && (
                            <div className="pret-note">
                                <strong style={{ display: 'block', marginBottom: 8 }}>
                                    Situation financière &amp; cotisations (SituationAdherent)
                                </strong>
                                <div className="pret-datalist">
                                    <div>
                                        <span>Quotité cessible</span>
                                        <strong>
                                            {detailSituation.quotiteCessible != null
                                                ? formatDh(detailSituation.quotiteCessible)
                                                : '—'}
                                        </strong>
                                    </div>
                                    <div>
                                        <span>Nombre d’enfants</span>
                                        <strong>{detailSituation.nbrEnfants ?? 0}</strong>
                                    </div>
                                    <div>
                                        <span>Impayés cotisation / Prêts</span>
                                        <strong>
                                            {formatDh(
                                                Number(detailSituation.impayesCotisation || 0) +
                                                    Number(detailSituation.impayesPretsSurPrime || 0) +
                                                    Number(detailSituation.impayesPretSurSalaire || 0)
                                            )}
                                        </strong>
                                    </div>
                                    <div>
                                        <span>Bénéficiaire logement</span>
                                        <strong>
                                            {detailSituation.beneficiairePrestationLogement ||
                                            detailSituation.beneficiairePretLogement ||
                                            detailSituation.beneficiaireProjetLogement
                                                ? 'Oui'
                                                : 'Non'}
                                        </strong>
                                    </div>
                                </div>
                            </div>
                        )}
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
