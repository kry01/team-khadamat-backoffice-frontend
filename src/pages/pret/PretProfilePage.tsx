import React, { useEffect, useState } from 'react';
import { GestionnaireApi, type Gestionnaire } from '../../api/GestionnaireApi';
import { useAuth } from '../../hooks/AuthContext';
import { usePretAccess } from '../../hooks/pret/PretAccessContext';
import { PretIcon } from '../../components/pret/PretIcon';
import { usePretToast } from '../../components/pret/PretToast';

const PASSWORD_CRITERIA = [
    { id: 'len', label: 'Au moins 8 caractères', test: (pwd: string) => pwd.length >= 8 },
    { id: 'upper', label: 'Une lettre majuscule', test: (pwd: string) => /[A-Z]/.test(pwd) },
    { id: 'lower', label: 'Une lettre minuscule', test: (pwd: string) => /[a-z]/.test(pwd) },
    { id: 'digit', label: 'Un chiffre', test: (pwd: string) => /\d/.test(pwd) },
    {
        id: 'special',
        label: 'Un caractère spécial',
        test: (pwd: string) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd),
    },
];

const formatDateTime = (value?: string): string => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const PretProfilePage: React.FC = () => {
    const { user, updateUser } = useAuth();
    const { access } = usePretAccess();
    const toast = usePretToast();

    const [profile, setProfile] = useState<Gestionnaire | null>(null);
    const [loadingProfile, setLoadingProfile] = useState(true);

    // Personal info form state
    const [prenom, setPrenom] = useState(user?.prenom || '');
    const [nom, setNom] = useState(user?.nom || '');
    const [email, setEmail] = useState(user?.email || '');
    const [infoError, setInfoError] = useState<string | null>(null);
    const [savingInfo, setSavingInfo] = useState(false);

    // Password form state
    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showOld, setShowOld] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [pwdErrors, setPwdErrors] = useState<{
        oldPassword?: string;
        newPassword?: string;
        confirmPassword?: string;
    }>({});
    const [savingPwd, setSavingPwd] = useState(false);

    useEffect(() => {
        let active = true;
        setLoadingProfile(true);
        GestionnaireApi.getMe()
            .then(({ data }) => {
                if (!active) return;
                setProfile(data);
                setPrenom(data.prenom || '');
                setNom(data.nom || '');
                setEmail(data.email || '');
            })
            .catch(() => {
                if (!active) return;
                toast.error('Impossible de charger les informations du profil.');
            })
            .finally(() => {
                if (active) setLoadingProfile(false);
            });
        return () => {
            active = false;
        };
    }, [toast]);

    const roleLabel =
        access?.roleNames && access.roleNames.length > 0
            ? access.roleNames.join(', ')
            : profile?.profil || user?.profil || 'Back-Office';

    const isInfoDirty =
        prenom.trim() !== (profile?.prenom ?? user?.prenom ?? '').trim() ||
        nom.trim() !== (profile?.nom ?? user?.nom ?? '').trim() ||
        email.trim() !== (profile?.email ?? user?.email ?? '').trim();

    const handleSaveInfo = async (e: React.FormEvent) => {
        e.preventDefault();
        setInfoError(null);

        if (!prenom.trim() || !nom.trim()) {
            setInfoError('Le prénom et le nom sont obligatoires.');
            return;
        }
        if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            setInfoError('Veuillez saisir une adresse e-mail valide.');
            return;
        }

        setSavingInfo(true);
        try {
            const { data } = await GestionnaireApi.updateMe({
                prenom: prenom.trim(),
                nom: nom.trim(),
                email: email.trim(),
            });
            setProfile(data);
            setPrenom(data.prenom || '');
            setNom(data.nom || '');
            setEmail(data.email || '');
            updateUser({
                prenom: data.prenom,
                nom: data.nom,
                email: data.email,
            });
            toast.success('Vos informations personnelles ont été mises à jour.');
        } catch (err: any) {
            const msg =
                typeof err?.response?.data === 'string' && err.response.data.trim()
                    ? err.response.data
                    : 'Erreur lors de la mise à jour du profil.';
            setInfoError(msg);
            toast.error(msg);
        } finally {
            setSavingInfo(false);
        }
    };

    const handleResetInfo = () => {
        setPrenom(profile?.prenom ?? user?.prenom ?? '');
        setNom(profile?.nom ?? user?.nom ?? '');
        setEmail(profile?.email ?? user?.email ?? '');
        setInfoError(null);
    };

    const passedCriteriaCount = PASSWORD_CRITERIA.filter((c) => c.test(newPassword)).length;
    const strengthPercent = (passedCriteriaCount / PASSWORD_CRITERIA.length) * 100;
    const strengthMeta =
        strengthPercent < 40
            ? { label: 'Faible', color: '#A62E41' }
            : strengthPercent < 80
            ? { label: 'Moyen', color: '#D97706' }
            : { label: 'Fort', color: '#176D53' };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        const nextErrors: typeof pwdErrors = {};

        if (!oldPassword.trim()) {
            nextErrors.oldPassword = "L'ancien mot de passe est obligatoire.";
        }
        if (!newPassword.trim()) {
            nextErrors.newPassword = 'Le nouveau mot de passe est obligatoire.';
        } else if (passedCriteriaCount < PASSWORD_CRITERIA.length) {
            nextErrors.newPassword = 'Le mot de passe ne respecte pas tous les critères de sécurité.';
        }
        if (!confirmPassword.trim()) {
            nextErrors.confirmPassword = 'La confirmation du mot de passe est obligatoire.';
        } else if (newPassword !== confirmPassword) {
            nextErrors.confirmPassword = 'Les mots de passe ne correspondent pas.';
        }

        setPwdErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return;

        setSavingPwd(true);
        try {
            await GestionnaireApi.changePassword(oldPassword, newPassword);
            setOldPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setPwdErrors({});
            toast.success('Votre mot de passe a été modifié avec succès.');
        } catch (err: any) {
            if (err?.response?.status === 400) {
                setPwdErrors({ oldPassword: 'Ancien mot de passe incorrect.' });
                toast.error('Ancien mot de passe incorrect.');
            } else {
                toast.error('Une erreur est survenue lors du changement de mot de passe.');
            }
        } finally {
            setSavingPwd(false);
        }
    };

    return (
        <div className="pret-stack">
            <div className="pret-heading">
                <div>
                    <h2>Mon profil</h2>
                    <p>
                        Consultez et modifiez vos informations personnelles ainsi que votre mot de passe de connexion.
                    </p>
                </div>
            </div>

            <div className="pret-profile-grid">
                {/* Personal Information Panel */}
                <section className="pret-panel">
                    <div className="pret-panel-head">
                        <h3 className="pret-panel-title">Informations personnelles</h3>
                        <span className="pret-badge">{roleLabel}</span>
                    </div>

                    <div className="pret-profile-readonly">
                        <div className="pret-profile-readonly-item">
                            <span>Identifiant</span>
                            <strong>{profile?.username || user?.username || '—'}</strong>
                        </div>
                        <div className="pret-profile-readonly-item">
                            <span>Matricule</span>
                            <strong>{profile?.matricule || user?.matricule || '—'}</strong>
                        </div>
                        <div className="pret-profile-readonly-item">
                            <span>Profil système</span>
                            <strong>{profile?.profil || user?.profil || '—'}</strong>
                        </div>
                        <div className="pret-profile-readonly-item">
                            <span>Dernière connexion</span>
                            <strong>{formatDateTime(profile?.derniereConnexion)}</strong>
                        </div>
                    </div>

                    {loadingProfile ? (
                        <div style={{ padding: '16px 0', color: 'var(--muted)', fontSize: 13.5 }}>
                            Chargement de vos informations…
                        </div>
                    ) : (
                        <form onSubmit={handleSaveInfo} className="pret-stack" style={{ gap: 14 }}>
                            <div className="pret-formgrid">
                                <div className="pret-field">
                                    <label htmlFor="bo-profile-prenom">Prénom *</label>
                                    <input
                                        id="bo-profile-prenom"
                                        type="text"
                                        value={prenom}
                                        onChange={(e) => setPrenom(e.target.value)}
                                        placeholder="Votre prénom"
                                        disabled={savingInfo}
                                        required
                                    />
                                </div>

                                <div className="pret-field">
                                    <label htmlFor="bo-profile-nom">Nom *</label>
                                    <input
                                        id="bo-profile-nom"
                                        type="text"
                                        value={nom}
                                        onChange={(e) => setNom(e.target.value)}
                                        placeholder="Votre nom"
                                        disabled={savingInfo}
                                        required
                                    />
                                </div>

                                <div className="pret-field full">
                                    <label htmlFor="bo-profile-email">Adresse e-mail</label>
                                    <input
                                        id="bo-profile-email"
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="exemple@finances.gov.ma"
                                        disabled={savingInfo}
                                    />
                                </div>
                            </div>

                            {infoError && <div className="pret-field-error">{infoError}</div>}

                            <div className="pret-actions" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
                                {isInfoDirty && (
                                    <button
                                        type="button"
                                        className="pret-btn secondary"
                                        onClick={handleResetInfo}
                                        disabled={savingInfo}
                                    >
                                        Annuler
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    className="pret-btn navy"
                                    disabled={savingInfo || !isInfoDirty}
                                >
                                    <PretIcon name="check" size={15} />
                                    {savingInfo ? 'Enregistrement…' : 'Enregistrer les modifications'}
                                </button>
                            </div>
                        </form>
                    )}
                </section>

                {/* Change Password Panel */}
                <section className="pret-panel">
                    <div className="pret-panel-head">
                        <h3 className="pret-panel-title">Sécurité & mot de passe</h3>
                        <span className="pret-badge pink">
                            <PretIcon name="key" size={12} /> Mot de passe
                        </span>
                    </div>

                    <form onSubmit={handleChangePassword} className="pret-stack" style={{ gap: 14 }}>
                        <div className="pret-field">
                            <label htmlFor="bo-old-pwd">Ancien mot de passe *</label>
                            <div className="pret-pwd-wrap">
                                <input
                                    id="bo-old-pwd"
                                    type={showOld ? 'text' : 'password'}
                                    value={oldPassword}
                                    onChange={(e) => {
                                        setOldPassword(e.target.value);
                                        if (pwdErrors.oldPassword) {
                                            setPwdErrors((prev) => ({ ...prev, oldPassword: undefined }));
                                        }
                                    }}
                                    placeholder="Saisissez votre mot de passe actuel"
                                    disabled={savingPwd}
                                    autoComplete="current-password"
                                />
                                <button
                                    type="button"
                                    className="pret-pwd-toggle"
                                    onClick={() => setShowOld((v) => !v)}
                                    aria-label={showOld ? 'Masquer' : 'Afficher'}
                                >
                                    <PretIcon name={showOld ? 'eyeOff' : 'eye'} size={16} />
                                </button>
                            </div>
                            {pwdErrors.oldPassword && (
                                <span className="pret-field-error">{pwdErrors.oldPassword}</span>
                            )}
                        </div>

                        <div className="pret-field">
                            <label htmlFor="bo-new-pwd">Nouveau mot de passe *</label>
                            <div className="pret-pwd-wrap">
                                <input
                                    id="bo-new-pwd"
                                    type={showNew ? 'text' : 'password'}
                                    value={newPassword}
                                    onChange={(e) => {
                                        setNewPassword(e.target.value);
                                        if (pwdErrors.newPassword) {
                                            setPwdErrors((prev) => ({ ...prev, newPassword: undefined }));
                                        }
                                    }}
                                    placeholder="Saisissez votre nouveau mot de passe"
                                    disabled={savingPwd}
                                    autoComplete="new-password"
                                />
                                <button
                                    type="button"
                                    className="pret-pwd-toggle"
                                    onClick={() => setShowNew((v) => !v)}
                                    aria-label={showNew ? 'Masquer' : 'Afficher'}
                                >
                                    <PretIcon name={showNew ? 'eyeOff' : 'eye'} size={16} />
                                </button>
                            </div>

                            {newPassword && (
                                <div className="pret-pwd-strength">
                                    <div className="pret-pwd-strength-bar">
                                        <div
                                            className="pret-pwd-strength-fill"
                                            style={{
                                                width: `${strengthPercent}%`,
                                                backgroundColor: strengthMeta.color,
                                            }}
                                        />
                                    </div>
                                    <span style={{ fontSize: 12, fontWeight: 700, color: strengthMeta.color }}>
                                        {strengthMeta.label}
                                    </span>
                                </div>
                            )}

                            <div className="pret-pwd-criteria">
                                {PASSWORD_CRITERIA.map((c) => {
                                    const ok = c.test(newPassword);
                                    return (
                                        <div key={c.id} className={`pret-pwd-criterion${ok ? ' valid' : ''}`}>
                                            <PretIcon name={ok ? 'check' : 'close'} size={13} />
                                            <span>{c.label}</span>
                                        </div>
                                    );
                                })}
                            </div>

                            {pwdErrors.newPassword && (
                                <span className="pret-field-error">{pwdErrors.newPassword}</span>
                            )}
                        </div>

                        <div className="pret-field">
                            <label htmlFor="bo-confirm-pwd">Confirmer le nouveau mot de passe *</label>
                            <div className="pret-pwd-wrap">
                                <input
                                    id="bo-confirm-pwd"
                                    type={showConfirm ? 'text' : 'password'}
                                    value={confirmPassword}
                                    onChange={(e) => {
                                        setConfirmPassword(e.target.value);
                                        if (pwdErrors.confirmPassword) {
                                            setPwdErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                                        }
                                    }}
                                    placeholder="Confirmez votre nouveau mot de passe"
                                    disabled={savingPwd}
                                    autoComplete="new-password"
                                />
                                <button
                                    type="button"
                                    className="pret-pwd-toggle"
                                    onClick={() => setShowConfirm((v) => !v)}
                                    aria-label={showConfirm ? 'Masquer' : 'Afficher'}
                                >
                                    <PretIcon name={showConfirm ? 'eyeOff' : 'eye'} size={16} />
                                </button>
                            </div>

                            {confirmPassword && newPassword && (
                                newPassword === confirmPassword ? (
                                    <span className="pret-field-ok">
                                        <PretIcon name="check" size={13} /> Les mots de passe correspondent
                                    </span>
                                ) : (
                                    <span className="pret-field-error">
                                        Les mots de passe ne correspondent pas
                                    </span>
                                )
                            )}
                            {pwdErrors.confirmPassword && (
                                <span className="pret-field-error">{pwdErrors.confirmPassword}</span>
                            )}
                        </div>

                        <div className="pret-actions" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
                            <button type="submit" className="pret-btn" disabled={savingPwd}>
                                <PretIcon name="key" size={15} />
                                {savingPwd ? 'Modification…' : 'Changer le mot de passe'}
                            </button>
                        </div>
                    </form>
                </section>
            </div>
        </div>
    );
};

export default PretProfilePage;
