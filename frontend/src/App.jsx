import { Routes, Route, Navigate } from "react-router-dom";
import AppShell from "@/components/dashboard/AppShell";
import HomeView from "@/views/HomeView";
import LoginView from "@/views/LoginView";
import RegisterView from "@/views/RegisterView";
import DashboardOverviewView from "@/views/dashboard/DashboardOverviewView";
import WorkspaceHomeView from "@/views/dashboard/WorkspaceHomeView";
import AIAssistantView from "@/views/dashboard/AIAssistantView";
import KnowledgeBaseView from "@/views/dashboard/KnowledgeBaseView";
import ProductsView from "@/views/dashboard/ProductsView";
import CategoriesView from "@/views/dashboard/CategoriesView";
import InventoryView from "@/views/dashboard/InventoryView";
import WarehousesView from "@/views/dashboard/WarehousesView";
import TransfersView from "@/views/dashboard/TransfersView";
import ExpiryView from "@/views/dashboard/ExpiryView";
import SuppliersView from "@/views/dashboard/SuppliersView";
import PurchasesView from "@/views/dashboard/PurchasesView";
import SalesView from "@/views/dashboard/SalesView";
import NotificationsView from "@/views/dashboard/NotificationsView";
import AnalyticsView from "@/views/dashboard/AnalyticsView";
import SettingsView from "@/views/dashboard/SettingsView";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeView />} />
      <Route path="/login" element={<LoginView />} />
      <Route path="/register" element={<RegisterView />} />

      <Route path="/dashboard" element={<AppShell />}>
        <Route index element={<DashboardOverviewView />} />
        <Route path="home" element={<WorkspaceHomeView />} />
        <Route path="ai-assistant" element={<AIAssistantView />} />
        <Route path="knowledge-base" element={<KnowledgeBaseView />} />
        <Route path="products" element={<ProductsView />} />
        <Route path="categories" element={<CategoriesView />} />
        <Route path="inventory" element={<InventoryView />} />
        <Route path="warehouses" element={<WarehousesView />} />
        <Route path="transfers" element={<TransfersView />} />
        <Route path="expiry" element={<ExpiryView />} />
        <Route path="suppliers" element={<SuppliersView />} />
        <Route path="purchases" element={<PurchasesView />} />
        <Route path="sales" element={<SalesView />} />
        <Route path="notifications" element={<NotificationsView />} />
        <Route path="analytics" element={<AnalyticsView />} />
        <Route path="settings" element={<SettingsView />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
