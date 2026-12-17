import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ConfirmHost, Toaster } from '@/components/ui/feedback';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { useUIStore } from '@/store/uiStore';
import Dashboard from '@/pages/Dashboard';
import Projects from '@/pages/Projects';
import ProjectDetails from '@/pages/ProjectDetails';
import PlatformDetails from '@/pages/PlatformDetails';
import OPDetails from '@/pages/OPDetails';
import Calendar from '@/pages/Calendar';
import Tasks from '@/pages/Tasks';
import Notes from '@/pages/Notes';
import Reports from '@/pages/Reports';
import Settings from '@/pages/Settings';

export default function App() {
  const dateFormat = useUIStore((s) => s.dateFormat);
  useEffect(() => {
    // Dexie opens (and migrates) the database lazily on first query.
    useProjectStore.getState().load().catch(console.error);
    useOpStore.getState().load().catch(console.error);
  }, []);

  return (
    <HashRouter key={dateFormat}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:projectId" element={<ProjectDetails />} />
          <Route path="projects/:projectId/platforms/:platformId" element={<PlatformDetails />} />
          <Route path="projects/:projectId/platforms/:platformId/ops/:opId" element={<OPDetails />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="notes" element={<Notes />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <Toaster />
      <ConfirmHost />
    </HashRouter>
  );
}
