import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";

import DashboardPage from "@/pages/DashboardPage";
import DroidsPage from "@/pages/DroidsPage";
import SkillsPage from "@/pages/SkillsPage";
import CommandsPage from "@/pages/CommandsPage";
import HooksPage from "@/pages/HooksPage";
import AgentsPage from "@/pages/AgentsPage";
import ModelsPage from "@/pages/ModelsPage";
import SettingsPage from "@/pages/SettingsPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/droids" element={<DroidsPage />} />
          <Route path="/skills" element={<SkillsPage />} />
          <Route path="/commands" element={<CommandsPage />} />
          <Route path="/hooks" element={<HooksPage />} />
          <Route path="/agents" element={<AgentsPage />} />
          <Route path="/models" element={<ModelsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
