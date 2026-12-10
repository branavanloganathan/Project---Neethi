import React, { useEffect, useState } from 'react';
import {
  Bell,
  Briefcase,
  Check,
  Clock,
  Coins,
  Download,
  Flag,
  FolderClock,
  HelpCircle,
  Info,
  LogOut,
  Mail,
  Moon,
  Settings,
  Shield,
  Sun,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useLiveDateTime } from '../lib/datetime';
import { UI_TEXT, type Lang } from '../lib/i18n';
import { downloadComplaintPackPdf, downloadOfficialDocumentPdf } from '../lib/pdf';
import type { MatterRecord } from './PublicWorkspace';

export type MenuTab =
  | 'general'
  | 'profile'
  | 'privacy'
  | 'about'
  | 'history'
  | 'downloads'
  | 'tokens'
  | 'notifications'
  | 'help';

interface AppMenuDrawerProps {
  open: boolean;
  initialTab?: MenuTab;
  onClose: () => void;
  onResumeMatter: (matter: MatterRecord) => void;
  onNavigateProSection?: (sectionKey: string) => void;
}

export const AppMenuDrawer: React.FC<AppMenuDrawerProps> = ({
  open,
  initialTab = 'general',
  onClose,
  onResumeMatter,
  onNavigateProSection,
}) => {
  const {
    lang,
    setLang,
    theme,
    toggleTheme,
    isAuthenticated,
    profile,
    gmailAccessToken,
    connectGmailAccess,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    apiFetch,
    refreshProfile,
    signOut,
  } = useApp();
  const t = UI_TEXT[lang];
  const liveClock = useLiveDateTime(lang);

  const [tab, setTab] = useState<MenuTab>(initialTab);
  const [matters, setMatters] = useState<MatterRecord[]>([]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactAddress, setContactAddress] = useState('');
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);
  const [helpQuery, setHelpQuery] = useState('');
  const [helpReason, setHelpReason] = useState('');
  const [helpSent, setHelpSent] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (profile) {
      setFirstName(profile.firstName || profile.displayName || '');
      setLastName(profile.lastName || '');
      setContactPhone(profile.contactPhone || '');
      setContactAddress(profile.contactAddress || '');
    }
  }, [profile]);

  useEffect(() => {
    if (open && isAuthenticated && (tab === 'history' || tab === 'downloads')) {
      apiFetch<MatterRecord[]>('/api/matters')
        .then((rows) => setMatters(rows))
        .catch(() => {});
    }
  }, [open, isAuthenticated, tab, apiFetch]);

  if (!open) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMsg(null);
    try {
      await apiFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          displayName: `${firstName.trim()} ${lastName.trim()}`.trim(),
          contactPhone: contactPhone.trim(),
          contactAddress: contactAddress.trim(),
          preferredLang: lang,
        }),
      });
      await refreshProfile();
      setSaveMsg('Profile updated successfully.');
    } catch (err: unknown) {
      setSaveMsg(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handlePdpaExport = async () => {
    try {
      const data = await apiFetch('/api/pdpa/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pdpa-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  const handleEraseAccount = async () => {
    try {
      await apiFetch('/api/pdpa/account', { method: 'DELETE' });
      setConfirmErase(false);
      await signOut();
      onClose();
    } catch {
      // ignore
    }
  };

  const handleSubmitHelpReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!helpReason.trim()) return;
    await apiFetch('/api/public/wrong-answer', {
      method: 'POST',
      body: JSON.stringify({
        areaSlug: 'general-help',
        queryText: helpQuery.trim() || 'Menu Help / Support Inquiry',
        aiResponseExcerpt: 'Submitted via Application Menu Help tab',
        reason: helpReason.trim(),
      }),
    }).catch(() => {});
    setHelpSent(true);
    setHelpQuery('');
    setHelpReason('');
  };

  const publicNavItems: Array<{ id: MenuTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'general', label: t.menuGeneral, icon: <Settings className="h-4 w-4" /> },
    { id: 'profile', label: t.menuProfile, icon: <UserIcon className="h-4 w-4" /> },
    { id: 'history', label: t.menuHistory, icon: <FolderClock className="h-4 w-4" /> },
    { id: 'downloads', label: t.menuDownloads, icon: <Download className="h-4 w-4" /> },
    { id: 'tokens', label: t.menuTokens, icon: <Coins className="h-4 w-4" /> },
    {
      id: 'notifications',
      label: t.menuNotifications,
      icon: <Bell className="h-4 w-4" />,
      badge: unreadNotificationsCount,
    },
    { id: 'privacy', label: t.menuPrivacy, icon: <Shield className="h-4 w-4" /> },
    { id: 'help', label: t.menuHelp, icon: <HelpCircle className="h-4 w-4" /> },
    { id: 'about', label: t.menuAbout, icon: <Info className="h-4 w-4" /> },
  ];

  const activePremiumItems = [
    { key: 'practice', label: '1. Practice Your Case' },
    { key: 'corporate', label: '2. Corporate Desk' },
    { key: 'banking', label: '3. Banking Desk' },
    { key: 'adr', label: '4. ADR Desk' },
    { key: 'study', label: '5. Legal Study Desk & Library' },
    { key: 'plugins', label: 'Paid Add-On Plugins (5 Tools)' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div className="relative flex h-full w-full max-w-2xl flex-col bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold">{t.menuTitle}</h2>
            <p className="text-xs text-zinc-500 truncate">{profile?.email || 'Authenticated Session'}</p>
            <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-500">
              <Clock className="h-3 w-3" />
              <span>{liveClock.fullStamp}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close application menu"
            className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Split Sidebar + Panel */}
        <div className="flex flex-1 overflow-hidden flex-col sm:flex-row">
          {/* Left Navigation List */}
          <aside className="w-full sm:w-60 border-b sm:border-b-0 sm:border-r border-zinc-200 dark:border-zinc-800 overflow-y-auto p-3 space-y-4 shrink-0">
            <div className="space-y-1">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                {t.menuPublicSection}
              </div>
              {publicNavItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    tab === item.id
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-red-600 text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>

            <div className="border-t border-zinc-200 dark:border-zinc-800 pt-3 space-y-1">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                {t.menuPremiumSection}
              </div>
              {activePremiumItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    onNavigateProSection?.(item.key);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-left"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Briefcase className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                </button>
              ))}
            </div>

            {isAuthenticated && (
              <div className="border-t border-zinc-200 dark:border-zinc-800 pt-3">
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    onClose();
                  }}
                  className="w-full flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{t.signOut}</span>
                </button>
              </div>
            )}
          </aside>

          {/* Right Detail Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {tab === 'general' && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold">{t.menuGeneral}</h3>
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                  <div className="text-xs font-semibold">{t.preferredLangLabel}</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['en', 'English'],
                        ['si', 'සිංහල'],
                        ['ta', 'தமிழ்'],
                      ] as const
                    ).map(([code, label]) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setLang(code as Lang)}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                          lang === code
                            ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                            : 'border-zinc-200 dark:border-zinc-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold">Appearance Theme</div>
                    <div className="text-[11px] text-zinc-500">Current: {theme === 'light' ? 'Light' : 'Dark'}</div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold"
                  >
                    {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                    <span>Switch Theme</span>
                  </button>
                </div>
              </div>
            )}

            {tab === 'profile' && (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <h3 className="text-sm font-bold">{t.menuProfile}</h3>
                <div className="space-y-3 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-[11px] text-zinc-500">Email</div>
                      <div className="text-xs font-semibold truncate">{profile?.email}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-zinc-500">Account Provider</div>
                      <div className="text-xs font-semibold uppercase">
                        {profile?.authProvider === 'neethi' ? 'Neethi Account' : 'Google Account'}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t.firstNameLabel}</label>
                      <input
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t.lastNameLabel}</label>
                      <input
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{t.phoneLabel}</label>
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{t.addressLabel}</label>
                    <input
                      type="text"
                      value={contactAddress}
                      onChange={(e) => setContactAddress(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
                    <div>
                      <div className="text-xs font-semibold flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5" />
                        <span>Gmail Online Pathway Link</span>
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {gmailAccessToken ? 'Connected for this session (in-memory)' : 'Not linked yet'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={connectGmailAccess}
                      className="rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold"
                    >
                      {gmailAccessToken ? 'Refresh Gmail' : 'Connect Gmail'}
                    </button>
                  </div>
                  {saveMsg && <div className="text-xs text-zinc-600 dark:text-zinc-300">{saveMsg}</div>}
                  <button
                    type="submit"
                    className="rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950"
                  >
                    Save Profile
                  </button>
                </div>
              </form>
            )}

            {tab === 'history' && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold">{t.menuHistory}</h3>
                {matters.length === 0 ? (
                  <p className="text-xs text-zinc-500">No complaints recorded yet. Start in Step 1.</p>
                ) : (
                  matters.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-zinc-500">
                          {m.trackingRef} · Step 0{m.activeWindow || 3} · {m.status.toUpperCase()}
                        </div>
                        <div className="text-xs font-bold truncate mt-0.5">{m.title}</div>
                        <div className="text-[11px] text-zinc-500">
                          {m.pathwayMode === 'offline' ? 'Offline Pathway' : 'Online Pathway'}
                          {m.appRating ? ` · Rated ${m.appRating}/5` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onResumeMatter(m);
                          onClose();
                        }}
                        className="rounded-lg bg-zinc-950 dark:bg-white px-3 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950 shrink-0"
                      >
                        Resume
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'downloads' && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold">{t.menuDownloads}</h3>
                {matters.filter((m) => m.documentUnlocked || (m.docPackJson && m.docPackJson.length > 0)).length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    Unlocked official PDF documents appear here after completing Step 5 for a complaint.
                  </p>
                ) : (
                  matters
                    .filter((m) => m.documentUnlocked || (m.docPackJson && m.docPackJson.length > 0))
                    .map((m) => {
                      const docs = m.docPackJson?.length
                        ? m.docPackJson
                        : [
                            {
                              id: 'main',
                              title: m.title,
                              templateType: 'complaint',
                              content: m.documentDraftText,
                              generatedAt: m.updatedAt,
                            },
                          ];
                      return (
                        <div key={m.id} className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-[11px] font-mono text-zinc-500">{m.trackingRef}</div>
                              <div className="text-xs font-bold">{m.title}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                downloadComplaintPackPdf({
                                  trackingRef: m.trackingRef,
                                  areaName: m.areaSlug,
                                  docs,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 dark:bg-white px-3 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Full Pack (.pdf)</span>
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {docs.map((d) => (
                              <button
                                key={d.id}
                                type="button"
                                onClick={() =>
                                  downloadOfficialDocumentPdf({
                                    fileName: `${m.trackingRef}-${d.id}.pdf`,
                                    heading: d.title,
                                    subHeading: `${m.areaSlug} - Ref: ${m.trackingRef}`,
                                    refCode: m.trackingRef,
                                    content: d.content,
                                  })
                                }
                                className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-1 text-[11px] hover:bg-zinc-100 dark:hover:bg-zinc-800"
                              >
                                {d.title} (.pdf)
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            )}

            {tab === 'tokens' && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold">{t.menuTokens}</h3>
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
                  <div className="text-xs text-zinc-500">Public Tier Legal Inquiries</div>
                  <div className="text-lg font-bold">Unlimited - Free for Common Public Good</div>
                  <div className="text-xs text-zinc-500">
                    Premium Status:{' '}
                    <span className="font-semibold uppercase text-zinc-900 dark:text-white">
                      {profile?.subscriptionTier === 'premium'
                        ? `${profile.premiumPlan || 'monthly'} plan active`
                        : 'Public Tier'}
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-xs font-bold">Payment Receipts (Public Documents & Premium)</div>
                  {profile?.recentPayments.length ? (
                    profile.recentPayments.map((tx) => (
                      <div
                        key={tx.id}
                        className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-mono font-semibold">{tx.gatewayRef}</div>
                          <div className="text-[11px] text-zinc-500">
                            {tx.createdAt.slice(0, 10)} · {tx.purpose.replace(/_/g, ' ')} ·{' '}
                            {tx.paymentMethod?.toUpperCase() || 'CARD'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold">LKR {tx.amountLkr.toLocaleString()}</div>
                          <div className="text-[11px] uppercase text-zinc-500">{tx.status}</div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-zinc-500">No payments recorded yet.</p>
                  )}
                </div>
              </div>
            )}

            {tab === 'notifications' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">{t.menuNotifications}</h3>
                  {unreadNotificationsCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-xs font-semibold underline"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Mark all read</span>
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No pathway alerts yet. Updates appear when you unlock, switch, or dispatch complaints.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => markNotificationRead(n.id)}
                      className={`cursor-pointer rounded-xl border p-3.5 space-y-1 ${
                        n.isRead
                          ? 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950'
                          : 'border-zinc-950 dark:border-white bg-zinc-50 dark:bg-zinc-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{n.title.replace(/\u2014/g, '-')}</span>
                        <span className="text-[10px] font-mono text-zinc-500">{n.createdAt.slice(0, 10)}</span>
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">{n.body.replace(/\u2014/g, '-')}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'privacy' && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold">{t.pdpaTitle}</h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Consent Logged:{' '}
                  <span className="font-mono">
                    {profile?.pdpaConsentAt
                      ? new Date(profile.pdpaConsentAt).toISOString().slice(0, 10)
                      : 'Recorded on sign-in'}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handlePdpaExport}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3.5 py-2 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t.pdpaExport}</span>
                  </button>

                  {!confirmErase ? (
                    <button
                      type="button"
                      onClick={() => setConfirmErase(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-800 px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t.pdpaDelete}</span>
                    </button>
                  ) : (
                    <div className="w-full rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 p-3 space-y-2">
                      <p className="text-xs text-red-700 dark:text-red-300">
                        This permanently deletes your profile, saved complaints, and uploaded evidence. Confirm?
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleEraseAccount}
                          className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Yes, Erase Everything
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmErase(false)}
                          className="rounded-md border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'help' && (
              <form onSubmit={handleSubmitHelpReport} className="space-y-4">
                <h3 className="text-sm font-bold">{t.menuHelp}</h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Flag an inaccurate statute reference or request clarification on any Public or Premium Tier step.
                </p>
                <input
                  type="text"
                  value={helpQuery}
                  onChange={(e) => setHelpQuery(e.target.value)}
                  placeholder="Affected Legal Area or Complaint Ref (optional)"
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
                />
                <textarea
                  rows={4}
                  value={helpReason}
                  onChange={(e) => setHelpReason(e.target.value)}
                  placeholder="Describe the error or question..."
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3 text-xs"
                />
                {helpSent && <div className="text-xs font-semibold">Report submitted cleanly. Thank you.</div>}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>Submit Help / Accuracy Report</span>
                </button>
              </form>
            )}

            {tab === 'about' && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <img
                    src="/assets/aistudio/Logo-square_c1450035.png"
                    alt="Neethi"
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800"
                  />
                  <div>
                    <h3 className="text-base font-bold">NEETHI - Sri Lanka</h3>
                    <p className="text-xs text-zinc-500">Know your right. Claim it.</p>
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-4 space-y-2 text-xs leading-relaxed">
                  <p className="font-semibold">{t.disclaimer}</p>
                  <p className="text-zinc-600 dark:text-zinc-400">
                    Neethi maintains strict monochrome independence and uses no Sri Lankan Government, Court, or Law Commission
                    emblems. Public Tier provides unlimited citizen inquiries and LKR 500 fixed-fee document packs, while
                    Premium Tier empowers legal professionals, corporations, banks, ADR neutrals, and law students.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
