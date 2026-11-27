import type { RouteObject } from "react-router-dom";
import ChatbotLayout from "./ChatbotLayout";
import ChatbotDashboardPage from "./ChatbotDashboardPage";
import UnansweredQuestionsPage from "./UnansweredQuestionsPage";
import ChatHistoryPage from "./ChatHistoryPage";
import FaqEntriesPage from "./FaqEntriesPage";

/** Routes à monter sous /chatbot (voir README pour <Routes> JSX). */
export const chatbotRoutes: RouteObject = {
    path: "chatbot",
    element: <ChatbotLayout />,
    children: [
        { index: true, element: <ChatbotDashboardPage /> },
        { path: "a-traiter", element: <UnansweredQuestionsPage /> },
        { path: "historique", element: <ChatHistoryPage /> },
        { path: "reponses", element: <FaqEntriesPage /> },
    ],
};
