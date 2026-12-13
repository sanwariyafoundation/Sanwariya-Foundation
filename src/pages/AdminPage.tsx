import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  FileCheck2,
  FileText,
  FolderKanban,
  HeartHandshake,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Settings,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { adminFetch, type AdminUserInfo, type AuthStatusResponse } from '../components/admin/AdminApi';
import {
  AdminCommunityView,
  AdminContentAndImpactView,
  AdminGalleryView,
  AdminSettingsAndSecurityView,
  AdminTestimonialsView,
} from '../components/admin/AdminContentPanels';
import { AdminDocumentationPanel } from '../components/admin/AdminDocumentationPanel';
import { AdminIntelligencePanel } from '../components/admin/AdminIntelligencePanel';
import {
  AdminCampaignsView,
  AdminDashboardView,
  AdminDonationsView,
  AdminDonorsView,
  AdminReportsView,
} from '../components/admin/AdminOperationsPanels';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';

type AdminTab =
  | 'dashboard'
  | 'donations'
  | 'donors'
  | 'campaigns'
  | 'gallery'
  | 'testimonials'
  | 'volunteers'
  | 'messages'
  | 'newsletter'
  | 'reports'
  | 'intelligence'
  | 'content'
  | 'documentation'
  | 'settings'
  | 'users'
  | 'audit';

