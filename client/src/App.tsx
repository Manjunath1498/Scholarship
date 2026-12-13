import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Layout, NavTab } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { ScholarshipsPage } from './pages/ScholarshipsPage';
import { ApplicationsPage } from './pages/ApplicationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { ReviewerDashboard } from './pages/ReviewerDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminScholarshipsPage } from './pages/AdminScholarshipsPage';
import { AdminDisbursementsPage } from './pages/AdminDisbursementsPage';
import { AdminAuditPage } from './pages/AdminAuditPage';
import { DownloadsPage } from './pages/DownloadsPage';
import { BookPreloader } from './components/BookPreloader';

function AppShell() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>('overview');

  useEffect(() => {
    if (!user) return;
    if (user.role === 'reviewer') {
      setActiveTab('review_queue');
    } else {
      setActiveTab('overview');
    }
  }, [user?.id, user?.role]);

  if (loading) {
    return <BookPreloader overlay={false} message="Loading ScholarFlow…" />;
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <Layout activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === 'overview' && user.role === 'student' && (
        <StudentDashboard onNavigate={setActiveTab} />
      )}
      {activeTab === 'overview' && user.role === 'admin' && <AdminDashboard />}
      {activeTab === 'scholarships' && <ScholarshipsPage />}
      {activeTab === 'applications' && user.role === 'student' && <ApplicationsPage />}
      {activeTab === 'review_queue' && (user.role === 'reviewer' || user.role === 'admin') && (
        <ReviewerDashboard />
      )}
      {activeTab === 'admin_programs' && user.role === 'admin' && <AdminScholarshipsPage />}
      {activeTab === 'admin_disbursements' && user.role === 'admin' && <AdminDisbursementsPage />}
      {activeTab === 'admin_audit' && user.role === 'admin' && <AdminAuditPage />}
      {activeTab === 'downloads' && <DownloadsPage />}
      {activeTab === 'profile' && <ProfilePage />}
    </Layout>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
