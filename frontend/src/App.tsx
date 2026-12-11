import React from 'react';
import { ResqnetProvider, useResqnet } from './context/ResqnetContext';
import { Layout } from './components/Layout';
import { ToastContainer } from './components/ToastContainer';
import { ReportDetailModal } from './components/ReportDetailModal';
import { LoginPage } from './pages/LoginPage';
import { MainDashboardPage } from './pages/MainDashboardPage';
import { FieldVolunteerPortalPage } from './pages/FieldVolunteerPortalPage';
import { SubmitReportPage } from './pages/SubmitReportPage';
import { SyncQueuePage } from './pages/SyncQueuePage';
import { EmergencyReportsPage } from './pages/EmergencyReportsPage';
import { LiveDisasterMapPage } from './pages/LiveDisasterMapPage';
import { VolunteerAssignmentPage } from './pages/VolunteerAssignmentPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { NetworkSimulatorPage } from './pages/NetworkSimulatorPage';
import { SettingsPage } from './pages/SettingsPage';

const AppRouter: React.FC = () => {
  const { session, activePage } = useResqnet();

  if (!session || activePage === 'login') {
    return (
      <>
        <LoginPage />
        <ToastContainer />
      </>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <MainDashboardPage />;
      case 'volunteer-portal':
        return <FieldVolunteerPortalPage />;
      case 'submit-report':
        return <SubmitReportPage />;
      case 'sync-queue':
        return <SyncQueuePage />;
      case 'reports':
        return <EmergencyReportsPage />;
      case 'map':
        return <LiveDisasterMapPage />;
      case 'assignments':
        return <VolunteerAssignmentPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'network-simulator':
        return <NetworkSimulatorPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <MainDashboardPage />;
    }
  };

  return (
    <Layout>
      {renderPage()}
      <ReportDetailModal />
      <ToastContainer />
    </Layout>
  );
};

export function App() {
  return (
    <ResqnetProvider>
      <AppRouter />
    </ResqnetProvider>
  );
}

export default App;
