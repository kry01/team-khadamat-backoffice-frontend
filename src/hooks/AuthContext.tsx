// contexts/AuthContext.tsx
import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { GestionnaireApi } from '../api/GestionnaireApi';

interface User {
  id: number;
  username: string;
  nom: string;
  prenom: string;
  matricule: string;
  email?: string;
  profil: 'ADMIN' | 'DPS' | 'DAF' | 'CONSULTATION';
}

interface Permissions {
  peutRejeterOuSelectionner: boolean;
  peutGenererOV: boolean;
  peutConsulter: boolean;
  peutExporter: boolean;
  estAdmin: boolean;
}

interface AuthContextType {
  user: User | null;
  permissions: Permissions | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (patch: Partial<User>) => void;
  isAuthenticated: boolean;
}

const TOKEN_KEY = 'gestionnaire_token';
const USER_KEY = 'user';

// Lecture de l'expiration du JWT (pure ergonomie : le vrai contrôle est côté serveur)
const isTokenExpired = (token: string): boolean => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return !payload.exp || payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
};

const clearSession = () => {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<Permissions | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    setUser(null);
    setPermissions(null);
    clearSession();
  }, []);

  const fetchPermissions = async () => {
    const response = await GestionnaireApi.getPermissions();
    setPermissions(response.data);
  };

  useEffect(() => {
    const restore = async () => {
      const token = sessionStorage.getItem(TOKEN_KEY);
      const storedUser = sessionStorage.getItem(USER_KEY);

      if (!token || !storedUser || isTokenExpired(token)) {
        clearSession();
        setLoading(false);
        return;
      }

      try {
        setUser(JSON.parse(storedUser));
        await fetchPermissions();       // un 401 ici est géré par l'intercepteur d'api.ts
      } catch {
        logout();
      } finally {
        setLoading(false);              // on n'affiche l'app qu'une fois les permissions chargées
      }
    };
    restore();
  }, [logout]);

  const login = async (username: string, password: string) => {
    try {
      const { data } = await GestionnaireApi.login(username, password);
      const { token, ...userData } = data;   // le jeton n'est pas dupliqué dans l'objet user
      console.log('login data', data);
      sessionStorage.setItem(TOKEN_KEY, token);
      sessionStorage.setItem(USER_KEY, JSON.stringify(userData));
      if (!token) throw new Error('Réponse de connexion invalide');

      setUser(userData);
      await fetchPermissions();
    } catch (error: any) {
      logout();
      const status = error?.response?.status;
      if (status === 401) throw new Error('Identifiants incorrects');
      if (status === 429) throw new Error('Trop de tentatives, réessayez dans quelques minutes');
      throw new Error('Erreur de connexion au serveur');
    }
  };

  const updateUser = useCallback((patch: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      sessionStorage.setItem(USER_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = {
    user,
    permissions,
    loading,
    login,
    logout,
    updateUser,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};