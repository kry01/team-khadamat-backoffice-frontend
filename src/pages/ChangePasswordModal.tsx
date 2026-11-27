// components/ChangePasswordModal.tsx
import React, { useState } from 'react';
import { BiLock, BiShow, BiHide, BiCheckCircle, BiXCircle } from 'react-icons/bi';
import { GestionnaireApi } from '../api/GestionnaireApi';
import AlertModal from '../components/AlertModal';
import '../style/ChangePasswordModal.css';
interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: number;
  onSuccess?: () => void;
}

const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onClose,
  userId,
  onSuccess
}) => {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{
    oldPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
    general?: string;
  }>({});
  
  const [showAlert, setShowAlert] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    type: 'info' as 'info' | 'warning' | 'success' | 'error'
  });

  // Critères de validation du mot de passe
  const passwordCriteria = [
    { id: 1, label: 'Au moins 8 caractères', test: (pwd: string) => pwd.length >= 8 },
    { id: 2, label: 'Au moins une lettre majuscule', test: (pwd: string) => /[A-Z]/.test(pwd) },
    { id: 3, label: 'Au moins une lettre minuscule', test: (pwd: string) => /[a-z]/.test(pwd) },
    { id: 4, label: 'Au moins un chiffre', test: (pwd: string) => /\d/.test(pwd) },
    { id: 5, label: 'Au moins un caractère spécial', test: (pwd: string) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd) },
  ];

  const validateForm = (): boolean => {
    const newErrors: typeof errors = {};

    // Vérification ancien mot de passe
    if (!oldPassword.trim()) {
      newErrors.oldPassword = 'L\'ancien mot de passe est requis';
    }

    // Vérification nouveau mot de passe
    if (!newPassword.trim()) {
      newErrors.newPassword = 'Le nouveau mot de passe est requis';
    } else {
      // Vérifier les critères
      const failedCriteria = passwordCriteria.filter(c => !c.test(newPassword));
      if (failedCriteria.length > 0) {
        newErrors.newPassword = 'Le mot de passe ne respecte pas tous les critères';
      }
    }

    // Vérification confirmation
    if (!confirmPassword.trim()) {
      newErrors.confirmPassword = 'La confirmation du mot de passe est requise';
    } else if (newPassword !== confirmPassword) {
      newErrors.confirmPassword = 'Les mots de passe ne correspondent pas';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setLoading(true);
    setErrors({});

    try {
      await GestionnaireApi.changePassword(userId, oldPassword, newPassword);
      
      setAlertConfig({
        title: 'Succès',
        message: 'Votre mot de passe a été modifié avec succès',
        type: 'success'
      });
      setShowAlert(true);
      
      // Réinitialiser le formulaire
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      
      if (onSuccess) onSuccess();
      
      // Fermer le modal après 2 secondes
      setTimeout(() => {
        setShowAlert(false);
        onClose();
      }, 2000);
      
    } catch (error: any) {
      console.error('Erreur changement mot de passe:', error);
      
      if (error.response?.status === 400) {
        setErrors({
          oldPassword: 'Ancien mot de passe incorrect'
        });
      } else {
        setAlertConfig({
          title: 'Erreur',
          message: 'Une erreur est survenue lors du changement de mot de passe',
          type: 'error'
        });
        setShowAlert(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const getPasswordStrength = (): {
    score: number;
    label: string;
    color: string;
  } => {
    if (!newPassword) return { score: 0, label: 'Non défini', color: '#ccc' };
    
    const passedCriteria = passwordCriteria.filter(c => c.test(newPassword)).length;
    const score = (passedCriteria / passwordCriteria.length) * 100;
    
    if (score < 40) return { score, label: 'Faible', color: '#ff4444' };
    if (score < 70) return { score, label: 'Moyen', color: '#ffbb33' };
    return { score, label: 'Fort', color: '#00C851' };
  };

  if (!isOpen) return null;

  const passwordStrength = getPasswordStrength();

  return (
    <>
      <div className="ch-modal-overlay" onClick={onClose}>
        <div className="ch-modal-content change-password-modal" onClick={(e) => e.stopPropagation()}>
          <div className="ch-modal-header">
            <h3>
              <BiLock className="me-2" />
              Changer le mot de passe
            </h3>
            <button className="ch-modal-close" onClick={onClose}>&times;</button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="ch-modal-body">
              {/* Ancien mot de passe */}
              <div className="ch-form-group">
                <label htmlFor="oldPassword">Ancien mot de passe</label>
                <div className="password-input-wrapper">
                  <input
                    type={showOldPassword ? 'text' : 'password'}
                    id="oldPassword"
                    className={`form-control ${errors.oldPassword ? 'error' : ''}`}
                    value={oldPassword}
                    onChange={(e) => {
                      setOldPassword(e.target.value);
                      if (errors.oldPassword) setErrors({ ...errors, oldPassword: undefined });
                    }}
                    placeholder="Entrez votre ancien mot de passe"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowOldPassword(!showOldPassword)}
                    disabled={loading}
                  >
                    {showOldPassword ? <BiHide /> : <BiShow />}
                  </button>
                </div>
                {errors.oldPassword && (
                  <p className="error-text">{errors.oldPassword}</p>
                )}
              </div>

              {/* Nouveau mot de passe */}
              <div className="ch-form-group">
                <label htmlFor="newPassword">Nouveau mot de passe</label>
                <div className="password-input-wrapper">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    id="newPassword"
                    className={`form-control ${errors.newPassword ? 'error' : ''}`}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (errors.newPassword) setErrors({ ...errors, newPassword: undefined });
                    }}
                    placeholder="Entrez votre nouveau mot de passe"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    disabled={loading}
                  >
                    {showNewPassword ? <BiHide /> : <BiShow />}
                  </button>
                </div>
                
                {/* Indicateur de force du mot de passe */}
                {newPassword && (
                  <div className="password-strength">
                    <div className="strength-bar">
                      <div 
                        className="strength-fill"
                        style={{ 
                          width: `${passwordStrength.score}%`,
                          backgroundColor: passwordStrength.color
                        }}
                      />
                    </div>
                    <span className="strength-label" style={{ color: passwordStrength.color }}>
                      Force: {passwordStrength.label}
                    </span>
                  </div>
                )}

                {/* Liste des critères */}
                <div className="password-criteria">
                  {passwordCriteria.map((criterion) => (
                    <div 
                      key={criterion.id} 
                      className={`criterion ${criterion.test(newPassword) ? 'valid' : ''}`}
                    >
                      {criterion.test(newPassword) ? (
                        <BiCheckCircle className="valid-icon" />
                      ) : (
                        <BiXCircle className="invalid-icon" />
                      )}
                      <span>{criterion.label}</span>
                    </div>
                  ))}
                </div>

                {errors.newPassword && (
                  <p className="error-text">{errors.newPassword}</p>
                )}
              </div>

              {/* Confirmation */}
              <div className="ch-form-group">
                <label htmlFor="confirmPassword">Confirmer le mot de passe</label>
                <div className="password-input-wrapper">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    id="confirmPassword"
                    className={`form-control ${errors.confirmPassword ? 'error' : ''}`}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errors.confirmPassword) setErrors({ ...errors, confirmPassword: undefined });
                    }}
                    placeholder="Confirmez votre nouveau mot de passe"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    disabled={loading}
                  >
                    {showConfirmPassword ? <BiHide /> : <BiShow />}
                  </button>
                </div>
                
                {/* Indicateur de correspondance */}
                {confirmPassword && newPassword && (
                  <div className={`match-indicator ${newPassword === confirmPassword ? 'match' : 'no-match'}`}>
                    {newPassword === confirmPassword ? (
                      <>
                        <BiCheckCircle /> Les mots de passe correspondent
                      </>
                    ) : (
                      <>
                        <BiXCircle /> Les mots de passe ne correspondent pas
                      </>
                    )}
                  </div>
                )}
                
                {errors.confirmPassword && (
                  <p className="error-text">{errors.confirmPassword}</p>
                )}
              </div>
            </div>

            <div className="ch-modal-footer">
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={onClose}
                disabled={loading}
              >
                Annuler
              </button>
              <button 
                type="submit" 
                className="btn btn-primary"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" />
                    Modification...
                  </>
                ) : (
                  'Changer le mot de passe'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      <AlertModal
        isOpen={showAlert}
        onClose={() => setShowAlert(false)}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type as any}
        confirmText="Fermer"
      />
    </>
  );
};

export default ChangePasswordModal;