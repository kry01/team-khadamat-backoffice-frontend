// LoginPage.tsx
import React, { useState } from 'react';
import { useAuth } from '../hooks/AuthContext';
import { BiUser, BiLock, BiShow, BiHide } from 'react-icons/bi';
import AlertModal from '../components/AlertModal';
import { useNavigate } from 'react-router-dom';
import '../style/LoginPage.css'; // Nous allons créer ce fichier

const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showAlert, setShowAlert] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: '',
    message: '',
    type: 'error' as 'error' | 'info' | 'success' | 'warning'
  });

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!username || !password) {
      setAlertConfig({
        title: 'Champs requis',
        message: 'Veuillez remplir tous les champs',
        type: 'warning'
      });
      setShowAlert(true);
      return;
    }

    try {
      setLoading(true);
      await login(username, password);
      // Redirection vers le backoffice
      //window.location.href = '/backoffice';
      navigate('/backoffice');
    } catch (error) {
      setAlertConfig({
        title: 'Erreur de connexion',
        message: 'Nom d\'utilisateur ou mot de passe incorrect',
        type: 'error'
      });
      setShowAlert(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-container">
        {/* Logo et titre */}
        <div className="login-header">
          <img src="/FOSMEFLOGO.jpg" alt="FOSMEF Logo" className="login-logo" />
          <h2>Backoffice Prestations</h2>
        </div>

        {/* Formulaire de connexion */}
        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="username">
              <BiUser className="input-icon" />
              Nom d'utilisateur
            </label>
            <input
              type="text"
              id="username"
              className="form-control"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Entrez votre nom d'utilisateur"
              autoComplete="username"
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">
              <BiLock className="input-icon" />
              Mot de passe
            </label>
            <div className="password-input-wrapper">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Entrez votre mot de passe"
                autoComplete="current-password"
                disabled={loading}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                disabled={loading}
              >
                {showPassword ? <BiHide /> : <BiShow />}
              </button>
            </div>
          </div>

          <button 
            type="submit" 
            className="btn-login"
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" />
                Connexion en cours...
              </>
            ) : (
              'Se connecter'
            )}
          </button>
        </form>

       
      </div>

      <AlertModal
        isOpen={showAlert}
        onClose={() => setShowAlert(false)}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        confirmText="Fermer"
      />
    </div>
  );
};

export default LoginPage;