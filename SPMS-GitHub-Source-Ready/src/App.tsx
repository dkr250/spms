import React from 'react';
import { SPMSProvider, useSPMS } from './context/SPMSContext';
import { Header } from './components/common/Header';
import { ToastContainer } from './components/common/ToastContainer';
import { AdminPortal } from './components/admin/AdminPortal';
import { EngineerPortal } from './components/engineer/EngineerPortal';
import { SupervisorPortal } from './components/supervisor/SupervisorPortal';

import { LoginPage } from './components/auth/LoginPage';

const AppContent: React.FC = () => {
  const { currentPortal, currentUser, isAuthenticated, authReady } = useSPMS();

  if (!authReady) {
    return <div className="min-h-screen bg-[#0A192F] flex items-center justify-center text-slate-300 text-sm">Connecting securely to Silverstar SPMS...</div>;
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-900 text-slate-100">
        <LoginPage />
        <ToastContainer />
      </div>
    );
  }

  // Strict role-specific portal rendering
  const renderRolePortal = () => {
    // Supervisors route strictly to their assigned construction site view
    if (currentUser.role === 'Supervisor') {
      return <SupervisorPortal />;
    }
    // Engineers route directly to their engineer management and review portal
    if (currentUser.role === 'Engineer') {
      return <EngineerPortal />;
    }
    // Admins route directly to admin dashboard & user management, but can inspect other views
    if (currentPortal === 'engineer') return <EngineerPortal />;
    if (currentPortal === 'supervisor') return <SupervisorPortal />;
    return <AdminPortal />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-amber-500 selection:text-slate-950">
      <Header />
      <main className="flex-1">
        {renderRolePortal()}
      </main>
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <SPMSProvider>
      <AppContent />
    </SPMSProvider>
  );
}
