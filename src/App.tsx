import { GlobalMarketFilters } from './modules/globalMarkets/GlobalMarketFilters';
import { exitMenu, installMotion, slideSelection } from './utils/motion';
import { useState, useEffect, useCallback, useRef, useMemo, memo, lazy, Suspense } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ThemeSwitch } from './components/ui/ThemeSwitch';
import { applyUiDensity, getStoredUiDensity } from './utils/uiDensity';
import { formatIndianCard } from './utils/formatINR';








import { AuthScreen } from './components/AuthScreen';
import { LandingPage } from './components/LandingPage';
import { PublicInfoPages, getPublicPageMeta, isPublicRoutePath } from './components/PublicInfoPages';
import { SHOW_LANDING_PAGE, ENABLE_GLOBAL_MARKETS } from './config/featureFlags';
import { MarketScopeSelector } from './modules/globalMarkets/MarketScopeSelector';
import { useGlobalMarketsStore } from './modules/globalMarkets/useGlobalMarketsStore';

const GlobalMarketsWorkspace = lazy(() =>
  import('./modules/globalMarkets/GlobalMarketsWorkspace').then((m) => ({ default: m.GlobalMarketsWorkspace }))
);



import { useTradeStore } from './store/useTradeStore';
import { AccountFilterDropdown } from './components/AccountFilterDropdown';
import { Modal } from './components/ui';
import { 
  Plus, LayoutDashboard, Calendar, History, Compass, Receipt, Briefcase, Bell, LogOut, Percent, 
  BookOpen, BookOpenCheck, Menu, Eye, EyeOff, HelpCircle, NotebookPen,
  BookOpenText, ListOrdered, Target, Calculator, LifeBuoy, Wallet, ChartPie, CalendarDays, X, TrendingUp, TrendingDown, FileText, ShieldCheck, Megaphone, Crown
} from 'lucide-react';
import { verifyServerEntitlement } from './utils/serverEntitlement';
import { readUserScopedStorage } from './utils/userScopedStorage';
import { isAdminUser, showAdminNavigation, type AdminAnnouncementRecord } from './utils/adminSaaS';
import { getRenewalReminderState, type ExtendedSubscriptionSnapshot } from './utils/subscriptionFlow';
import { assertWriteAllowed, getTrialDaysRemaining, isProEntitled, isReadOnlyAccess } from './utils/subscriptionEntitlements';
import { toast } from './utils/toast';
import { getSupabaseClient } from './utils/supabaseClient';
import logoImg from './assets/tradediary_logo.webp';
import { financialYearOptions, formatLocalYYYYMMDD } from './utils/fyHelper';
import { ToastContainer } from './components/ToastContainer';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { useNiftyTicker, isMarketOpen } from './hooks/useNiftyTicker';
import { useNotifications } from './hooks/useNotifications';

export type Tab = 'dashboard' | 'daybook' | 'dailyNotes' | 'calendar' | 'logs' | 'mistakes' | 'strategies' | 'ledger' | 'account' | 'taxation' | 'contractNotes' | 'help' | 'admin';

const TAB_TO_PATH: Record<Tab, string> = {
  dashboard: '/dashboard',
  calendar: '/calendar',
  daybook: '/daybook',
  dailyNotes: '/daily-notes',
  logs: '/logs',
  mistakes: '/mistakes',
  strategies: '/strategies',
  ledger: '/ledger',
  taxation: '/taxation',
  contractNotes: '/contract-notes',
  account: '/accounts',
  help: '/help',
  admin: '/admin',
};

const PATH_TO_TAB: Record<string, Tab> = Object.entries(TAB_TO_PATH).reduce(
  (acc, [tab, path]) => {
    acc[path] = tab as Tab;
    return acc;
  },
  {} as Record<string, Tab>
);

const LiveClock = memo(function LiveClock() {
  const [nowText, setNowText] = useState<string>(() =>
    new Date().toLocaleString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    })
  );

  useEffect(() => {
    const id = setInterval(() => {
      setNowText(
        new Date().toLocaleString('en-IN', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
          hour12: true
        })
      );
    }, 1000);
    return () => clearInterval(id);
  }, []);

  return <>{nowText}</>;
});


const safeLazy = (importFn: Parameters<typeof lazy>[0]) =>
  lazy(() =>
    importFn().catch(() => {
      return new Promise((resolve) => setTimeout(resolve, 500))
        .then(importFn)
        .catch((err) => {
          console.error('Lazy chunk import failed:', err);
          return {
            default: () => (
              <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <p style={{ fontSize: '0.9rem', marginBottom: '12px' }}>Failed to load module offline or due to connection refresh.</p>
                <button className="btn btn-primary" onClick={() => window.location.reload()}>
                  Reload Page
                </button>
              </div>
            ),
          };
        });
    })
  );