export const AdminPage: React.FC = () => {
  const { navigate } = useRouter();
  const { data: siteData, refresh: refreshSite } = useSiteData();

  // Bearer session token kept strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string>('');
  const [adminUser, setAdminUser] = useState<AdminUserInfo | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [setupForm, setSetupForm] = useState({ fullName: '', email: '', password: '' });
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  useEffect(() => {
    adminFetch<AuthStatusResponse>('/auth/status', token)
      .then((res) => {
        setAuthStatus(res);
        if (res.user) setAdminUser(res.user);
      })
      .catch(() => {
        setAuthStatus({ needsSetup: false, envPasscodeActive: false, authenticated: false, user: null });
      })
      .finally(() => setLoadingAuth(false));
  }, [token]);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await adminFetch<{ token: string; user: AdminUserInfo }>('/auth/setup', '', {
        method: 'POST',
        body: JSON.stringify(setupForm),
      });
      setToken(res.token);
      setAdminUser(res.user);
      setAuthStatus({ needsSetup: false, envPasscodeActive: false, authenticated: true, user: res.user });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await adminFetch<{ token: string; user: AdminUserInfo }>('/auth/login', '', {
        method: 'POST',
        body: JSON.stringify(loginForm),
      });
      setToken(res.token);
      setAdminUser(res.user);
      setAuthStatus({ needsSetup: false, envPasscodeActive: Boolean(authStatus?.envPasscodeActive), authenticated: true, user: res.user });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await adminFetch('/auth/logout', token, { method: 'POST' });
    } catch {
      // ignore
    }
    setToken('');
    setAdminUser(null);
  };

  if (loadingAuth) {
    return <div className="min-h-screen bg-[#F8F6EF] flex items-center justify-center text-sm text-[#525B56]">Checking administrator session...</div>;
  }

  // First-run Bootstrap Setup OR Admin Login Gate
  if (!token || !adminUser) {
    const needsSetup = Boolean(authStatus?.needsSetup);
    return (
      <div className="min-h-screen bg-[#F8F6EF] flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#D5DFD8] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-2 pb-1">
            <BrandMark
              logoUrl={siteData?.settings.logo_url}
              orgName="Sanwariya Foundation"
              variant="full"
              size="lg"
            />
            <div>
              <h1 className="font-display text-xl font-semibold text-[#242B27]">
                {needsSetup ? 'Initial Administrator Setup' : 'Foundation Admin Console'}
              </h1>
              <p className="text-xs text-[#525B56]">Sanwariya Foundation Administration</p>
            </div>
          </div>

          {needsSetup ? (
            <form onSubmit={handleSetup} className="space-y-4">
              <p className="text-xs text-[#525B56] leading-relaxed bg-[#F8F6EF] border border-[#D5DFD8] rounded-lg p-3">
                No administrator account exists yet. Claim the initial <strong>Super Administrator</strong> account below to lock setup and manage campaigns, donations, and website settings.
              </p>
              <div>
                <label className="block text-xs font-medium mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={setupForm.fullName}
                  onChange={(e) => setSetupForm({ ...setupForm, fullName: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D5DFD8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Administrator Email *</label>
                <input
                  type="email"
                  required
                  value={setupForm.email}
                  onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D5DFD8] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Password (min 8 characters) *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={setupForm.password}
                  onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D5DFD8] rounded-lg"
                />
              </div>
              {authError && <p className="text-xs text-[#DC2626]">{authError}</p>}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-2.5 px-4 rounded-lg bg-[#145C43] hover:bg-[#0F4733] text-white text-sm font-semibold"
              >
                {authSubmitting ? 'Creating Account...' : 'Create Super Admin Account'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              {!authStatus?.envPasscodeActive && (
                <div>
                  <label className="block text-xs font-medium mb-1">Administrator Email</label>
                  <input
                    type="email"
                    required
                    value={loginForm.email}
                    onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D5DFD8] rounded-lg"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">
                  {authStatus?.envPasscodeActive ? 'Admin Passcode / Password' : 'Password'}
                </label>
                <input
                  type="password"
                  required
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D5DFD8] rounded-lg"
                />
              </div>
              {authError && <p className="text-xs text-[#DC2626]">{authError}</p>}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-2.5 px-4 rounded-lg bg-[#145C43] hover:bg-[#0F4733] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                {authSubmitting ? 'Signing In...' : 'Sign In to Admin Console'}
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-[#E8F0E9] text-center">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-xs text-[#525B56] hover:text-[#242B27] underline"
            >
              Return to Public Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isSuperAdmin = adminUser.permissions.includes('*');

  const navGroups: Array<{ id: AdminTab; label: string; icon: React.ReactNode; superOnly?: boolean }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'donations', label: 'Donations', icon: <HeartHandshake className="w-4 h-4" /> },
    { id: 'donors', label: 'Donors', icon: <Users className="w-4 h-4" /> },
    { id: 'campaigns', label: 'Campaigns', icon: <FolderKanban className="w-4 h-4" /> },
    { id: 'reports', label: 'Financial Reports', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'intelligence', label: 'Donor Intelligence & Meta', icon: <Activity className="w-4 h-4" /> },
    { id: 'content', label: 'Website Content & FAQs', icon: <FileText className="w-4 h-4" /> },
    { id: 'documentation', label: 'Documents & Legal', icon: <FileCheck2 className="w-4 h-4" /> },
    { id: 'gallery', label: 'Gallery', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'testimonials', label: 'Testimonials', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'volunteers', label: 'Volunteers', icon: <Users className="w-4 h-4" /> },
    { id: 'messages', label: 'Contact Messages', icon: <Mail className="w-4 h-4" /> },
    { id: 'newsletter', label: 'Newsletter', icon: <Mail className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings & SEO', icon: <Settings className="w-4 h-4" />, superOnly: true },
    { id: 'users', label: 'Users & Roles', icon: <Users className="w-4 h-4" />, superOnly: true },
    { id: 'audit', label: 'Security & Audit Logs', icon: <ShieldAlert className="w-4 h-4" />, superOnly: true },
  ];

  const visibleTabs = navGroups.filter((g) => !g.superOnly || isSuperAdmin);

  return (
    <div className="min-h-screen bg-[#F8F6EF] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-[#D5DFD8] shrink-0 flex flex-col">
        <div className="p-4 border-b border-[#D5DFD8] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark
              logoUrl={siteData?.settings.logo_url}
              orgName="Sanwariya Foundation"
              variant="emblem"
              size="md"
            />
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold text-[#145C43] truncate">
                Sanwariya Admin
              </p>
              <p className="text-[11px] text-[#525B56] truncate">{adminUser.roleLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs text-[#145C43] font-medium hover:underline shrink-0"
          >
            Public Site
          </button>
        </div>

        <nav className="p-2 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible flex-1">
          {visibleTabs.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#145C43] text-white'
                    : 'text-[#525B56] hover:bg-[#E8F0E9] hover:text-[#242B27]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#D5DFD8] flex items-center justify-between gap-2 text-xs">
          <span className="truncate text-[#525B56]">{adminUser.email}</span>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1 text-[#DC2626] font-medium hover:underline shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full">
        {activeTab === 'dashboard' && <AdminDashboardView token={token} />}
        {activeTab === 'donations' && <AdminDonationsView token={token} isSuperAdmin={isSuperAdmin} />}
        {activeTab === 'donors' && <AdminDonorsView token={token} />}
        {activeTab === 'campaigns' && (
          <AdminCampaignsView token={token} onContentChanged={() => void refreshSite()} />
        )}
        {activeTab === 'reports' && <AdminReportsView token={token} />}
        {activeTab === 'intelligence' && (
          <AdminIntelligencePanel token={token} isSuperAdmin={isSuperAdmin} />
        )}
        {activeTab === 'content' && (
          <AdminContentAndImpactView token={token} onChanged={() => void refreshSite()} />
        )}
        {activeTab === 'documentation' && (
          <AdminDocumentationPanel
            token={token}
            isSuperAdmin={isSuperAdmin}
            onChanged={() => void refreshSite()}
          />
        )}
        {activeTab === 'gallery' && (
          <AdminGalleryView token={token} onChanged={() => void refreshSite()} />
        )}
        {activeTab === 'testimonials' && (
          <AdminTestimonialsView token={token} onChanged={() => void refreshSite()} />
        )}
        {(activeTab === 'volunteers' || activeTab === 'messages' || activeTab === 'newsletter') && (
          <AdminCommunityView token={token} mode={activeTab} />
        )}
        {(activeTab === 'settings' || activeTab === 'users' || activeTab === 'audit') && (
          <AdminSettingsAndSecurityView
            token={token}
            section={activeTab}
            onChanged={() => void refreshSite()}
          />
        )}
      </main>
    </div>
  );
};
