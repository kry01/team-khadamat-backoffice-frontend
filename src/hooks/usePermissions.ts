// hooks/usePermissions.ts
import { useAuth } from './AuthContext';

export const usePermissions = () => {
  const { user, permissions } = useAuth();

  return {
    // Vérifications spécifiques
    canRejectOrSelect: permissions?.peutRejeterOuSelectionner ?? false,
    canGenerateOV: permissions?.peutGenererOV ?? false,
    canView: permissions?.peutConsulter ?? false,
    canExport: permissions?.peutExporter ?? false,
    isAdmin: permissions?.estAdmin ?? false,
    
    // Vérifications de profil directes
    isDPS: user?.profil === 'DPS',
    isDAF: user?.profil === 'DAF',
    isConsultation: user?.profil === 'CONSULTATION',
    
    // Utilisateur connecté
    user,
    permissions
  };
};