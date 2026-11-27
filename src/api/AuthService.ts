/// <reference types="vite/client" />
// services/AuthService.js
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL ;
const PROJET_1_LOGIN_URL = import.meta.env.VITE_PROJET_1_LOGIN_URL ;

class AuthService {
    internalToken: string | null;
    externalToken: string | null;

    constructor() {
        this.internalToken = localStorage.getItem('internal_token');
        this.externalToken = localStorage.getItem('jwt_token');
    }

    /**
     * Échange le token externe contre un token interne
     */
    async exchangeToken() {
        const externalToken = this.getExternalToken();
        
        if (!externalToken) {
            console.log('Aucun token externe trouvé');
            return false;
        }

        try {
            const response = await axios.post(
                `${API_BASE_URL}/auth/exchange`,
                {},
                {
                    headers: {
                        'Authorization': `Bearer ${externalToken}`
                    }
                }
            );

            const { token, matricule, email, expiresInMinutes } = response.data;
            
            // Stocker le token interne
            localStorage.setItem('internal_token', token);
            localStorage.setItem('user_matricule', matricule);
            localStorage.setItem('user_email', email);
            localStorage.setItem('token_expires_in', expiresInMinutes);
            localStorage.setItem('token_expires_at', (Date.now() + (expiresInMinutes * 60 * 1000)).toString());
            
            this.internalToken = token;
            
            console.log(`Token échangé avec succès. Valide pour ${expiresInMinutes} minutes`);
            return true;
            
        } catch (error) {
            console.error('Erreur lors de l\'échange du token:', error);
            return false;
        }
    }

    /**
     * Vérifie si le token interne a expiré (localement)
     */
    isInternalTokenExpired() {
        const expiresAt = localStorage.getItem('token_expires_at');
        if (!expiresAt) return true;
        return Date.now() > parseInt(expiresAt);
    }

    getInternalToken() {
        return localStorage.getItem('internal_token');
    }

    getExternalToken() {
        return localStorage.getItem('jwt_token');
    }

    getUserMatricule() {
        return localStorage.getItem('user_matricule');
    }

    getUserEmail() {
        return localStorage.getItem('user_email');
    }

    isAuthenticated() {
        const token = this.getInternalToken();
        if (!token) return false;
        return !this.isInternalTokenExpired();
    }

    /**
     * Méthode de déconnexion centralisée
     * Appelle le backend pour blacklister le token et nettoie le stockage local
     */
    async logout() {
        const token = this.getInternalToken();
        
        // Appeler l'endpoint de déconnexion si un token existe
        if (token) {
            try {
                await axios.post(`${API_BASE_URL}/api/auth/logout`, {}, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
            } catch (error) {
                console.error('Erreur lors de la déconnexion backend:', error);
            }
        }
        
        // Nettoyer le stockage local
        this.clearStorage();
        
        // Rediriger vers la page de connexion du projet 1
        //window.location.replace(PROJET_1_LOGIN_URL);
    }

    /**
     * Déconnexion silencieuse (sans redirection)
     */
    silentLogout() {
        const token = this.getInternalToken();
        
        if (token) {
            axios.post(`${API_BASE_URL}/api/auth/logout`, {}, {
                headers: { 'Authorization': `Bearer ${token}` }
            }).catch(() => {});
        }
        
        // this.clearStorage();
    }

    /**
     * Nettoie toutes les données du stockage local
     */
    clearStorage() {
        localStorage.removeItem('internal_token');
        localStorage.removeItem('jwt_token');
        localStorage.removeItem('user_matricule');
        localStorage.removeItem('user_email');
        localStorage.removeItem('token_expires_in');
        localStorage.removeItem('token_expires_at');
        
        this.internalToken = null;
        this.externalToken = null;
    }

    /**
     * Rafraîchit le token interne
     */
    async refreshToken() {
        const externalToken = this.getExternalToken();
        if (!externalToken) {
            return false;
        }
        return await this.exchangeToken();
    }
}

// Exporter une instance unique
export default new AuthService();