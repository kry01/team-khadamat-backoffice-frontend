import React, { useEffect } from 'react';
import '../style/AlertModal.css';

interface AlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message: string | React.ReactNode;
  type?: "info" | "success" | "warning" | "error";
  showIcon?: boolean;
  confirmText?: string;
  showCancelButton?: boolean;
  cancelText?: string;
  onConfirm?: () => void;
  autoClose?: boolean;
  autoCloseDelay?: number;
  overlayClose?: boolean;
}

const AlertModal: React.FC<AlertModalProps> = ({ 
  isOpen, 
  onClose, 
  title = "Information",
  message,
  type = "info", // "info", "success", "warning", "error"
  showIcon = true,
  confirmText = "OK",
  showCancelButton = false,
  cancelText = "Annuler",
  onConfirm,
  autoClose = false,
  autoCloseDelay = 3000,
  overlayClose = true
}) => {
  
  // Fermeture automatique
  useEffect(() => {
    if (autoClose && isOpen) {
      const timer = setTimeout(() => {
        onClose();
      }, autoCloseDelay);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoClose, autoCloseDelay, onClose]);

  // Empêcher le scroll quand la modale est ouverte
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [isOpen]);

  // Fermeture en cliquant sur l'overlay
  const handleOverlayClick = (e:any) => {
    if (overlayClose && e.target === e.currentTarget) {
      onClose();
    }
  };

  // Gérer la confirmation
  const handleConfirm = () => {
    if (onConfirm) {
      onConfirm();
    }
    onClose();
  };

  if (!isOpen) return null;

  // Déterminer l'icône selon le type
  const getIcon = () => {
    switch (type) {
      case 'success':
        return 'bi bi-check-circle-fill';
      case 'warning':
        return 'bi bi-exclamation-triangle-fill';
      case 'error':
        return 'bi bi-x-circle-fill';
      case 'info':
      default:
        return 'bi bi-info-circle-fill';
    }
  };

  // Déterminer la couleur selon le type
  const getColorClass = () => {
    switch (type) {
      case 'success':
        return 'alert-modal-success';
      case 'warning':
        return 'alert-modal-warning';
      case 'error':
        return 'alert-modal-error';
      case 'info':
      default:
        return 'alert-modal-info';
    }
  };

  return (
    <div className="alert-modal-overlay" onClick={handleOverlayClick}>
      <div className={`alert-modal ${getColorClass()}`}>
        {/* En-tête */}
        <div className="alert-modal-header">
          {showIcon && (
            <div className="alert-modal-icon">
              <i className={getIcon()}></i>
            </div>
          )}
          <h3 className="alert-modal-title">{title}</h3>
          <button 
            className="alert-modal-close" 
            onClick={onClose}
            aria-label="Fermer"
          >
            <i className="bi bi-x-lg"></i>
          </button>
        </div>

        {/* Corps du message */}
        <div className="alert-modal-body">
          <div className="alert-modal-message">
            {typeof message === 'string' ? (
              <p>{message}</p>
            ) : (
              message
            )}
          </div>
        </div>

        {/* Pied de page avec boutons */}
        <div className="alert-modal-footer">
          {showCancelButton && (
            <button 
              className="alert-modal-btn alert-modal-btn-cancel"
              onClick={onClose}
            >
              {cancelText}
            </button>
          )}
          <button 
            className="alert-modal-btn alert-modal-btn-confirm"
            onClick={handleConfirm}
            autoFocus
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AlertModal;