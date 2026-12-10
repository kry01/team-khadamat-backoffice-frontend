import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { extractPretError, pretTypeApi } from '../../api/pret/pretApi';
import { PretArabicInput } from '../../components/pret/PretArabicInput';
import { PretConfirmDialog } from '../../components/pret/PretConfirmDialog';
import { PretIcon } from '../../components/pret/PretIcon';
import { PretModal } from '../../components/pret/PretModal';
import { usePretToast } from '../../components/pret/PretToast';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import type { PretTypePrestation, SavePretTypePayload } from '../../model/pret/pretTypes';

const EMPTY_FORM: SavePretTypePayload = {
    code: '',
    label: '',
    labelAr: '',
    description: '',
    icon: 'wallet',
};

const ICON_OPTIONS = [
    { value: 'wallet', label: 'Portefeuille (Prêts)' },
    { value: 'home', label: 'Logement' },
    { value: 'shield', label: 'Social / Solidaire (Dons)' },
    { value: 'layers', label: 'Éducation / Services' },
    { value: 'calendar', label: 'Campagne / Événement' },
];

const PretTypesPage: React.FC = () => {
    const { hasPermission } = usePretAccess();
    const toast = usePretToast();
    const navigate = useNavigate();
    const canWrite = hasPermission('configuration:write');

    const [types, setTypes] = useState<PretTypePrestation[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState<SavePretTypePayload>(EMPTY_FORM);
    const [deleteTarget, setDeleteTarget] = useState<PretTypePrestation | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const list = await pretTypeApi.list();
            setTypes(list);
        } catch (err) {
            toast.error('Chargement impossible', extractPretError(err));
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        load();
    }, [load]);

    const openCreate = () => {
        setForm(EMPTY_FORM);
        setModalOpen(true);
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        try {
            const created = await pretTypeApi.create(form);
            toast.success(
                'Type de prestation créé',
                `Le modèle « ${created.label} » est prêt. Configurez maintenant ses règles, étapes et workflow.`
            );
            setModalOpen(false);
            navigate(`/backoffice/pret/types/${created.id}`);
        } catch (err) {
            toast.error('Création refusée', extractPretError(err));
        } finally {
            setSaving(false);
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget || saving) return;
        setSaving(true);
        try {
            await pretTypeApi.delete(deleteTarget.id);
            toast.info('Type supprimé', `Le type « ${deleteTarget.label} » a été retiré.`);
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
                    <h2>Types de prestation</h2>
                    <p>
                        Créez et configurez ici des modèles complets (montants, frais, règles d’éligibilité, pièces,
                        parcours adhérent et workflow). Chaque nouvelle prestation créée à partir d’un type héritera
                        automatiquement de toute sa configuration.
                    </p>
                </div>
                {canWrite && (
                    <button type="button" className="pret-btn" onClick={openCreate}>
                        <PretIcon name="plus" size={15} /> Nouveau type de prestation
                    </button>
                )}
            </div>

            <div className="pret-table-wrap">
                <div className="pret-table-scroll">
                    <table className="pret-table">
                        <thead>
                            <tr>
                                <th>Code</th>
                                <th>Intitulé & Description</th>
                                <th>Configuration du modèle</th>
                                <th>Prestations liées</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {types.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        <div className="pret-empty">
                                            <strong>
                                                {loading ? 'Chargement des types…' : 'Aucun type de prestation créé'}
                                            </strong>
                                            Cliquez sur « Nouveau type de prestation » pour créer un modèle (ex. Prêt
                                            classique, Prêt sans validation DAF, Don social…).
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                types.map((t) => (
                                    <tr key={t.id}>
                                        <td>
                                            <span className="pret-code">{t.code}</span>
                                        </td>
                                        <td>
                                            <strong>{t.label}</strong>{' '}
                                            {(() => {
                                                const nat = (t.templateConfig?.nature || 'PRET').toUpperCase();
                                                return (
                                                    <span
                                                        className={`pret-badge ${
                                                            nat === 'DON'
                                                                ? 'success'
                                                                : nat === 'PRET_DON'
                                                                ? 'pink'
                                                                : 'navy'
                                                        }`}
                                                    >
                                                        {nat === 'DON'
                                                            ? 'Don'
                                                            : nat === 'PRET_DON'
                                                            ? 'Prêt / Don'
                                                            : 'Prêt'}
                                                    </span>
                                                );
                                            })()}
                                            {t.labelAr && <span className="pret-sub">{t.labelAr}</span>}
                                            {t.description && <span className="pret-sub">{t.description}</span>}
                                        </td>
                                        <td>
                                            <div className="pret-actions" style={{ gap: 6 }}>
                                                <span className="pret-badge">
                                                    {t.frontStepsCount} étape{t.frontStepsCount > 1 ? 's' : ''} front
                                                </span>
                                                <span className="pret-badge">
                                                    {t.workflowStepsCount} statut{t.workflowStepsCount > 1 ? 's' : ''}{' '}
                                                    workflow
                                                </span>
                                                <span className="pret-badge">
                                                    {t.rulesCount} condition{t.rulesCount > 1 ? 's' : ''}
                                                </span>
                                                {t.customParamsCount > 0 && (
                                                    <span className="pret-badge pink">
                                                        {t.customParamsCount} param. perso
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td>
                                            {t.linkedPrestationsCount > 0 ? (
                                                <div>
                                                    <span className="pret-badge warning">
                                                        {t.linkedPrestationsCount} prestation
                                                        {t.linkedPrestationsCount > 1 ? 's' : ''}
                                                    </span>
                                                    <span className="pret-sub">
                                                        {t.linkedPrestations.map((p) => p.label).join(', ')}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="pret-badge success">Aucune</span>
                                            )}
                                        </td>
                                        <td>
                                            <div className="pret-actions">
                                                <button
                                                    type="button"
                                                    className="pret-btn small navy"
                                                    onClick={() => navigate(`/backoffice/pret/types/${t.id}`)}
                                                >
                                                    <PretIcon name="settings" size={13} /> Configurer
                                                </button>
                                                {canWrite && (
                                                    <button
                                                        type="button"
                                                        className="pret-btn small ghost"
                                                        disabled={t.linkedPrestationsCount > 0}
                                                        title={
                                                            t.linkedPrestationsCount > 0
                                                                ? 'Impossible de supprimer un type lié à des prestations'
                                                                : 'Supprimer ce type'
                                                        }
                                                        onClick={() => setDeleteTarget(t)}
                                                    >
                                                        <PretIcon name="trash" size={13} /> Supprimer
                                                    </button>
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

            <PretModal
                open={modalOpen}
                title="Créer un type de prestation"
                subtitle="Une fois créé, l’éditeur complet s’ouvrira pour paramétrer les montants, conditions, pièces, étapes et workflow."
                size="md"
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
                        <button type="submit" form="pret-type-form" className="pret-btn" disabled={saving}>
                            <PretIcon name="check" size={15} />{' '}
                            {saving ? 'Création…' : 'Créer et ouvrir la configuration'}
                        </button>
                    </>
                }
            >
                <form id="pret-type-form" onSubmit={handleCreate}>
                    <div className="pret-formgrid">
                        <div className="pret-field">
                            <label>Code unique *</label>
                            <input
                                value={form.code}
                                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                                placeholder="ex: PRET_SANS_DAF, PRET_LOGEMENT, DON"
                                maxLength={40}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Icône</label>
                            <select value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })}>
                                {ICON_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="pret-field">
                            <label>Intitulé (Français) *</label>
                            <input
                                value={form.label}
                                onChange={(e) => setForm({ ...form, label: e.target.value })}
                                placeholder="ex: Prêt sans validation DAF"
                                maxLength={160}
                                required
                            />
                        </div>
                        <div className="pret-field">
                            <label>Intitulé (Arabe)</label>
                            <PretArabicInput
                                value={form.labelAr || ''}
                                onChange={(v) => setForm({ ...form, labelAr: v })}
                                placeholder="مثال: قرض بدون تأشيرة مديرية الشؤون المالية"
                                maxLength={160}
                            />
                        </div>
                        <div className="pret-field full">
                            <label>Description</label>
                            <textarea
                                value={form.description || ''}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                placeholder="Décrivez les spécificités de ce type de prestation…"
                                maxLength={500}
                            />
                        </div>
                    </div>
                </form>
            </PretModal>

            <PretConfirmDialog
                open={Boolean(deleteTarget)}
                title="Supprimer ce type de prestation ?"
                message={`Voulez-vous supprimer le type « ${deleteTarget?.label} » (${deleteTarget?.code}) ? Cette action est bloquée si des prestations y sont rattachées.`}
                confirmLabel="Supprimer"
                kind="danger"
                pending={saving}
                onCancel={() => setDeleteTarget(null)}
                onConfirm={confirmDelete}
            />
        </div>
    );
};

export default PretTypesPage;