const Dashboard = safeLazy(() => import('./components/Dashboard').then(m => ({ default: m.Dashboard })));
const TradingCalendar = safeLazy(() => import('./components/TradingCalendar').then(m => ({ default: m.TradingCalendar })));
const TradeTable = safeLazy(() => import('./components/TradeTable').then(m => ({ default: m.TradeTable })));
const StrategyManager = safeLazy(() => import('./components/StrategyManager').then(m => ({ default: m.StrategyManager })));
const Ledger = safeLazy(() => import('./components/Ledger').then(m => ({ default: m.Ledger })));
const AccountManager = safeLazy(() => import('./components/AccountManager').then(m => ({ default: m.AccountManager })));
const ProfileSettingsModal = safeLazy(() => import('./components/ProfileSettingsModal').then(m => ({ default: m.ProfileSettingsModal })));
const TradeLogger = safeLazy(() => import('./components/TradeLogger').then(m => ({ default: m.TradeLogger })));
const Taxation = safeLazy(() => import('./components/Taxation').then(m => ({ default: m.Taxation })));
const DayBook = safeLazy(() => import('./components/DayBook').then(m => ({ default: m.DayBook })));
const ContractNotesManager = safeLazy(() => import('./components/ContractNotesManager').then(m => ({ default: m.ContractNotesManager })));
const CommandPalette = safeLazy(() => import('./components/CommandPalette').then(m => ({ default: m.CommandPalette })));
const Help = safeLazy(() => import('./components/Help').then(m => ({ default: m.Help })));
const MistakesJournal = safeLazy(() => import('./components/MistakesJournal').then(m => ({ default: m.MistakesJournal })));
const DailyNotesModal = safeLazy(() => import('./components/DailyNotesModal').then(m => ({ default: m.DailyNotesModal })));
const CapitalBreakdownModal = safeLazy(() => import('./components/CapitalBreakdownModal').then(m => ({ default: m.CapitalBreakdownModal })));
const AdminPanel = safeLazy(() => import('./components/AdminPanel').then(m => ({ default: m.AdminPanel })));
const SubscriptionModal = safeLazy(() => import('./components/SubscriptionModal').then(m => ({ default: m.SubscriptionModal })));

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const normalizedPath = location.pathname.replace(/\/+$/, '') || '/dashboard';
  useEffect(installMotion, []);
  const activeTab: Tab = normalizedPath === '/daily-notes' ? 'mistakes' : PATH_TO_TAB[normalizedPath] || 'dashboard';
  const showSegment = activeTab === 'dashboard' || activeTab === 'logs';
  const setActiveTab = (tab: Tab) => {
    setGmQuickLogNonce(0);
    const target = TAB_TO_PATH[tab] || '/dashboard';
    if (location.pathname !== target) {
      navigate(target);
    }
  };
  const [isLoggerOpen, setIsLoggerOpen] = useState(false);
  const [editTradeId, setEditTradeId] = useState<string | null>(null);
  const [duplicateTradeId, setDuplicateTradeId] = useState<string | null>(null);
  const [isDailyNotesOpen, setIsDailyNotesOpen] = useState(false);
  const [dailyNotesDate, setDailyNotesDate] = useState<string | null>(null);
  const [isCapitalModalOpen, setIsCapitalModalOpen] = useState(false);

  const handleOpenDailyNotes = (date?: string) => {
    setDailyNotesDate(date || formatLocalYYYYMMDD());
    setIsDailyNotesOpen(true);
  };
  const [isRecoveryActive, setIsRecoveryActive] = useState(false);
  const [adminNavigationId, setAdminNavigationId] = useState<string | null>(null);
  const [accessError, setAccessError] = useState('');
  const [authAttempt, retryAuth] = useState(0);
  const [isMfaRequired, setIsMfaRequired] = useState(false);
  const [showAuthScreen, setShowAuthScreen] = useState(false);
  const [authInitialView, setAuthInitialView] = useState<'signin' | 'signup'>('signin');
  const publicPath = location.pathname.replace(/\/+$/, '') || '/';
  const navigatePublic = (path: string) => {
    navigate(path);
    window.scrollTo(0, 0);
  };

  const [announcements, setAnnouncements] = useState<AdminAnnouncementRecord[]>([]);
  const [dismissedAnnIds, setDismissedAnnIds] = useState<string[]>([]);
  const [subscription, setSubscription] = useState<ExtendedSubscriptionSnapshot>({ plan: 'free', status: 'trialing' });
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [isRenewalDismissed, setIsRenewalDismissed] = useState(false);

  const [isProfileSettingsOpen, setIsProfileSettingsOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutHelpOpen, setIsShortcutHelpOpen] = useState(false);
  const [profileInitialTab, setProfileInitialTab] = useState<'profile' | 'charges' | 'backup' | 'security' | 'data' | 'reference' | 'danger'>('profile');
  const [profileAutoOpenImport, setProfileAutoOpenImport] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>(() => {
    try {
      const userKey = localStorage.getItem('traders_diary_last_auth_user') || 'guest';
      const savedScoped = localStorage.getItem(`traders_diary_selected_accounts_${userKey}`);
      if (savedScoped) {
        const parsed = JSON.parse(savedScoped);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const savedGlobal = localStorage.getItem('traders_diary_selected_accounts');
      if (savedGlobal) {
        const parsed = JSON.parse(savedGlobal);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const savedActiveId = localStorage.getItem(`traders_diary_active_account_${userKey}`) || 
                            localStorage.getItem('traders_diary_active_account');
      if (savedActiveId && savedActiveId !== 'Combined') {
        return savedActiveId.split(',');
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [activeAccountId, setActiveAccountId] = useState<string>(() => {
    try {
      const userKey = localStorage.getItem('traders_diary_last_auth_user') || 'guest';
      const saved = localStorage.getItem(`traders_diary_active_account_${userKey}`) || 
                    localStorage.getItem('traders_diary_active_account');
      if (saved) return saved;
    } catch {
      // ignore storage errors
    }
    return 'Combined';
  });
  const [selectedDateFilter, setSelectedDateFilter] = useState<string | null>(null);
  const [useTwoRowHeader, setUseTwoRowHeader] = useState<boolean>(() => {
    return localStorage.getItem('traders_diary_two_row_header') === 'true';
  });
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('traders_diary_sidebar_collapsed') === 'true';
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const sidebarCompact = isSidebarCollapsed && !isMobileSidebarOpen;
  const hasAutoSyncedInvestments = useRef(false);

  const [isStatusPopoverOpen, setIsStatusPopoverOpen] = useState(false);
  const [selectedSegment, setSelectedSegment] = useState<string>('All');

  const {
    trades: allTrades, 
    baseCapital, 
    capitalAdjustments: allAdjustments,
    sessionUser,
    setSessionUser,
    signOutUser,
    loadUserData,
    isPnlVisible,
    togglePnlVisibility,
    userName,
    userAvatar,
    brokerAccounts,
    selectedFY,
    setSelectedFY,
    investments: allInvestments,
    syncAllInvestmentPrices,
    bankAccounts,
    bankTransactions, subscriptionExpenses, contractNotes, dailyNotes, weeklyRetrospectives, noTradeDays,
  } = useTradeStore();

  // Nifty live index ticker via /api/yahoo-proxy (only polls when signed in)
  const { niftyPrice, niftyChange, niftyFlash } = useNiftyTicker(Boolean(sessionUser));

  // Isolated Global Markets Journal state (strictly separate from legacy Indian data)
  const gmActiveScope = useGlobalMarketsStore((s) => s.activeScope);
  const globalView = ENABLE_GLOBAL_MARKETS && gmActiveScope === 'perpetual_futures';
  const gmSetActiveScope = useGlobalMarketsStore((s) => s.setActiveScope);
  const gmLoadForUser = useGlobalMarketsStore((s) => s.loadForUser);
  const gmUnloadUser = useGlobalMarketsStore((s) => s.unloadUser);
  const [gmQuickLogNonce, setGmQuickLogNonce] = useState(0);

  useEffect(() => {
    if (!ENABLE_GLOBAL_MARKETS) return;
    if (sessionUser?.id) {
      gmLoadForUser(sessionUser.id);
    } else {
      gmUnloadUser();
    }
  }, [sessionUser?.id, gmLoadForUser, gmUnloadUser]);

  useEffect(() => {
    const isPrivateApp = Boolean(sessionUser) || showAuthScreen || isRecoveryActive || isMfaRequired;
    const isKnownPublic = publicPath === '/' || isPublicRoutePath(publicPath);
    const meta = isPrivateApp
      ? { title: 'TradeDiary Pro — Workspace', description: 'Personal trading journal and analytics workspace.' }
      : publicPath === '/'
        ? { title: 'TradeDiary Pro — Indian Trading Journal & Analytics', description: 'Track manual trades, Indian statutory charges, psychology, and financial-year analytics in one journal.' }
        : getPublicPageMeta(publicPath);
    document.title = meta.title;
    let descEl = document.querySelector('meta[name="description"]');
    if (!descEl) { descEl = document.createElement('meta'); descEl.setAttribute('name', 'description'); document.head.appendChild(descEl); }
    descEl.setAttribute('content', meta.description);
    let robotsEl = document.querySelector('meta[name="robots"]');
    if (!robotsEl) { robotsEl = document.createElement('meta'); robotsEl.setAttribute('name', 'robots'); document.head.appendChild(robotsEl); }
    robotsEl.setAttribute('content', isPrivateApp || !isKnownPublic ? 'noindex, nofollow' : 'index, follow');
    let canonEl = document.querySelector('link[rel="canonical"]');
    if (!canonEl) { canonEl = document.createElement('link'); canonEl.setAttribute('rel', 'canonical'); document.head.appendChild(canonEl); }
    canonEl.setAttribute('href', window.location.origin + (isPrivateApp ? '/' : publicPath));
  }, [sessionUser, showAuthScreen, isRecoveryActive, isMfaRequired, publicPath]);

  const years = useMemo(() => {
    let dayBookDates: string[] = [];
    try {
      dayBookDates = Object.keys(JSON.parse(readUserScopedStorage('tdp_daybook_notes', sessionUser?.id) || '{}'));
    } catch { /* Other entries remain available if local notes cannot be read. */ }
    return financialYearOptions(
      [allTrades, allAdjustments, bankTransactions, subscriptionExpenses, allInvestments, contractNotes],
      [...Object.keys(dailyNotes), ...noTradeDays, ...dayBookDates],
      Object.keys(weeklyRetrospectives),
    );
  }, [allTrades, allAdjustments, bankTransactions, subscriptionExpenses, allInvestments,
    contractNotes, dailyNotes, noTradeDays, weeklyRetrospectives, sessionUser?.id]);

  const yearOptions = <>
    {!years.includes(selectedFY) && <option hidden value={selectedFY}>{selectedFY}</option>}
    {years.map(fy => <option key={fy} value={fy}>{fy}</option>)}
  </>;

  const activeAccountIds = brokerAccounts.filter(a => a.active).map(a => a.id);

  // Sync selectedAccountIds on initial load or when brokerAccounts/auth user change
  useEffect(() => {
    if (activeAccountIds.length === 0) return;

    try {
      const userKey = sessionUser?.id || localStorage.getItem('traders_diary_last_auth_user') || 'guest';
      const savedRaw = localStorage.getItem(`traders_diary_selected_accounts_${userKey}`) || 
                       localStorage.getItem('traders_diary_selected_accounts');

      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed.filter(id => activeAccountIds.includes(id));
          if (valid.length > 0) {
            setSelectedAccountIds(valid);
            const isAll = activeAccountIds.every(id => valid.includes(id));
            const newActive = isAll ? 'Combined' : (valid.length === 1 ? valid[0] : valid.join(','));
            setActiveAccountId(newActive);
            return;
          }
        }
      }

      const savedActive = localStorage.getItem(`traders_diary_active_account_${userKey}`) || 
                          localStorage.getItem('traders_diary_active_account');
      if (savedActive && savedActive !== 'Combined') {
        const parts = savedActive.split(',').filter(id => activeAccountIds.includes(id));
        if (parts.length > 0) {
          setSelectedAccountIds(parts);
          setActiveAccountId(savedActive);
          return;
        }
      }
    } catch (e) {
      console.error('Failed to sync accounts from storage', e);
    }

    // Default to all active accounts if nothing valid was saved
    if (selectedAccountIds.length === 0) {
      setSelectedAccountIds(activeAccountIds);
      setActiveAccountId('Combined');
    }
  }, [brokerAccounts, sessionUser]);

  const handleSelectedAccountsChange = (newSelectedIds: string[]) => {
    // Sanitize: ensure only IDs that belong to activeAccountIds are kept
    const sanitized = newSelectedIds.filter(id => activeAccountIds.includes(id));
    const effective = sanitized.length > 0 ? sanitized : activeAccountIds;
    setSelectedAccountIds(effective);

    const userKey = sessionUser?.id || localStorage.getItem('traders_diary_last_auth_user') || 'guest';
    localStorage.setItem('traders_diary_selected_accounts', JSON.stringify(effective));
    localStorage.setItem(`traders_diary_selected_accounts_${userKey}`, JSON.stringify(effective));

    const isAll = activeAccountIds.length > 0 && activeAccountIds.every(id => effective.includes(id));
    const newActive = isAll ? 'Combined' : (effective.length === 1 ? effective[0] : effective.join(','));
    setActiveAccountId(newActive);
    localStorage.setItem('traders_diary_active_account', newActive);
    localStorage.setItem(`traders_diary_active_account_${userKey}`, newActive);
  };

  const trades = useMemo(() => allTrades.filter(t => 
    !t.brokerAccountId || 
    activeAccountIds.includes(t.brokerAccountId)
  ), [allTrades, activeAccountIds]);

  const capitalAdjustments = useMemo(() => allAdjustments.filter(a => 
    !a.brokerAccountId || 
    activeAccountIds.includes(a.brokerAccountId)
  ), [allAdjustments, activeAccountIds]);

  const investments = useMemo(() => allInvestments.filter(i => 
    !i.brokerAccountId || 
    activeAccountIds.includes(i.brokerAccountId)
  ), [allInvestments, activeAccountIds]);

  const validSelected = useMemo(() => selectedAccountIds.filter(id => activeAccountIds.includes(id)), [selectedAccountIds, activeAccountIds]);
  const isCombinedView = activeAccountId === 'Combined' || 
                         validSelected.length === 0 || 
                         (activeAccountIds.length > 0 && activeAccountIds.every(id => validSelected.includes(id)));
  const effectiveSelectedIds = useMemo(() => isCombinedView ? activeAccountIds : validSelected, [isCombinedView, activeAccountIds, validSelected]);
  const selectedBrokers = useMemo(() => brokerAccounts.filter(a => effectiveSelectedIds.includes(a.id)).map(a => a.broker), [brokerAccounts, effectiveSelectedIds]);

  const filteredTrades = useMemo(() => isCombinedView
    ? trades
    : trades.filter((t) => {
        if (t.brokerAccountId) return effectiveSelectedIds.includes(t.brokerAccountId);
        return Boolean(t.broker && selectedBrokers.includes(t.broker));
      }), [isCombinedView, trades, effectiveSelectedIds, selectedBrokers]);

  const filteredAdjustments = useMemo(() => isCombinedView
    ? capitalAdjustments
    : capitalAdjustments.filter((a) => {
        if (a.brokerAccountId) return effectiveSelectedIds.includes(a.brokerAccountId);
        return Boolean(a.broker && selectedBrokers.includes(a.broker));
      }), [isCombinedView, capitalAdjustments, effectiveSelectedIds, selectedBrokers]);

  const filteredBaseCapital = useMemo(() => isCombinedView
    ? baseCapital
    : brokerAccounts.filter(a => effectiveSelectedIds.includes(a.id)).reduce((sum, a) => sum + (Number(a.startingCapital) || 0), 0),
    [isCombinedView, baseCapital, brokerAccounts, effectiveSelectedIds]);

  const totalNetPnL = useMemo(() => filteredTrades.reduce((acc, t) => acc + t.netPnL, 0), [filteredTrades]);
  const totalDeposits = useMemo(() => filteredAdjustments.filter((a) => a.type === 'DEPOSIT').reduce((acc, a) => acc + a.amount, 0), [filteredAdjustments]);
  const totalWithdrawals = useMemo(() => filteredAdjustments.filter((a) => a.type === 'WITHDRAWAL').reduce((acc, a) => acc + a.amount, 0), [filteredAdjustments]);
  const filteredInvestments = useMemo(() => isCombinedView
    ? investments
    : investments.filter(i => {
        if (i.brokerAccountId) return effectiveSelectedIds.includes(i.brokerAccountId);
        return Boolean(i.broker && selectedBrokers.includes(i.broker));
      }), [isCombinedView, investments, effectiveSelectedIds, selectedBrokers]);

  const totalInvPurchasedCost = filteredInvestments.reduce((sum, i) => sum + (i.qty * i.buyPrice), 0);
  const totalInvExitedCredit = filteredInvestments
    .filter(i => i.status === 'EXITED' && i.exitPrice)
    .reduce((sum, i) => sum + (i.qty * i.exitPrice!), 0);

  const currentCapital = filteredBaseCapital + totalNetPnL + totalDeposits - totalWithdrawals - totalInvPurchasedCost + totalInvExitedCredit;

  const totalInvCurrent = filteredInvestments
    .filter(i => i.status === 'ACTIVE' || !i.status)
    .reduce((sum, i) => sum + (i.qty * (i.currentPrice || i.buyPrice)), 0);
  const combinedWealth = currentCapital + totalInvCurrent;

  const currentTodayDateStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();
  const todayTradesCount = filteredTrades.filter(t => (t.exitDate || t.date) === currentTodayDateStr).length;


  // Dynamic Alert / Notification Center
  const {
    isNotifOpen,
    notifications,
    unreadNotificationCount,
    handleToggleNotifications,
    handleDismissNotification,
    handleDismissAllNotifications,
  } = useNotifications(trades, sessionUser?.id);

  // Setup Supabase Auth Session Listener
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    let version = 0;
    let active = true;
    let timer = 0;
    const authenticate = async () => {
      const attempt = ++version;
      const current = () => active && version === attempt;
      try {
        const {data,error} = await client.auth.getSession();
        if (!current()) return;
        if (error) throw error;
        const user = data.session?.user;
        if (!user) {
          setSessionUser(null);
          useTradeStore.getState().setAccess(null);
          setAccessError('');
          setIsMfaRequired(false);
          setAnnouncements([]);
          return;
        }
        const result = await verifyServerEntitlement();
        if (!current()) return;
        setIsMfaRequired(result.mfa);
        setAccessError('');
        if (result.mfa) { setSessionUser(null); return; }
        const showAdmin = await showAdminNavigation(user, result.access.staff === true);
        if (!current()) return;
        setAdminNavigationId(showAdmin ? user.id : null);
        const changed = useTradeStore.getState().sessionUser?.id !== user.id;
        setSessionUser(user);
        setSubscription(result.access);
        useTradeStore.getState().setAccess(result.access);
        if (changed) {
          setDismissedAnnIds([]);
          setIsRenewalDismissed(false);
          setAnnouncements([]);
          loadUserData(user.id);
        }
        if (!result.access.personal) {
          const {data:messages} = await client.from('announcements')
            .select('id,title,message,severity,isActive:is_active,createdAt:created_at')
            .eq('is_active',true).order('created_at',{ascending:false});
          if (current() && messages) setAnnouncements(messages);
        }
      } catch (err) {
        if (!current()) return;
        setAccessError(err instanceof Error ? err.message : 'Account verification failed.');
      }
    }
    function schedule() {
      version++;
      window.clearTimeout(timer);
      timer = window.setTimeout(authenticate, 0);
    }
    const { data: { subscription: listener } } = client.auth.onAuthStateChange((event: string) => {
      if (event === 'PASSWORD_RECOVERY') setIsRecoveryActive(true);
      if (event === 'SIGNED_OUT') {
        setSessionUser(null);
        useTradeStore.getState().setAccess(null);
      }
      schedule();
    });
    schedule();
    const refresh = window.setInterval(() => {
      if (!document.hidden && useTradeStore.getState().sessionUser) schedule();
    }, 120000);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.clearInterval(refresh);
      listener.unsubscribe();
    };
  }, [setSessionUser, loadUserData, authAttempt]);

  // Global 'Ctrl+K', 'N', '/', '?', and 'Esc' keyboard shortcuts
  const handleNewTrade = useCallback(() => {
    const guard = assertWriteAllowed(subscription, 'create_trade');
    if (!guard.allowed) {
      toast.error(guard.reason || 'Read-Only Mode active.');
      setIsMobileSidebarOpen(false);
      return;
    }
    setIsMobileSidebarOpen(false);
    if (globalView) {
      if (activeTab === 'help' || activeTab === 'admin') navigate('/dashboard');
      setGmQuickLogNonce((n) => n + 1);
      return;
    }
    setEditTradeId(null);
    setDuplicateTradeId(null);
    setIsLoggerOpen(true);
  }, [subscription, globalView, activeTab, navigate]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape') {
        if (isShortcutHelpOpen) { setIsShortcutHelpOpen(false); return; }
        if (isCommandPaletteOpen) { setIsCommandPaletteOpen(false); return; }
        if (isProfileSettingsOpen) { setIsProfileSettingsOpen(false); return; }
        if (isDailyNotesOpen) { setIsDailyNotesOpen(false); return; }
        if (isCapitalModalOpen) { setIsCapitalModalOpen(false); return; }
        setIsMobileSidebarOpen(false);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;

      if (e.key === '?') {
        e.preventDefault();
        setIsShortcutHelpOpen((prev) => !prev);
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        const searchEl = document.querySelector<HTMLInputElement>('input[type="search"], input[placeholder*="Search" i]');
        if (searchEl) {
          searchEl.focus();
        } else {
          setIsCommandPaletteOpen(true);
        }
        return;
      }
      if (e.key.toLowerCase() !== 'n') return;
      if (isLoggerOpen || isDailyNotesOpen || isProfileSettingsOpen || isCommandPaletteOpen || isShortcutHelpOpen) return;
      e.preventDefault();
      handleNewTrade();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLoggerOpen, isDailyNotesOpen, isProfileSettingsOpen, isCommandPaletteOpen, isShortcutHelpOpen, isCapitalModalOpen, handleNewTrade]);

  // Centralized Investments Price Sync on Startup
  useEffect(() => {
    if (hasAutoSyncedInvestments.current) return;
    if (allInvestments.some(inv => inv.status === 'ACTIVE' || !inv.status)) {
      hasAutoSyncedInvestments.current = true;
      const triggerPriceSync = async () => {
        try {
          const { updatedCount, failedSymbols } = await syncAllInvestmentPrices();
          if (updatedCount > 0) {
            console.log(`Auto-synchronized ${updatedCount} investment prices.`);
          }
          if (failedSymbols.length > 0) {
            console.warn(`LTP sync failed for symbols: ${failedSymbols.join(', ')}`);
          }
        } catch (err) {
          console.error('Failed to auto-sync investment prices on startup:', err);
        }
      };
      triggerPriceSync();
    }
  }, [allInvestments, syncAllInvestmentPrices]);

  useEffect(() => {
    applyUiDensity(getStoredUiDensity());
  }, []);



  const handleEditTrade = (id: string) => {
    setEditTradeId(id);
    setDuplicateTradeId(null);
    setIsLoggerOpen(true);
  };

  const handleDuplicateTrade = (id: string) => {
    setDuplicateTradeId(id);
    setEditTradeId(null);
    setIsLoggerOpen(true);
  };

  const handleCloseLogger = () => {
    setIsLoggerOpen(false);
    setEditTradeId(null);
    setDuplicateTradeId(null);
  };

  // Auth gate blocking access if not authenticated OR if recovery is active
  if (isRecoveryActive) {
    return <AuthScreen recoveryMode={true} onRecoveryComplete={() => setIsRecoveryActive(false)} />;
  }

  if (accessError) return <main className="glass-card" style={{margin:'12vh auto',maxWidth:480,padding:24}}>
    <p role="alert">{accessError}</p>
    <button className="btn btn-primary" onClick={() => retryAuth(n=>n+1)}>Retry</button>{' '}
    <button className="btn btn-secondary" onClick={() => void signOutUser()}>Sign out</button>
  </main>;
  if (isMfaRequired) {
    return <AuthScreen mfaMode={true} onMfaVerified={() => retryAuth(n => n + 1)} />;
  }

  if (!sessionUser) {
    if (!showAuthScreen) {
      if (publicPath !== '/' && !Object.hasOwn(PATH_TO_TAB, publicPath) && isPublicRoutePath(publicPath)) {
        return (
          <PublicInfoPages
            path={publicPath}
            onNavigate={navigatePublic}
            onGetStarted={(mode = 'signup') => {
              setAuthInitialView(mode);
              setShowAuthScreen(true);
            }}
          />
        );
      }
      if (!SHOW_LANDING_PAGE) {
        return <AuthScreen initialView={authInitialView} />;
      }
      if (publicPath !== '/' && !Object.hasOwn(PATH_TO_TAB, publicPath)) {
        return (
          <PublicInfoPages
            path={publicPath}
            onNavigate={navigatePublic}
            onGetStarted={(mode = 'signup') => {
              setAuthInitialView(mode);
              setShowAuthScreen(true);
            }}
          />
        );
      }
      return (
        <LandingPage
          onGetStarted={(mode = 'signup') => {
            setAuthInitialView(mode);
            setShowAuthScreen(true);
          }}
        />
      );
    }
    return (
      <AuthScreen
        initialView={authInitialView}
        onBackToHome={SHOW_LANDING_PAGE ? () => { setShowAuthScreen(false); navigatePublic('/'); } : undefined}
      />
    );
  }

  return (
    <div key={sessionUser.id} className={useTwoRowHeader ? "app-layout top-nav-layout app-container" : "app-layout sidebar-layout"}>
      {!useTwoRowHeader && isMobileSidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setIsMobileSidebarOpen(false)} />
      )}

      {/* Sidebar (Left side menu) */}
      {!useTwoRowHeader && (
        <aside id="diary-sidebar" className={`app-sidebar ${sidebarCompact ? 'collapsed' : ''} ${isMobileSidebarOpen ? 'mobile-open' : ''}`}>
          {/* Top brand & toggle row */}
          <div className="sidebar-brand" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', borderBottom: '1.5px solid var(--border-color)', paddingBottom: '12px', flexShrink: 0 }}>
            {sidebarCompact ? (
              <button 
                onClick={() => {
                  setIsSidebarCollapsed(false);
                  localStorage.setItem('traders_diary_sidebar_collapsed', 'false');
                }}
                style={{ 
                  background: 'transparent', 
                  border: 'none', 
                  cursor: 'pointer', 
                  color: 'var(--primary)', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  padding: '4px',
                  width: '100%' 
                }}
                title="Expand Sidebar"
              >
                <Menu size={22} />
              </button>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    padding: '1.5px',
                    background: 'linear-gradient(135deg, rgba(255, 215, 0, 0.4), rgba(255, 255, 255, 0.12))',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.5), 0 0 10px rgba(234, 179, 8, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <img 
                      src={logoImg} 
                      alt="Logo" 
                      style={{ 
                        width: '100%', 
                        height: '100%', 
                        borderRadius: '6.5px', 
                        objectFit: 'cover',
                        filter: 'brightness(1.18) contrast(1.12)' 
                      }} 
                    />
                  </div>
                  <h1 style={{ fontFamily: 'var(--font-sidebar)', fontSize: '0.98rem', fontWeight: 800, margin: 0, whiteSpace: 'nowrap', letterSpacing: '-0.025em', color: 'var(--text-main)' }}>TradeDiary Pro</h1>
                </div>
                <button 
                  onClick={() => {
                    if (isMobileSidebarOpen) { setIsMobileSidebarOpen(false); return; }
                    setIsSidebarCollapsed(true);
                    localStorage.setItem('traders_diary_sidebar_collapsed', 'true');
                  }}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--primary)', padding: '4px', display: 'flex', alignItems: 'center' }}
                  title={isMobileSidebarOpen ? "Close menu" : "Collapse Sidebar"}
                >
                  {isMobileSidebarOpen ? <X size={21} /> : <Menu size={22} />}
                </button>
              </div>
            )}
          </div>

          {/* Action Log Trade CTA */}
          <button 
            className={`sidebar-tab-btn sidebar-log-trade-btn ${isLoggerOpen ? 'active' : ''}`}
            style={{ 
              width: sidebarCompact ? '36px' : '100%',
              height: '38px', 
              borderRadius: sidebarCompact ? '50%' : '9999px',
              fontSize: '0.86rem', 
              fontWeight: 700,
              fontFamily: 'var(--font-sidebar)',
              letterSpacing: '-0.01em',
              display: 'flex',
              alignItems: 'center',
              justifyContent: sidebarCompact ? 'center' : 'flex-start',
              gap: sidebarCompact ? '0' : '10px',
              marginTop: '4px',
              flexShrink: 0,
              padding: sidebarCompact ? '0' : '0 14px',
            }} 
            onClick={handleNewTrade}
            title={isReadOnlyAccess(subscription) ? "Read-Only Mode: Your existing records are safe to view and export." : "Log Trade (N)"}
          >
            <Plus size={18} color="currentColor" />
            {!sidebarCompact && (
              <>
                <span>Log Trade</span>
                <span className="sidebar-kbd-shortcut">N</span>
              </>
            )}
          </button>

          {/* Sidebar Menu Groups */}
          <div className="sidebar-menu">
            {/* Journal & Tracking */}
            <div className="sidebar-section-header hide-collapsed">
              <span className="sidebar-section-title">Journal & Tracking</span>
              <span className="sidebar-section-line" />
            </div>

            <button 
              onClick={() => { setActiveTab('dashboard'); setIsMobileSidebarOpen(false); }} 
              ref={activeTab === 'dashboard' ? slideSelection : undefined}
              aria-current={activeTab === 'dashboard' ? 'page' : undefined}
              className={"sidebar-tab-btn " + (activeTab === 'dashboard' ? 'active' : '')}
              title="Dashboard"
            >
              <div className="sidebar-icon-pod">
                <LayoutDashboard size={18} aria-hidden />
              </div>
              <span className="hide-collapsed">Dashboard</span>
            </button>
            <button 
              onClick={() => { setActiveTab('calendar'); setIsMobileSidebarOpen(false); }} 
              ref={activeTab === 'calendar' ? slideSelection : undefined}
              aria-current={activeTab === 'calendar' ? 'page' : undefined}
              className={"sidebar-tab-btn " + (activeTab === 'calendar' ? 'active' : '')}
              title="Calendar"
            >
              <div className="sidebar-icon-pod">
                <CalendarDays size={18} aria-hidden />
              </div>
              <span className="hide-collapsed">Calendar</span>
            </button>
            <button 
              onClick={() => { setActiveTab('daybook'); setIsMobileSidebarOpen(false); }} 
              ref={activeTab === 'daybook' ? slideSelection : undefined}
              aria-current={activeTab === 'daybook' ? 'page' : undefined}
              className={"sidebar-tab-btn " + (activeTab === 'daybook' ? 'active' : '')}
              title="Day Book"
            >
              <div className="sidebar-icon-pod">
                <BookOpenText size={18} aria-hidden />
              </div>
              <span className="hide-collapsed">Day Book</span>
            </button>

            <button 
              onClick={() => { setActiveTab('logs'); setIsMobileSidebarOpen(false); }} 
              ref={activeTab === 'logs' ? slideSelection : undefined}
              aria-current={activeTab === 'logs' ? 'page' : undefined}
              className={"sidebar-tab-btn " + (activeTab === 'logs' ? 'active' : '')}
              title="Logs"
            >
              <div className="sidebar-icon-pod">
                <ListOrdered size={18} aria-hidden />
              </div>
              <span className="hide-collapsed">Logs</span>
              {gmActiveScope === 'indian' && (
                <span className="hide-collapsed sidebar-counter-badge">
                  {todayTradesCount > 0 ? `${todayTradesCount} today` : filteredTrades.length}
                </span>
              )}
            </button>
            <button 
              onClick={() => { setActiveTab('mistakes'); setIsMobileSidebarOpen(false); }} 
              ref={activeTab === 'mistakes' ? slideSelection : undefined}
              aria-current={activeTab === 'mistakes' ? 'page' : undefined}
              className={"sidebar-tab-btn " + (activeTab === 'mistakes' ? 'active' : '')}
              title="Journal & Notes"
            >
              <div className="sidebar-icon-pod">
                <NotebookPen size={18} aria-hidden />
              </div>
              <span className="hide-collapsed">Journal & Notes</span>
            </button>

            {/* Portfolio & Audit */}
            <div className="sidebar-section-header hide-collapsed">
              <span className="sidebar-section-title">Portfolio & Audit</span>
              <span className="sidebar-section-line" />
            </div>

            <button 
              onClick={() => { setActiveTab('ledger'); setIsMobileSidebarOpen(false); }} 
              ref={activeTab === 'ledger' ? slideSelection : undefined}
              aria-current={activeTab === 'ledger' ? 'page' : undefined}
              className={"sidebar-tab-btn " + (activeTab === 'ledger' ? 'active' : '')}
              title="Ledger"
            >
              <div className="sidebar-icon-pod">
                <Wallet size={18} aria-hidden />
              </div>
              <span className="hide-collapsed">Ledger</span>
            </button>
            <button 
              onClick={() => { setActiveTab('account'); setIsMobileSidebarOpen(false); }} 
              ref={activeTab === 'account' ? slideSelection : undefined}
              aria-current={activeTab === 'account' ? 'page' : undefined}
              className={"sidebar-tab-btn " + (activeTab === 'account' ? 'active' : '')}
              title={globalView ? 'Accounts' : 'Investments'}
            >
              <div className="sidebar-icon-pod">
                <ChartPie size={18} aria-hidden />
              </div>
              <span className="hide-collapsed">{globalView ? 'Accounts' : 'Investments'}</span>
            </button>

            {globalView && (
              <button onClick={() => { setActiveTab('contractNotes'); setIsMobileSidebarOpen(false); }}
                className={'sidebar-tab-btn ' + (activeTab === 'contractNotes' ? 'active' : '')} title="Import / Export">
                <div className="sidebar-icon-pod"><FileText size={18} /></div>
                <span className="hide-collapsed">Import / Export</span>
              </button>
            )}
            {/* Analysis & Config */}
            <div className="sidebar-section-header hide-collapsed">
              <span className="sidebar-section-title">Analysis & Config</span>
              <span className="sidebar-section-line" />
            </div>

            <button 
              onClick={() => { setActiveTab('strategies'); setIsMobileSidebarOpen(false); }} 
              ref={activeTab === 'strategies' ? slideSelection : undefined}
              aria-current={activeTab === 'strategies' ? 'page' : undefined}
              className={"sidebar-tab-btn " + (activeTab === 'strategies' ? 'active' : '')}
              title="Setups"
            >
              <div className="sidebar-icon-pod">
                <Target size={18} aria-hidden />
              </div>
              <span className="hide-collapsed">Setups</span>
            </button>
            <button 
              onClick={() => { setActiveTab('taxation'); setIsMobileSidebarOpen(false); }} 
              ref={activeTab === 'taxation' ? slideSelection : undefined}
              aria-current={activeTab === 'taxation' ? 'page' : undefined}
              className={"sidebar-tab-btn " + (activeTab === 'taxation' ? 'active' : '')}
              title="Taxation"
            >
              <div className="sidebar-icon-pod">
                <Calculator size={18} aria-hidden />
              </div>
              <span className="hide-collapsed">Taxation</span>
            </button>

            {/* Support & Info Tab */}
            <div className="sidebar-section-header hide-collapsed">
              <span className="sidebar-section-title">Support & Info</span>
              <span className="sidebar-section-line" />
            </div>

            <button 
              onClick={() => { setActiveTab('help'); setIsMobileSidebarOpen(false); }}
              ref={activeTab === 'help' ? slideSelection : undefined}
              aria-current={activeTab === 'help' ? 'page' : undefined}
              className={"sidebar-tab-btn " + (activeTab === 'help' ? 'active' : '')}
              title="Help & Guides"
            >
              <div className="sidebar-icon-pod">
                <LifeBuoy size={18} aria-hidden />
              </div>
              <span className="hide-collapsed">Help & Guides</span>
            </button>

            {!subscription.personal && (<button
              onClick={() => { setIsSubscriptionModalOpen(true); setIsMobileSidebarOpen(false); }}
              className="sidebar-tab-btn"
              title="Plan & Billing"
            >
              <div className="sidebar-icon-pod">
                <Crown size={18} color="#10b981" aria-hidden />
              </div>
              <span className="hide-collapsed">
                {subscription.isOwnerLifetime || isAdminUser(sessionUser)
                  ? 'Lifetime Pro'
                  : subscription.status === 'trialing' && getTrialDaysRemaining(subscription) > 0
                    ? `Trial (${getTrialDaysRemaining(subscription)}d)`
                    : isProEntitled(subscription)
                      ? 'Pro Plan'
                      : subscription.pricing?.enforcementEnabled === false ? 'Standard access' : 'Read-Only'}
              </span>
            </button>)}

            {adminNavigationId && adminNavigationId === sessionUser?.id && (
              <button
                onClick={() => { setActiveTab('admin'); setIsMobileSidebarOpen(false); }}
                ref={activeTab === 'admin' ? slideSelection : undefined}
                aria-current={activeTab === 'admin' ? 'page' : undefined}
                className={"sidebar-tab-btn " + (activeTab === 'admin' ? 'active' : '')}
                title="Super Admin Panel"
              >
                <div className="sidebar-icon-pod">
                  <ShieldCheck size={18} aria-hidden />
                </div>
                <span className="hide-collapsed">Admin Panel</span>
              </button>
            )}
          </div>

          {/* Bottom Live Status Widget */}
          {!globalView && (
          <div className="hide-collapsed sidebar-status-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span style={{ fontSize: '0.67rem', fontWeight: 700, color: 'var(--muted)' }}>
                {activeAccountIds.length > 1 ? `${activeAccountIds.length} Brokers Linked` : '1 Broker Linked'}
              </span>
              <span style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--accent-light)', background: 'rgba(10, 132, 255, 0.14)', padding: '1px 8px', borderRadius: '9999px', border: '1px solid rgba(10, 132, 255, 0.28)' }}>
                {selectedFY || 'FY 26-27'}
              </span>
            </div>
            <div style={{ fontSize: '0.66rem', color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {isCombinedView ? 'Multi-Broker Terminal' : (() => {
                const acc = brokerAccounts.find(a => a.id === activeAccountId);
                return acc ? `${acc.broker} (${acc.accountName})` : 'Primary Broker';
              })()}
            </div>
          </div>)}

          {/* Sidebar Footer */}
          <div className="sidebar-footer" style={{ flexShrink: 0 }}>
            {/* Profile trigger */}
            <div style={{ position: 'relative', flexGrow: 1, display: 'flex', justifyContent: sidebarCompact ? 'center' : 'flex-start' }}>
              <div 
                onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '6px', 
                  background: isProfileMenuOpen ? 'var(--primary-glow)' : 'transparent', 
                  borderRadius: '8px', 
                  padding: '4px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  justifyContent: sidebarCompact ? 'center' : 'flex-start'
                }}
                title="Profile Settings"
              >
                {userAvatar && (userAvatar.startsWith('data:image/') || userAvatar.startsWith('http')) ? (
                  <img 
                    src={userAvatar} 
                    alt="Avatar" 
                    style={{ width: '30px', height: '30px', borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--border-strong)', flexShrink: 0 }} 
                  />
                ) : (
                  <div style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    background: 'var(--surface-hover)',
                    color: 'var(--text)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '0.76rem',
                    border: '1px solid var(--border-strong)',
                    flexShrink: 0
                  }}>
                    {(userName || 'Sachin').charAt(0).toUpperCase()}
                  </div>
                )}
                {!sidebarCompact && (
                  <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, maxWidth: '120px' }}>
                    <span style={{ color: 'var(--text-main)', fontFamily: 'var(--font-sidebar)', fontWeight: 700, fontSize: '0.78rem', letterSpacing: '-0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {userName || sessionUser?.email?.split('@')[0] || 'Trader'}
                    </span>
                    {sessionUser?.email && (
                      <span title={sessionUser.email} style={{ color: 'var(--muted)', fontSize: '0.66rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {sessionUser.email}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Glassmorphic Profile Menu Dropdown */}
              {isProfileMenuOpen && (
                <div 
                  ref={exitMenu} className="glass-card motion-menu motion-bottom"
                  style={{ 
                    position: 'absolute', 
                    left: sidebarCompact ? '40px' : '0px',
                    right: 'auto',
                    bottom: sidebarCompact ? '0px' : '46px',
                    width: '230px', 
                    zIndex: 2000, 
                    padding: '8px',
                    boxShadow: 'var(--shadow-glow)',
                    border: '1.5px solid var(--border-color-active)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    background: 'var(--bg-tooltip-opaque)'
                  }}
                >
                  <div style={{ padding: '6px 8px 8px', borderBottom: '1px solid var(--border)', marginBottom: '2px' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {userName || sessionUser?.email?.split('@')[0] || 'Trader'}
                    </div>
                    {sessionUser?.email && (
                      <div style={{ fontSize: '0.72rem', color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={sessionUser.email}>
                        {sessionUser.email}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setIsProfileSettingsOpen(true);
                      setIsProfileMenuOpen(false);
                    }}
                    className="btn btn-secondary"
                    style={{ 
                      justifyContent: 'flex-start', 
                      border: 'none', 
                      fontSize: '0.72rem', 
                      padding: '6px 8px', 
                      width: '100%', 
                      gap: '6px',
                      background: 'rgba(255,255,255,0.015)',
                      cursor: 'pointer'
                    }}
                  >
                    <span>⚙️</span>
                    <strong style={{ color: 'var(--text-main)' }}>Settings</strong>
                  </button>
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      <div className={useTwoRowHeader ? "" : "main-content-wrapper"}>
        {/* If top navigation layout, render the traditional top header container */}
        {useTwoRowHeader ? (
          <div className="sticky-header-container">
            <header className="app-header" style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'stretch' }}>
          {/* Row 1: Identity & App Settings */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'nowrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border)',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <img 
                  src={logoImg} 
                  alt="TradeDiary Pro Logo" 
                  style={{ 
                    width: '100%', 
                    height: '100%', 
                    objectFit: 'cover',
                  }} 
                />
              </div>

              <div>
                <h1 style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}>
                  {userName || 'Sachin'}'s Trade Diary
                  {!globalView && (
                  <select
                    value={selectedFY}
                    onChange={(e) => setSelectedFY(e.target.value)}
                    style={{
                      fontSize: '1.1rem',
                      fontWeight: 800,
                      fontFamily: 'var(--font-sans)',
                      letterSpacing: '-0.02em',
                      padding: '2px 14px',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      border: '1.5px solid var(--border-color)',
                      borderRadius: '9999px',
                      outline: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      marginLeft: '8px',
                      height: '34px',
                      verticalAlign: 'middle'
                    }}
                    className="fy-header-select"
                  >
                    {yearOptions}
                  </select>)}
                </h1>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px', whiteSpace: 'nowrap' }}>
                  {globalView ? 'Global Markets Journal' : 'Advanced stock & options cognitive audit journal'}
                </p>
              </div>
            </div>

            {/* Notification, and User Profile Info */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0 }}>
              {/* Bell Icon & Notification Center */}
              {!globalView && (
              <div style={{ position: 'relative' }}>
                <button 
                  onClick={handleToggleNotifications}
                  className="btn btn-secondary icon-action"
                  style={{ 
                    width: '48px', 
                    height: '48px', 
                    padding: 0, 
                    borderRadius: '12px', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    position: 'relative',
                    background: isNotifOpen ? 'var(--primary-glow)' : 'var(--bg-card)',
                    border: isNotifOpen ? '1px solid var(--border-color-active)' : '1.5px solid var(--border-color)',
                    cursor: 'pointer'
                  }}
                  title="Alerts Center"
                >
                  <Bell size={18} color={unreadNotificationCount > 0 ? 'var(--color-loss)' : 'var(--text-main)'} />
                  {unreadNotificationCount > 0 && (
                    <span 
                      style={{ 
                        position: 'absolute', 
                        top: '2px', 
                        right: '2px', 
                        background: 'var(--color-loss)', 
                        color: '#fff', 
                        fontSize: '0.62rem', 
                        fontWeight: 'bold',
                        borderRadius: '50%', 
                        width: '15px', 
                        height: '15px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        boxShadow: '0 0 8px var(--color-loss)'
                      }}
                    >
                      {unreadNotificationCount}
                    </span>
                  )}
                </button>

                {/* Glassmorphic Dropdown Panel */}
                {isNotifOpen && (
                  <div 
                    ref={exitMenu} className="glass-card motion-menu"
                    style={{ 
                      position: 'absolute', 
                      right: 0, 
                      top: '56px', 
                      width: '320px', 
                      maxHeight: '400px', 
                      overflowY: 'auto',
                      zIndex: 2000, 
                      padding: '16px',
                      boxShadow: 'var(--shadow-glow)',
                      border: '1.5px solid var(--border-color-active)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                      background: 'var(--bg-tooltip-opaque)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>Alerts & Notifications</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{notifications.length} Active</span>
                        {notifications.length > 0 && (
                          <button
                            onClick={handleDismissAllNotifications}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--primary)',
                              fontSize: '0.68rem',
                              fontWeight: 650,
                              cursor: 'pointer',
                              padding: '2px 4px',
                              borderRadius: '4px'
                            }}
                            title="Dismiss all active alerts"
                          >
                            Clear All
                          </button>
                        )}
                      </div>
                    </div>

                    {notifications.length > 0 ? (
                      notifications.map((n) => (
                        <div 
                          key={n.id}
                          style={{ 
                            padding: '10px', 
                            borderRadius: '6px', 
                            fontSize: '0.75rem', 
                            borderLeft: "3px solid " + (n.type === "danger" ? "var(--color-loss)" : n.type === "warning" ? "#fb923c" : "var(--primary)"),
                            background: 'rgba(255, 255, 255, 0.015)',
                            border: '1px solid var(--border-color)',
                            borderLeftWidth: '3px'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4px' }}>
                            <strong style={{ color: 'var(--text-main)', fontSize: '0.78rem' }}>{n.title}</strong>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)' }}>{n.timestamp}</span>
                              <button
                                onClick={(e) => handleDismissNotification(n.id, e)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: 'var(--text-muted)',
                                  cursor: 'pointer',
                                  padding: '1px 3px',
                                  lineHeight: 1,
                                  fontSize: '0.75rem',
                                  borderRadius: '3px'
                                }}
                                title="Dismiss alert"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                          <p style={{ color: 'var(--text-muted)', lineHeight: '1.3', margin: 0 }}>{n.message}</p>
                        </div>
                      ))
                    ) : (
                      <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.78rem' }}>
                        ✓ No active alerts.
                      </div>
                    )}
                  </div>
                )}
              </div>)}

              {/* User account info card container */}
              <div style={{ position: 'relative' }}>
                <div 
                  onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '10px', 
                    background: isProfileMenuOpen ? 'var(--primary-glow)' : 'var(--bg-card)', 
                    border: isProfileMenuOpen ? '1px solid var(--border-color-active)' : '1.5px solid var(--border-color)', 
                    borderRadius: '12px', 
                    padding: '6px 12px',
                    height: '48px',
                    fontSize: '0.92rem',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                  title="Account Menu"
                >
                  <span style={{ display: 'flex', alignItems: 'center', width: '38px', height: '38px', justifyContent: 'center' }}>
                    {userAvatar && (userAvatar.startsWith('data:image/') || userAvatar.startsWith('http')) ? (
                      <img 
                        src={userAvatar} 
                        alt="Avatar" 
                        style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover' }} 
                      />
                    ) : (
                      <div style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, var(--primary) 0%, rgba(6, 182, 212, 0.4) 100%)',
                        color: '#fff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '1.05rem',
                        border: '1.2px solid rgba(255, 255, 255, 0.1)'
                      }}>
                        {(userName || 'Sachin').charAt(0).toUpperCase()}
                      </div>
                    )}
                  </span>
                  <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2, maxWidth: '170px' }}>
                    <strong style={{ color: 'var(--text-main)', fontWeight: 700, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {userName || sessionUser?.email?.split('@')[0] || 'Trader'}
                    </strong>
                    {sessionUser?.email && (
                      <span title={sessionUser.email} style={{ fontSize: '0.7rem', color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {sessionUser.email}
                      </span>
                    )}
                  </div>
                </div>

                {/* Glassmorphic Profile Menu Dropdown */}
                {isProfileMenuOpen && (
                  <div 
                    ref={exitMenu} className="glass-card motion-menu"
                    style={{ 
                      position: 'absolute', 
                      right: 0, 
                      top: '56px', 
                      width: '235px', 
                      zIndex: 2000, 
                      padding: '8px',
                      boxShadow: 'var(--shadow-glow)',
                      border: '1.5px solid var(--border-color-active)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      background: 'var(--bg-tooltip-opaque)'
                    }}
                  >
                    <div style={{ padding: '6px 8px 8px', borderBottom: '1px solid var(--border)', marginBottom: '2px' }}>
                      <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {userName || sessionUser?.email?.split('@')[0] || 'Trader'}
                      </div>
                      {sessionUser?.email && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={sessionUser.email}>
                          {sessionUser.email}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setIsProfileSettingsOpen(true);
                        setIsProfileMenuOpen(false);
                      }}
                      className="btn btn-secondary"
                      style={{ 
                        justifyContent: 'flex-start', 
                        border: 'none', 
                        fontSize: '0.78rem', 
                        padding: '6px 10px', 
                        width: '100%', 
                        gap: '8px',
                        background: 'rgba(255,255,255,0.015)',
                        cursor: 'pointer'
                      }}
                    >
                      <span>⚙️</span>
                      <strong style={{ color: 'var(--text-main)' }}>Trader Settings</strong>
                    </button>
                  </div>
                )}
              </div>

              <ThemeSwitch />
              {/* Standalone Logout Action Button (kept on top) */}
              <button 
                onClick={() => {
                  if (window.confirm('Are you sure you want to log out of your trading journal?')) {
                    signOutUser();
                  }
                }}
                className="btn btn-secondary icon-action"
                style={{ 
                  width: '48px', 
                  height: '48px', 
                  padding: 0, 
                  borderRadius: '12px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  background: 'var(--bg-card)',
                  border: '1.5px solid var(--border-color)',
                  color: 'var(--color-loss)',
                  flexShrink: 0,
                  cursor: 'pointer'
                }}
                title="Log Out"
              >
                <LogOut size={18} />
              </button>
            </div>
          </div>

          {/* Row 2: Account Context, Capital, Nifty simulated Ticker & Live Clock */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'nowrap', overflowX: 'auto', msOverflowStyle: 'none', scrollbarWidth: 'none', gap: '8px', borderTop: '1.5px solid var(--border-color)', paddingTop: '12px', marginTop: '4px' }}>
            {globalView ? <><GlobalMarketFilters owner={sessionUser.id} /><button className="btn btn-secondary" aria-label="Toggle P&L" onClick={togglePnlVisibility}>{isPnlVisible ? <EyeOff size={16}/> : <Eye size={16}/>}</button></> : <>
            {/* Global Account Selector Dropdown */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>Active Account:</span>
              <AccountFilterDropdown 
                brokerAccounts={brokerAccounts}
                selectedAccountIds={selectedAccountIds}
                onChange={handleSelectedAccountsChange}
              />
            </div>

            {/* Current Capital Balance */}
            <div 
              onClick={() => setIsCapitalModalOpen(true)}
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '6px', 
                background: 'var(--bg-card)', 
                border: '1.5px solid var(--border-color)', 
                borderRadius: '10px', 
                padding: '4px 10px',
                height: '38px',
                boxShadow: 'var(--shadow-card)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              className="hover-card"
              title="Click to view Pocket Money In vs Trading Profit/Loss breakdown"
            >
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Current Capital:</span>
              <span 
                style={{ 
                  fontSize: '0.85rem', 
                  fontWeight: 700, 
                  fontFamily: 'var(--font-mono)',
                  color: !isPnlVisible ? 'var(--muted)' : totalNetPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)'
                }}
              >
                ₹{isPnlVisible ? Math.round(currentCapital).toLocaleString('en-IN') : '••••'}
              </span>
              <span style={{ fontSize: '0.65rem', color: 'var(--primary)', opacity: 0.85, marginLeft: '2px' }}>📊</span>
            </div>

            {/* Special Day-End Notes Action Button */}
            <button
              onClick={() => handleOpenDailyNotes()}
              className="btn btn-secondary"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: 'rgba(56, 189, 248, 0.12)',
                border: '1.5px solid rgba(56, 189, 248, 0.35)',
                borderRadius: '10px',
                padding: '4px 12px',
                height: '38px',
                boxShadow: 'var(--shadow-card)',
                whiteSpace: 'nowrap',
                color: 'var(--accent-light)',
                fontWeight: 650,
                fontSize: '0.8rem',
                cursor: 'pointer',
                flexShrink: 0
              }}
              title="Record or view important notes for the trading day (Divasachi Note & Reflection)"
            >
              <NotebookPen size={15} />
              <span>Day-End Notes</span>
            </button>

            {/* Combined Portfolio Wealth (Total Wealth) */}
            <div 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '6px', 
                background: 'var(--bg-card)', 
                border: '1.5px solid var(--border-color)', 
                borderRadius: '10px', 
                padding: '4px 10px',
                height: '38px',
                boxShadow: 'var(--shadow-card)',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Wealth:</span>
              <span 
                style={{ 
                  fontSize: '0.85rem', 
                  fontWeight: 700, 
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--color-win)' 
                }}
              >
                ₹{isPnlVisible ? Math.round(combinedWealth).toLocaleString('en-IN') : '••••'}
              </span>
            </div>

            {/* Today's Live P&L Badge */}
            {(() => {
              const getTodayNetPnL = () => {
                const now = new Date();
                const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                const todayTrades = filteredTrades.filter(t => (t.exitDate || t.date) === todayStr);
                if (todayTrades.length === 0) return null;
                return todayTrades.reduce((sum, t) => sum + (t.netPnL || 0), 0);
              };
              const todayPnL = isPnlVisible ? getTodayNetPnL() : null;
              const isProfit = todayPnL !== null && todayPnL >= 0;

              return (
                 <div 
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '6px', 
                    background: 'var(--bg-card)', 
                    border: '1.5px solid var(--border-color)', 
                    borderRadius: '10px', 
                    padding: '4px 10px',
                    height: '38px',
                    boxShadow: 'var(--shadow-card)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                  title="Realized Net P&L from trades executed today"
                >
                  <span 
                    style={{ 
                      width: '6px', 
                      height: '6px', 
                      borderRadius: '50%', 
                      background: todayPnL === null ? '#888' : isProfit ? 'var(--color-win)' : 'var(--color-loss)',
                      boxShadow: todayPnL === null ? 'none' : isProfit ? '0 0 8px var(--color-win)' : '0 0 8px var(--color-loss)',
                      animation: todayPnL === null ? 'none' : 'pulse 2s infinite ease-in-out',
                      transition: 'all 0.3s ease'
                    }}
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Today's P&L:</span>
                  <span 
                    style={{ 
                      fontSize: '0.85rem', 
                      fontWeight: 700, 
                      fontFamily: 'var(--font-mono)',
                      color: todayPnL === null ? 'var(--text-dim)' : isProfit ? 'var(--color-win)' : 'var(--color-loss)' 
                    }}
                  >
                    {!isPnlVisible ? '••••' : todayPnL === null
                      ? 'No Trades' 
                      : (isProfit ? '+' : '') + '₹' + (isPnlVisible ? Math.round(todayPnL).toLocaleString('en-IN') : '••••')
                    }
                  </span>
                </div>
              );
            })()}

            {/* Nifty */}
            <div 
              style={{ 
                marginLeft: 'auto',
                padding: '4px 10px', 
                background: niftyFlash === 'up' ? 'rgba(16, 185, 129, 0.12)' : niftyFlash === 'down' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(255, 255, 255, 0.03)', 
                border: niftyFlash === 'up' ? '1.5px solid var(--color-win)' : niftyFlash === 'down' ? '1.5px solid var(--color-loss)' : '1.5px solid var(--border-color)', 
                borderRadius: '10px', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '8px',
                height: '38px',
                transition: 'all 0.3s ease',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              <span 
                style={{ 
                  display: 'inline-block', 
                  width: '8px', 
                  height: '8px', 
                  borderRadius: '50%', 
                  background: isMarketOpen() ? 'var(--color-win)' : 'var(--color-loss)',
                  boxShadow: isMarketOpen() ? '0 0 8px var(--color-win)' : 'none',
                  animation: isMarketOpen() ? 'pulse 1.5s infinite' : 'none'
                }}
                title={isMarketOpen() ? 'Market is LIVE' : 'Market is CLOSED (Off-Market)'}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                NIFTY {isMarketOpen() ? '(LIVE)' : '(OFF)'}:
              </span>
              <strong style={{ fontSize: '0.82rem', color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>
                {niftyPrice !== null ? niftyPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '--'}
              </strong>
              <span 
                style={{ 
                  fontSize: '0.72rem', 
                  color: niftyChange === null ? 'var(--text-dim)' : niftyChange >= 0 ? 'var(--color-win)' : 'var(--color-loss)', 
                  fontWeight: 700, 
                  fontFamily: 'var(--font-mono)' 
                }}
              >
                {niftyChange !== null ? `${niftyChange >= 0 ? '+' : ''}${niftyChange.toFixed(2)}` : '--'}
              </span>
            </div>
</>}
            {/* Clock */}
            <div style={{ padding: '4px 10px', background: 'rgba(255, 255, 255, 0.03)', border: '1.5px solid var(--border-color)', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px', height: '38px', whiteSpace: 'nowrap', flexShrink: 0 }}>
              <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: 'var(--primary)' }}></span>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                <LiveClock />
              </span>
            </div>
          </div>
        </header>
            <nav style={{ margin: '16px 0 16px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '28px', flexWrap: 'wrap' }}>
          {/* Group 1: Journaling & Tracking */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.65rem', fontWeight: 800, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.08em', paddingLeft: '4px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#3b82f6', display: 'inline-block' }}></span>
              Journal & Tracking
            </span>
            <div className="nav-tab-container" style={{ margin: 0 }}>
              <button 
                onClick={() => setActiveTab('dashboard')} 
                ref={activeTab === 'dashboard' ? slideSelection : undefined}
                className={"nav-tab " + (activeTab === 'dashboard' ? 'active' : '')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <LayoutDashboard size={15} color="#38bdf8" />
                Dashboard
              </button>
              <button 
                onClick={() => setActiveTab('calendar')} 
                ref={activeTab === 'calendar' ? slideSelection : undefined}
                className={"nav-tab " + (activeTab === 'calendar' ? 'active' : '')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Calendar size={15} color="#a855f7" />
                Calendar
              </button>
              <button 
                onClick={() => setActiveTab('daybook')} 
                ref={activeTab === 'daybook' ? slideSelection : undefined}
                className={"nav-tab " + (activeTab === 'daybook' ? 'active' : '')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <BookOpen size={15} color="#60a5fa" />
                Day Book
              </button>

              <button 
                onClick={() => setActiveTab('logs')} 
                ref={activeTab === 'logs' ? slideSelection : undefined}
                className={"nav-tab " + (activeTab === 'logs' ? 'active' : '')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <History size={15} color="#34d399" />
                Logs
              </button>
              <button 
                onClick={() => setActiveTab('mistakes')} 
                ref={activeTab === 'mistakes' ? slideSelection : undefined}
                className={"nav-tab " + (activeTab === 'mistakes' ? 'active' : '')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                title="Journal & Notes"
              >
                <BookOpenCheck size={15} color="#38bdf8" />
                Journal & Notes
              </button>
            </div>
          </div>

          {/* Group 2: Portfolio & Reports */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.65rem', fontWeight: 800, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.08em', paddingLeft: '4px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }}></span>
              Portfolio & Audit
            </span>
            <div className="nav-tab-container" style={{ margin: 0 }}>
              <button 
                onClick={() => setActiveTab('ledger')} 
                ref={activeTab === 'ledger' ? slideSelection : undefined}
                className={"nav-tab " + (activeTab === 'ledger' ? 'active' : '')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Receipt size={15} color="#f59e0b" />
                Ledger
              </button>
              <button 
                onClick={() => setActiveTab('account')} 
                ref={activeTab === 'account' ? slideSelection : undefined}
                className={"nav-tab " + (activeTab === 'account' ? 'active' : '')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Briefcase size={15} color="#3b82f6" />
                {globalView ? 'Accounts' : 'Investments'}
              </button>
              <button 
                onClick={() => setActiveTab('contractNotes')} 
                ref={activeTab === 'contractNotes' ? slideSelection : undefined}
                className={"nav-tab " + (activeTab === 'contractNotes' ? 'active' : '')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <FileText size={15} color="#10b981" />
                {globalView ? 'Import / Export' : 'Contract Notes'}
              </button>
            </div>
          </div>

          {/* Group 3: Setup & Taxes */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.65rem', fontWeight: 800, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.08em', paddingLeft: '4px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ec4899', display: 'inline-block' }}></span>
              Analysis & Config
            </span>
            <div className="nav-tab-container" style={{ margin: 0 }}>
              <button 
                onClick={() => setActiveTab('strategies')} 
                ref={activeTab === 'strategies' ? slideSelection : undefined}
                className={"nav-tab " + (activeTab === 'strategies' ? 'active' : '')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Compass size={15} color="#ec4899" />
                Setups
              </button>
              <button 
                onClick={() => setActiveTab('taxation')} 
                ref={activeTab === 'taxation' ? slideSelection : undefined}
                className={"nav-tab " + (activeTab === 'taxation' ? 'active' : '')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Percent size={15} color="#f97316" />
                Taxation
              </button>

              <button 
                onClick={() => setActiveTab('help')}
                ref={activeTab === 'help' ? slideSelection : undefined}
                className={"nav-tab " + (activeTab === 'help' ? 'active' : '')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <HelpCircle size={15} color={activeTab === 'help' ? '#fff' : '#06b6d4'} />
                Help
              </button>

              {!subscription.personal && (<button
              onClick={() => { setIsSubscriptionModalOpen(true); setIsMobileSidebarOpen(false); }}
              className="sidebar-tab-btn"
              title="Plan & Billing"
            >
              <div className="sidebar-icon-pod">
                <Crown size={18} color="#10b981" aria-hidden />
              </div>
              <span className="hide-collapsed">
                {subscription.isOwnerLifetime || isAdminUser(sessionUser)
                  ? 'Lifetime Pro'
                  : subscription.status === 'trialing' && getTrialDaysRemaining(subscription) > 0
                    ? `Trial (${getTrialDaysRemaining(subscription)}d)`
                    : isProEntitled(subscription)
                      ? 'Pro Plan'
                      : subscription.pricing?.enforcementEnabled === false ? 'Standard access' : 'Read-Only'}
              </span>
            </button>)}

            {adminNavigationId && adminNavigationId === sessionUser?.id && (
                <button
                  onClick={() => setActiveTab('admin')}
                  ref={activeTab === 'admin' ? slideSelection : undefined}
                  className={"nav-tab " + (activeTab === 'admin' ? 'active' : '')}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <ShieldCheck size={15} color={activeTab === 'admin' ? '#fff' : '#10b981'} />
                  Admin
                </button>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={{ fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', visibility: 'hidden' }}>&nbsp;</span>
          <button 
            className={`btn ${isLoggerOpen ? 'btn-primary' : 'btn-secondary'}`} 
            style={{ 
              height: '38px', 
              padding: '0 20px', 
              borderRadius: '9999px', 
              fontSize: '0.85rem', 
              boxShadow: isLoggerOpen ? '0 4px 12px var(--primary-glow)' : 'none',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }} 
            onClick={handleNewTrade}
          >
            <Plus size={17} />
            <span>Log Trade</span>
          </button>
        </div>
      </nav>
          </div>
        ) : (
          /* If sidebar layout, render the compact Top Status Bar */
          <header className="main-content-header">
            {/* Mobile Menu Toggle Button */}
            <button
              onClick={() => setIsMobileSidebarOpen(true)}
              className="show-mobile-only"
              style={{
                background: 'var(--bg-card)',
                border: '1.2px solid var(--border-color)',
                borderRadius: '9999px',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: 'var(--primary)',
                marginRight: '8px'
              }}
              title="Open Menu"
              aria-expanded={isMobileSidebarOpen}
              aria-controls="diary-sidebar"
            >
              <Menu size={16} />
            </button>

            {/* Market Scope + Account & Financial Year Selectors (Single Compact Row) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
              {ENABLE_GLOBAL_MARKETS && (
                <MarketScopeSelector value={gmActiveScope} onChange={scope => {
                  setGmQuickLogNonce(0);
                  gmSetActiveScope(scope);
                  setActiveTab('dashboard');
                }} />
              )}
              {globalView ? <GlobalMarketFilters owner={sessionUser.id} /> : (
              <div className="header-filters" data-segment={showSegment} style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {/* Account Dropdown */}
              {/* Account Dropdown with Checkbox Ticks */}
              <AccountFilterDropdown 
                brokerAccounts={brokerAccounts}
                selectedAccountIds={selectedAccountIds}
                onChange={handleSelectedAccountsChange}
              />

              {/* Financial Year Select */}
              <select
                aria-label="Financial year"
                value={selectedFY}
                onChange={(e) => setSelectedFY(e.target.value)}
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  fontFamily: 'var(--font-sans)',
                  letterSpacing: '-0.01em',
                  padding: '2px 14px',
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '9999px',
                  height: '32px',
                  cursor: 'pointer'
                }}
              >
                {yearOptions}
              </select>

              {showSegment && <select
                value={selectedSegment}
                onChange={(e) => setSelectedSegment(e.target.value)}
                aria-label="Filter by Segment"
                className="segment-selector"
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  fontFamily: 'var(--font-sans)',
                  letterSpacing: '-0.01em',
                  padding: '2px 12px',
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '9999px',
                  height: '32px',
                  cursor: 'pointer'
                }}
              >
                <option value="All">All Segments</option>
                <option value="Options">Options</option>
                <option value="Futures">Futures</option>
                <option value="Equity">Equity</option>
                <option value="Commodity">Commodity</option>
                <option value="Currency">Currency</option>
              </select>}
            </div>)}
            </div>

            {/* Right controls: Wealth, Nifty, Clock (>=1280px), Status popover (<1280px), Sync, Ctrl+K, Alerts */}
            <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              <button type="button" className="btn btn-secondary icon-action privacy-toggle"
                aria-label={isPnlVisible ? 'Hide P&L' : 'Show P&L'}
                title={isPnlVisible ? 'Hide P&L' : 'Show P&L'}
                onClick={togglePnlVisibility}>
                {isPnlVisible ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
              <ThemeSwitch />
              {!globalView && <>
              {/* Capital & Total Wealth pills (visible >= 640px; also in Status popover < 1280px) */}
              {(() => {
                const capCard = formatIndianCard(currentCapital);
                const wealthCard = formatIndianCard(combinedWealth);
                return (
                  <>
                    <div
                      onClick={() => setIsCapitalModalOpen(true)}
                      className="header-cardlet hover-card hide-below-640"
                      style={{
                        fontSize: '0.73rem',
                        color: 'var(--text-muted)',
                        background: 'var(--surface-subtle)',
                        border: '1px solid var(--border)',
                        borderRadius: '9999px',
                        padding: '4px 12px',
                        height: '30px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        cursor: 'pointer',
                      }}
                      title={isPnlVisible ? `Capital: ${capCard.full} (Click for breakdown)` : 'Capital (Hidden)'}
                    >
                      <span style={{ fontSize: '0.67rem', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700, color: 'var(--muted)' }}>
                        Capital
                      </span>
                      <strong style={{ color: !isPnlVisible ? 'var(--muted)' : totalNetPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)', fontFamily: 'var(--font-mono)', fontWeight: 750 }}>
                        {isPnlVisible ? capCard.short : '••••'}
                      </strong>
                    </div>
                    <div
                      onClick={() => setIsCapitalModalOpen(true)}
                      className="header-cardlet hover-card hide-below-640"
                      style={{
                        fontSize: '0.73rem',
                        color: 'var(--text-muted)',
                        background: 'var(--surface-subtle)',
                        border: '1px solid var(--border)',
                        borderRadius: '9999px',
                        padding: '4px 12px',
                        height: '30px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        cursor: 'pointer',
                      }}
                      title={isPnlVisible ? `Total Wealth: ${wealthCard.full}` : 'Total Wealth (Hidden)'}
                    >
                      <span style={{ fontSize: '0.67rem', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700, color: 'var(--muted)' }}>
                        Total Wealth
                      </span>
                      <strong style={{ color: 'var(--color-win)', fontFamily: 'var(--font-mono)', fontWeight: 750 }}>
                        {isPnlVisible ? wealthCard.short : '••••'}
                      </strong>
                    </div>
                  </>
                );
              })()}

              {/* Desktop Nifty + Clock (>= 1280px) */}
              <div className="header-status-desktop">
                <div
                  className="header-cardlet"
                  style={{
                    fontSize: '0.73rem',
                    color: 'var(--text-muted)',
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                    borderRadius: '9999px',
                    padding: '4px 12px',
                    height: '30px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  {(niftyChange ?? 0) >= 0 ? (
                    <TrendingUp size={13} color={niftyChange === null ? 'var(--text-dim)' : 'var(--color-win)'} style={{ flexShrink: 0 }} />
                  ) : (
                    <TrendingDown size={13} color="var(--color-loss)" style={{ flexShrink: 0 }} />
                  )}
                  <span style={{ fontSize: '0.67rem', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700, color: 'var(--muted)' }}>NIFTY</span>
                  <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-mono)', fontWeight: 750 }}>
                    {niftyPrice !== null ? niftyPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '--'}
                  </strong>
                  <span style={{ color: niftyChange === null ? 'var(--text-dim)' : niftyChange >= 0 ? 'var(--color-win)' : 'var(--color-loss)', fontWeight: 750, fontFamily: 'var(--font-mono)', fontSize: '0.70rem' }}>
                    {niftyChange !== null ? `(${niftyChange >= 0 ? '+' : ''}${niftyChange.toFixed(2)})` : '(--)'}
                  </span>
                </div>

                <div
                  className="header-cardlet"
                  style={{
                    fontSize: '0.71rem',
                    color: 'var(--text-muted)',
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                    borderRadius: '9999px',
                    padding: '4px 12px',
                    height: '30px',
                    display: 'flex',
                    alignItems: 'center',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  <LiveClock />
                </div>
              </div>

              {/* Compact Status Popover (< 1280px) */}
              <div className="header-status-popover-wrap">
                <button
                  type="button"
                  onClick={() => setIsStatusPopoverOpen((prev) => !prev)}
                  className="btn btn-secondary"
                  style={{
                    height: '30px',
                    padding: '0 10px',
                    fontSize: '0.71rem',
                    gap: '6px',
                    color: 'var(--text-muted)',
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                  }}
                  title="Market Status & Clock"
                >
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: isMarketOpen() ? 'var(--profit)' : 'var(--dim)',
                    }}
                  />
                  <span>Status</span>
                </button>
                {isStatusPopoverOpen && (
                  <div
                    ref={exitMenu} className="glass-card motion-menu"
                    style={{
                      position: 'absolute',
                      top: '38px',
                      right: 0,
                      zIndex: 80,
                      padding: '10px 12px',
                      minWidth: '210px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      boxShadow: 'var(--shadow-lg)',
                    }}
                  >
                    <div
                      onClick={() => {
                        setIsStatusPopoverOpen(false);
                        setIsCapitalModalOpen(true);
                      }}
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', cursor: 'pointer' }}
                    >
                      <span style={{ color: 'var(--text-dim)', fontWeight: 700 }}>Capital</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: !isPnlVisible ? 'var(--muted)' : totalNetPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                        {isPnlVisible ? formatIndianCard(currentCapital).full : '••••'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem' }}>
                      <span style={{ color: 'var(--text-dim)', fontWeight: 700 }}>Total Wealth</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--color-win)' }}>
                        {isPnlVisible ? formatIndianCard(combinedWealth).full : '••••'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem' }}>
                      <span style={{ color: 'var(--text-dim)', fontWeight: 700 }}>NIFTY 50</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--text-main)' }}>
                        {niftyPrice !== null ? niftyPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '--'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem' }}>
                      <span style={{ color: 'var(--text-dim)', fontWeight: 700 }}>Time</span>
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                        <LiveClock />
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Vertical Divider */}
              <div style={{ width: '1px', height: '18px', background: 'var(--border-color)', margin: '0 4px' }} />

              {/* Notification Icon */}
              <div style={{ position: 'relative' }}>
                <button 
                  onClick={handleToggleNotifications}
                  className="btn btn-secondary icon-action"
                  style={{ 
                    width: '32px', 
                    height: '32px', 
                    padding: 0, 
                    borderRadius: '8px', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    position: 'relative', 
                    cursor: 'pointer',
                    background: isNotifOpen ? 'var(--primary-glow)' : 'var(--bg-card)',
                    border: isNotifOpen ? '1px solid var(--border-color-active)' : '1.2px solid var(--border-color)'
                  }}
                  title="Alerts Center"
                >
                  <Bell size={15} color={unreadNotificationCount > 0 ? 'var(--color-loss)' : 'var(--text-main)'} />
                  {unreadNotificationCount > 0 && (
                    <span 
                      style={{ 
                        position: 'absolute', 
                        top: '1px', 
                        right: '1px', 
                        background: 'var(--color-loss)', 
                        color: '#fff', 
                        fontSize: '0.5rem', 
                        fontWeight: 'bold',
                        borderRadius: '50%', 
                        width: '12px', 
                        height: '12px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center'
                      }}
                    >
                      {unreadNotificationCount}
                    </span>
                  )}
                </button>

                {/* Glassmorphic Dropdown Panel */}
                {isNotifOpen && (
                  <div 
                    ref={exitMenu} className="glass-card motion-menu"
                    style={{ 
                      position: 'absolute', 
                      right: '0px', 
                      top: '38px', 
                      width: '280px', 
                      maxHeight: '300px', 
                      overflowY: 'auto',
                      zIndex: 2000, 
                      padding: '12px',
                      boxShadow: 'var(--shadow-glow)',
                      border: '1.5px solid var(--border-color-active)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      background: 'var(--bg-tooltip-opaque)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)' }}>Alerts & Notifications</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{notifications.length} Active</span>
                        {notifications.length > 0 && (
                          <button
                            onClick={handleDismissAllNotifications}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--primary)',
                              fontSize: '0.65rem',
                              fontWeight: 650,
                              cursor: 'pointer',
                              padding: '1px 3px',
                              borderRadius: '3px'
                            }}
                            title="Dismiss all active alerts"
                          >
                            Clear All
                          </button>
                        )}
                      </div>
                    </div>

                    {notifications.length > 0 ? (
                      notifications.map((n) => (
                        <div 
                          key={n.id}
                          style={{ 
                            padding: '8px', 
                            borderRadius: '6px', 
                            fontSize: '0.72rem', 
                            borderLeft: "3px solid " + (n.type === "danger" ? "var(--color-loss)" : n.type === "warning" ? "#fb923c" : "var(--primary)"),
                            background: 'rgba(255, 255, 255, 0.015)',
                            border: '1px solid var(--border-color)',
                            borderLeftWidth: '3px'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2px' }}>
                            <strong style={{ color: 'var(--text-main)', fontSize: '0.75rem' }}>{n.title}</strong>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '0.58rem', color: 'var(--text-dim)' }}>{n.timestamp}</span>
                              <button
                                onClick={(e) => handleDismissNotification(n.id, e)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: 'var(--text-muted)',
                                  cursor: 'pointer',
                                  padding: '1px 3px',
                                  lineHeight: 1,
                                  fontSize: '0.72rem',
                                  borderRadius: '3px'
                                }}
                                title="Dismiss alert"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                          <p style={{ color: 'var(--text-muted)', lineHeight: '1.3', margin: 0 }}>{n.message}</p>
                        </div>
                      ))
                    ) : (
                      <div style={{ padding: '16px 0', textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.72rem' }}>
                        ✓ No active alerts.
                      </div>
                    )}
                  </div>
                )}
              </div></>}

              {/* Logout button */}
              <button 
                onClick={() => {
                  if (window.confirm('Are you sure you want to log out?')) {
                    signOutUser();
                  }
                }}
                className="btn btn-secondary icon-action"
                style={{ 
                  width: '32px', 
                  height: '32px', 
                  padding: 0, 
                  borderRadius: '8px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  color: 'var(--color-loss)',
                  cursor: 'pointer',
                  background: 'var(--bg-card)',
                  border: '1.2px solid var(--border-color)'
                }}
                title="Log Out"
              >
                <LogOut size={15} />
              </button>
            </div>
          </header>
        )}
      {/* Main Tab Render Panels */}
      <main style={{ minHeight: '60vh', position: 'relative' }}>
        <Suspense fallback={
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100%', minHeight: '350px', color: 'var(--text-dim)', gap: '12px' }}>
            <div style={{ border: '3px solid rgba(255,255,255,0.05)', borderTop: '3px solid var(--primary)', borderRadius: '50%', width: '32px', height: '32px', animation: 'spin 0.8s linear infinite' }} />
            <span style={{ fontSize: '0.78rem', letterSpacing: '0.05em' }}>LOADING PANEL...</span>
          </div>
        }>
          <div key={globalView && activeTab !== 'help' && activeTab !== 'admin' ? gmActiveScope : activeTab} className="ios-page-enter">
            {!globalView && brokerAccounts.length === 0 && activeTab !== 'account' && (
              <div
                style={{
                  marginBottom: 16,
                  padding: '16px 20px',
                  borderRadius: 14,
                  background: 'rgba(14, 165, 233, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15, color: '#e2e8f0' }}>
                    Add your first account
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>
                    No broker accounts are configured yet. Add a broker account to track capital, brokerage, and P&amp;L accurately.
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setActiveTab('account')}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Add your first account
                </button>
              </div>
            )}
            {announcements
              .filter((a) => a.isActive && !dismissedAnnIds.includes(a.id))
              .slice(0, 1)
              .map((a) => (
                <div
                  key={a.id}
                  style={{
                    marginBottom: '12px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: `1px solid ${a.severity === 'warning' ? 'rgba(245, 158, 11, 0.4)' : a.severity === 'success' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(59, 130, 246, 0.4)'}`,
                    background: a.severity === 'warning' ? 'rgba(245, 158, 11, 0.1)' : a.severity === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(59, 130, 246, 0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.84rem' }}>
                    <Megaphone size={16} />
                    <span>
                      <strong>{a.title}:</strong> {a.message}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDismissedAnnIds((prev) => [...prev, a.id])}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '2px' }}
                    aria-label="Dismiss announcement"
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            {!isRenewalDismissed && (() => {
              const reminder = getRenewalReminderState(subscription);
              const showTrialCountdown = !subscription.personal && !subscription.isOwnerLifetime && !subscription.staff && reminder.accessState === 'TRIAL_ACTIVE';
              if (!reminder.showReminder && !showTrialCountdown) return null;
              const bannerText = reminder.showReminder ? reminder.message : reminder.countdownLabel;
              return (
                <div className="renewal-strip"
                  style={{
                    marginBottom: '12px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: '1px solid rgba(245, 158, 11, 0.42)',
                    background: 'rgba(245, 158, 11, 0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem' }}>
                    <Crown size={16} color="#f59e0b" />
                    <span>{bannerText}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ fontSize: '0.76rem', padding: '5px 12px' }}
                      onClick={() => setIsSubscriptionModalOpen(true)}
                    >
                      Upgrade to Pro
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsRenewalDismissed(true)}
                      style={{ background: 'transparent', border: 'none', color: 'var(--muted)', cursor: 'pointer', padding: '2px' }}
                      aria-label="Dismiss renewal reminder"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>
              );
            })()}
            {globalView && activeTab !== 'help' && activeTab !== 'admin' ? (
              <ErrorBoundary fallbackTitle="Global Markets Journal failed to render">
                <Suspense fallback={<div className="glass-card" style={{ padding: 20 }}>Loading Global Markets Journal...</div>}>
                  <GlobalMarketsWorkspace
                    scope={gmActiveScope}
                    userId={sessionUser.id}
                    activeAppTab={activeTab}
                    isPnlVisible={isPnlVisible}
                    openQuickLogNonce={gmQuickLogNonce}
                    onQuickLog={handleNewTrade}
                    onBack={() => setGmQuickLogNonce(0)}
                    onLogs={() => setActiveTab('logs')}
                  />
                </Suspense>
              </ErrorBoundary>
            ) : (
            <>
            {activeTab === 'dashboard' && (
              <ErrorBoundary fallbackTitle="The Dashboard failed to render">
                <Dashboard 
                  activeAccountId={activeAccountId} 
                  onNavigateToTab={setActiveTab} 
                  onSelectDateFilter={(date: string) => {
                    setSelectedDateFilter(date);
                    setActiveTab('logs');
                  }}
                  onSelectDayBookDate={(date: string) => {
                    setSelectedDateFilter(date);
                    setActiveTab('daybook');
                  }}
                  onEditTrade={handleEditTrade}
                  selectedSegment={selectedSegment}
                  onSegmentChange={setSelectedSegment}
                />
              </ErrorBoundary>
            )}
            {activeTab === 'daybook' && (
              <ErrorBoundary fallbackTitle="The Day Book failed to render">
                <DayBook
                  activeAccountId={activeAccountId}
                  onOpenDailyNotes={handleOpenDailyNotes}
                  initialDateFilter={selectedDateFilter}
                  onClearDateFilter={() => setSelectedDateFilter(null)}
                />
              </ErrorBoundary>
            )}

            {activeTab === 'calendar' && (
              <ErrorBoundary fallbackTitle="The Trading Calendar failed to render">
                <TradingCalendar 
                  activeAccountId={activeAccountId} 
                  onEditTrade={handleEditTrade}
                  onDuplicateTrade={handleDuplicateTrade}
                  onOpenDailyNotes={handleOpenDailyNotes}
                />
              </ErrorBoundary>
            )}
            {activeTab === 'logs' && (
              <ErrorBoundary fallbackTitle="The Trade History table failed to render">
                <TradeTable 
                  onEditTrade={handleEditTrade} 
                  onDuplicateTrade={handleDuplicateTrade}
                  activeAccountId={activeAccountId}
                  selectedSegment={selectedSegment}
                  onSegmentChange={setSelectedSegment}
                  initialDateFilter={selectedDateFilter}
                  onClearDateFilter={() => setSelectedDateFilter(null)}
                  onOpenImport={() => {
                    setProfileInitialTab('backup');
                    setProfileAutoOpenImport(true);
                    setIsProfileSettingsOpen(true);
                  }}
                />
              </ErrorBoundary>
            )}
            {activeTab === 'mistakes' && (
              <ErrorBoundary fallbackTitle="The Mistakes Journal failed to render">
                <MistakesJournal 
                  activeAccountId={activeAccountId} 
                  onEditTrade={handleEditTrade} 
                  onOpenNoteModal={handleOpenDailyNotes}
                />
              </ErrorBoundary>
            )}
            {activeTab === 'ledger' && (
              <ErrorBoundary fallbackTitle="The Ledger failed to render">
                <Ledger activeAccountId={activeAccountId} />
              </ErrorBoundary>
            )}
            {activeTab === 'taxation' && (
              <ErrorBoundary fallbackTitle="The Taxation module failed to render">
                <Taxation activeAccountId={activeAccountId} />
              </ErrorBoundary>
            )}
            {activeTab === 'contractNotes' && (
              <ErrorBoundary fallbackTitle="Contract Notes failed to render">
                <ContractNotesManager activeAccountId={activeAccountId} />
              </ErrorBoundary>
            )}
            {activeTab === 'strategies' && (
              <ErrorBoundary fallbackTitle="The Strategy Manager failed to render">
                <StrategyManager activeAccountId={activeAccountId} />
              </ErrorBoundary>
            )}
            {activeTab === 'account' && (
              <ErrorBoundary fallbackTitle="The Account Manager failed to render">
                <AccountManager activeAccountId={activeAccountId} />
              </ErrorBoundary>
            )}
            {activeTab === 'help' && (
              <ErrorBoundary fallbackTitle="Help & Guides failed to render">
                <Help onOpen={(target: import('./components/Help').GuideDestination) => {
                  if (target === 'settings') setIsProfileSettingsOpen(true);
                  else if (target === 'logger') handleNewTrade();
                  else if (target === 'shortcuts') setIsShortcutHelpOpen(true);
                  else setActiveTab(target);
                }} />
              </ErrorBoundary>
            )}
            {activeTab === 'admin' && adminNavigationId && adminNavigationId === sessionUser?.id && (
              <ErrorBoundary fallbackTitle="Admin Panel failed to render">
                <AdminPanel
                  personal={subscription.personal}
                  staff={subscription.staff}
                  onAnnouncementsChange={setAnnouncements}
                />
              </ErrorBoundary>
            )}
            </>
            )}
          </div>
        </Suspense>
      </main>

      <Suspense fallback={null}>
        {isSubscriptionModalOpen && (
          <SubscriptionModal
            isOpen={isSubscriptionModalOpen}
            onClose={() => setIsSubscriptionModalOpen(false)}
            subscription={subscription}
            userEmail={sessionUser?.email}
            onSubscriptionUpdated={(next: ExtendedSubscriptionSnapshot) => {
              setSubscription(next);
              useTradeStore.getState().setAccess(next);
              retryAuth(n => n + 1);
            }}
          />
        )}
        {/* Log Form Modal Overlay */}
        {isLoggerOpen && (
          <TradeLogger
            isOpen={isLoggerOpen}
            onClose={handleCloseLogger}
            editTradeId={editTradeId}
            duplicateTradeId={duplicateTradeId}
            activeAccountId={activeAccountId}
            onSwitchToGlobalMarket={
              ENABLE_GLOBAL_MARKETS
                ? (scope: 'perpetual_futures' | 'forex') => {
                    handleCloseLogger();
                    gmSetActiveScope(scope);
                    setGmQuickLogNonce((n) => n + 1);
                  }
                : undefined
            }
          />
        )}

        {/* Day-End Notes Modal Overlay */}
        {isDailyNotesOpen && (
          <DailyNotesModal
            isOpen={isDailyNotesOpen}
            onClose={() => setIsDailyNotesOpen(false)}
            initialDate={dailyNotesDate || undefined}
            activeAccountId={activeAccountId}
          />
        )}

        {/* Profile & Settings Modal Overlay */}
        {isProfileSettingsOpen && (
          <ProfileSettingsModal 
            isOpen={isProfileSettingsOpen}
            onClose={() => {
              setIsProfileSettingsOpen(false);
              setProfileAutoOpenImport(false);
            }}
            useTwoRowHeader={useTwoRowHeader}
            setUseTwoRowHeader={setUseTwoRowHeader}
            initialTab={globalView ? 'perpetuals' : profileInitialTab}
            autoOpenImport={profileAutoOpenImport}
          />
        )}

        {/* Capital Breakdown & Pocket Money Audit Modal Overlay */}
        {isCapitalModalOpen && (
          <CapitalBreakdownModal
          isOpen={isCapitalModalOpen}
          onClose={() => setIsCapitalModalOpen(false)}
          isPnlVisible={isPnlVisible}
          activeAccountName={
            isCombinedView 
              ? 'All Accounts Combined' 
              : (brokerAccounts.filter(a => effectiveSelectedIds.includes(a.id)).map(a => `${a.broker} (${a.accountName})`).join(', ') || 'Active Account')
          }
          isCombinedView={isCombinedView}
          startingCapital={filteredBaseCapital}
          totalNetPnL={totalNetPnL}
          totalDeposits={totalDeposits}
          totalWithdrawals={totalWithdrawals}
          netInflow={totalDeposits - totalWithdrawals}
          netInvestedCost={totalInvPurchasedCost - totalInvExitedCredit}
          currentCapital={currentCapital}
          totalInvCurrent={totalInvCurrent}
          combinedWealth={combinedWealth}
          brokerAccounts={brokerAccounts}
          effectiveAccountIds={effectiveSelectedIds}
          capitalAdjustments={filteredAdjustments}
          bankAccounts={bankAccounts}
          onNavigateToLedger={() => setActiveTab('ledger')}
        />
        )}

        {/* Command Palette (Ctrl + K) */}
        {isCommandPaletteOpen && (
          <CommandPalette
            isOpen={isCommandPaletteOpen}
            onClose={() => setIsCommandPaletteOpen(false)}
            trades={globalView ? [] : filteredTrades}
            isPnlVisible={isPnlVisible}
            onNavigateTab={(tab: Tab) => setActiveTab(tab)}
            onNewTrade={handleNewTrade}
            onTogglePrivacy={togglePnlVisibility}
            onOpenSettings={() => {
              setProfileInitialTab('profile');
              setIsProfileSettingsOpen(true);
            }}
            onEditTrade={handleEditTrade}
          />
        )}

        {/* Global Toast Notifications */}
        <ToastContainer />

      {/* V6: Keyboard Shortcuts Reference Modal (?) */}
      <Modal
        isOpen={isShortcutHelpOpen}
        onClose={() => setIsShortcutHelpOpen(false)}
        title="Keyboard Shortcuts"
        subtitle="Quick navigation & trade entry shortcuts (disabled while typing in inputs)"
        maxWidth="440px"
        closeOnBackdropClick={true}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: 'var(--text-sm)' }}>
          {[
            { key: 'N', desc: 'Log new trade' },
            { key: '/', desc: 'Focus search or open Command Palette' },
            { key: 'Ctrl + K', desc: 'Open global Command Palette' },
            { key: '?', desc: 'Show / hide this shortcuts modal' },
            { key: 'Esc', desc: 'Close active modal or dialog' },
          ].map((item) => (
            <div
              key={item.key}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 12px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--surface-subtle)',
                border: '1px solid var(--border)',
              }}
            >
              <span style={{ color: 'var(--text)' }}>{item.desc}</span>
              <kbd
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'var(--text-xs)',
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-xs)',
                  background: 'var(--surface-elevated)',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--text)',
                }}
              >
                {item.key}
              </kbd>
            </div>
          ))}
        </div>
      </Modal>
      </Suspense>

      {/* Modern Terminal Footer */}
      <footer 
        style={{ 
          marginTop: '48px', 
          borderTop: '1px solid var(--border-color)', 
          paddingTop: '20px', 
          textAlign: 'center', 
          fontSize: '0.75rem', 
          color: 'var(--text-dim)' 
        }}
      >
        <p>© 2026 TradeDiary Pro <span style={{ opacity: 0.75, marginLeft: '6px' }}>v2026.12</span> · All logs are stored locally client-side.</p>
      </footer>
    </div>
      </div>
  );
}
