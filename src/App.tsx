import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import './App.css'
import BackofficeEstivage from './pages/BackofficeEstivage'
import BackofficeEstivageHorsEte from './pages/BackofficeEstivageHorsEte'
import BackofficeSubventionPc from './pages/BackofficeSubventionPc'
import ChatbotLayout from './pages/chatbot/ChatbotLayout'
import ChatbotDashboardPage from './pages/chatbot/ChatbotDashboardPage'
import UnansweredQuestionsPage from './pages/chatbot/UnansweredQuestionsPage'
import ChatHistoryPage from './pages/chatbot/ChatHistoryPage'
import FaqEntriesPage from './pages/chatbot/FaqEntriesPage'
import PretLayout from './pages/pret/PretLayout'
import PretDashboardPage from './pages/pret/PretDashboardPage'
import PretRequestsPage from './pages/pret/PretRequestsPage'
import PretRequestDetailPage from './pages/pret/PretRequestDetailPage'
import PretTypesPage from './pages/pret/PretTypesPage'
import PretTypeEditorPage from './pages/pret/PretTypeEditorPage'
import PretPrestationsPage from './pages/pret/PretPrestationsPage'
import PretPrestationEditorPage from './pages/pret/PretPrestationEditorPage'
import PretParametersPage from './pages/pret/PretParametersPage'
import PretUsersPage from './pages/pret/PretUsersPage'
import PretAdherentsPage from './pages/pret/PretAdherentsPage'
import PretRolesPage from './pages/pret/PretRolesPage'
import PretProfilePage from './pages/pret/PretProfilePage'
import { PretPermissionGuard } from './hooks/pret/PretAccessContext'
import { AuthProvider, useAuth } from './hooks/AuthContext'
import LoginPage from './pages/LoginPage'
import DashboardPrestations from './pages/DashboardPrestations'

import type { JSX } from 'react';



import type { Profil } from './api/GestionnaireApi';

const ProtectedRoute = ({ children, roles }: { children: JSX.Element; roles?: Profil[] }) => {
    const { isAuthenticated, loading, user } = useAuth();

    if (loading) return <div>Chargement...</div>;
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    if (roles && user && !roles.includes(user.profil)) return <Navigate to="/backoffice" replace />;
    return children;
};

function App() {
    return (
        <AuthProvider>
            <Router>
                <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route
                        path="/backoffice/ete"
                        element={
                            <ProtectedRoute>
                                <BackofficeEstivage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/backoffice/horsEte"
                        element={
                            <ProtectedRoute>
                                <BackofficeEstivageHorsEte />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/backoffice/subvention-pc"
                        element={
                            <ProtectedRoute>
                                <BackofficeSubventionPc />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/backoffice"
                        element={
                            <ProtectedRoute>
                                <DashboardPrestations />
                            </ProtectedRoute>
                        }
                    />

                    {/* Assistant des adhérents : ChatbotLayout affiche les onglets,
                        les pages ci-dessous s'affichent dans son <Outlet /> */}
                    <Route
                        path="/backoffice/chatbot"
                        element={
                            <ProtectedRoute>
                                <ChatbotLayout />
                            </ProtectedRoute>
                        }
                    >
                        <Route index element={<ChatbotDashboardPage />} />
                        <Route path="a-traiter" element={<UnansweredQuestionsPage />} />
                        <Route path="historique" element={<ChatHistoryPage />} />
                        <Route path="reponses" element={<FaqEntriesPage />} />
                    </Route>

                    {/* Module Prêts & Dons paramétrables */}
                    <Route
                        path="/backoffice/pret"
                        element={
                            <ProtectedRoute>
                                <PretLayout />
                            </ProtectedRoute>
                        }
                    >
                        <Route index element={<PretDashboardPage />} />
                        <Route path="demandes" element={<PretPermissionGuard permission="requests:read"><PretRequestsPage /></PretPermissionGuard>} />
                        <Route path="demandes/:id" element={<PretPermissionGuard permission="requests:read"><PretRequestDetailPage /></PretPermissionGuard>} />
                        <Route path="types" element={<PretPermissionGuard permission="configuration:read"><PretTypesPage /></PretPermissionGuard>} />
                        <Route path="types/:id" element={<PretPermissionGuard permission="configuration:read"><PretTypeEditorPage /></PretPermissionGuard>} />
                        <Route path="prestations" element={<PretPermissionGuard permission="configuration:read"><PretPrestationsPage /></PretPermissionGuard>} />
                        <Route path="prestations/versions/:versionId" element={<PretPermissionGuard permission="configuration:read"><PretPrestationEditorPage /></PretPermissionGuard>} />
                        <Route path="prestations/:id" element={<PretPermissionGuard permission="configuration:read"><PretPrestationEditorPage /></PretPermissionGuard>} />
                        <Route path="parametres" element={<PretPermissionGuard permission="configuration:read"><PretParametersPage /></PretPermissionGuard>} />
                        <Route path="utilisateurs" element={<PretPermissionGuard permission="users:read"><PretUsersPage /></PretPermissionGuard>} />
                        <Route path="adherents" element={<PretPermissionGuard permission="members:read"><PretAdherentsPage /></PretPermissionGuard>} />
                        <Route path="roles" element={<PretPermissionGuard permission="roles:read"><PretRolesPage /></PretPermissionGuard>} />
                        <Route path="profil" element={<PretProfilePage />} />
                    </Route>

                    <Route path="/" element={<Navigate to="/backoffice" />} />
                </Routes>
            </Router>
        </AuthProvider>
    )
}

export default App