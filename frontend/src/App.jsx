import { useEffect, useState } from 'react';
import { LanguageProvider } from './i18n/index.jsx';
import { clearGroupData, getMeta, setMeta } from './db/dexie.js';
import { syncNow } from './db/syncEngine.js';
import Layout from './components/Layout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import PassbookPage from './pages/PassbookPage.jsx';
import SavingsPage from './pages/SavingsPage.jsx';
import LoansPage from './pages/LoansPage.jsx';
import MembersPage from './pages/MembersPage.jsx';
import SabhaPage from './pages/SabhaPage.jsx';

function AppShell() {
  const [session, setSession] = useState(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    (async () => {
      const token = await getMeta('authToken');
      const member = await getMeta('currentUser');
      const group = await getMeta('currentGroup');
      if (token && member) {
        setSession({ token, member, group });
        if (navigator.onLine) {
          syncNow().catch(() => {});
        }
      }
      setBooting(false);
    })();
  }, []);

  const handleLogout = async () => {
    await setMeta('authToken', null);
    await setMeta('currentUser', null);
    await setMeta('currentGroup', null);
    await clearGroupData();
    setSession(null);
    setActiveTab('dashboard');
  };

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-teal-700 text-white font-semibold">
        ...
      </div>
    );
  }

  if (!session) {
    return <LoginPage onAuthenticated={(auth) => setSession(auth)} />;
  }

  const { member, group } = session;
  const isOfficer = member.role === 'adhyaksha' || member.role === 'sachiv';

  return (
    <Layout
      user={member}
      group={group}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={handleLogout}
    >
      {activeTab === 'dashboard' && <DashboardPage user={member} group={group} onNavigate={setActiveTab} />}
      {activeTab === 'passbook' && <PassbookPage user={member} group={group} />}
      {activeTab === 'sabha' && <SabhaPage user={member} group={group} />}
      {activeTab === 'savings' && isOfficer && <SavingsPage user={member} group={group} />}
      {activeTab === 'loans' && isOfficer && <LoansPage user={member} group={group} />}
      {activeTab === 'members' && isOfficer && <MembersPage user={member} group={group} />}
    </Layout>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppShell />
    </LanguageProvider>
  );
}
