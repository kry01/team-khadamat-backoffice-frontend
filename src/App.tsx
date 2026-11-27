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

                    <Route path="/" element={<Navigate to="/backoffice" />} />
                </Routes>
            </Router>
        </AuthProvider>
    )
}

export default App