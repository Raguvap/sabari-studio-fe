import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, ArrowDown, ArrowDownUp, ArrowRight, Banknote, CalendarDays, Check, CircleCheck,
  ChevronDown, ChevronLeft, ChevronRight, CircleDollarSign, Clock3, CreditCard,
  FileText, Image, LayoutDashboard, LogOut, Menu, Pencil, Plus, Search, ShieldCheck, Trash2, TrendingUp,
  RotateCcw, Users, WalletCards, X,
} from 'lucide-react';
import api, { getError } from './api.js';
import FrameDetailsPage from './FrameDetailsPage.jsx';
const PaymentReportsPage = lazy(() => import('./PaymentReportsPage.jsx'));

const PAYMENT_MODES = ['Cash', 'GPay', 'PhonePe', 'Paytm', 'Bank Transfer', 'Card', 'Other'];
const PAYMENT_PAGE_SIZE = 30;
const CUSTOMER_PAGE_SIZE = 30;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const displayDate = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const todayParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).split('-').map(Number);
const TODAY = `${todayParts[0]}-${String(todayParts[1]).padStart(2, '0')}-${String(todayParts[2]).padStart(2, '0')}`;
const currentMonth = todayParts[1];
const currentYear = todayParts[0];
const emptyFilters = { month: String(currentMonth), year: String(currentYear), customerName: '', paymentMode: '', from: '', to: '', search: '', sort: 'date_desc' };

function formatCurrency(value) {
  return currency.format(Number(value) || 0);
}

function formatDate(value) {
  return value ? displayDate.format(new Date(value)) : '—';
}

function formatFrameDetails(payment) {
  if (payment.frames?.length) {
    return payment.frames.map((frame) => `${frame.frameSize} (${frame.quantity})`).join(', ');
  }
  return payment.frameSize || '—';
}

function getFrameCount(payment) {
  if (payment.frames?.length) {
    return payment.frames.reduce((total, frame) => total + Number(frame.quantity || 0), 0);
  }
  return payment.frameId || payment.frameSize ? 1 : 0;
}

function queryString(params) {
  return new URLSearchParams(Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)).toString();
}

function App() {
  const [admin, setAdmin] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    let active = true;
    api.get('/auth/me').then(({ data }) => { if (active) setAdmin(data.admin); })
      .catch(() => { if (active) setAdmin(null); })
      .finally(() => { if (active) setAuthLoading(false); });
    return () => { active = false; };
  }, []);

  if (authLoading) return <div className="loading-screen"><span className="spinner" /> Loading Sabari Studio…</div>;
  if (!admin) return location.pathname === '/login' ? <LoginPage onLogin={setAdmin} /> : <Navigate to="/login" replace />;
  return (
    <Routes>
      <Route element={<DashboardLayout admin={admin} onLogout={() => setAdmin(null)} />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<PaymentsWorkspace defaultTab="overview" />} />
        <Route path="/payments" element={<PaymentsWorkspace defaultTab="payments" />} />
        <Route path="/analytics" element={<PaymentsWorkspace defaultTab="analytics" />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/frames" element={<FrameDetailsPage />} />
        <Route path="/reports" element={<Suspense fallback={<div className="card report-loading-page"><span className="spinner" /> Loading reports…</div>}><PaymentReportsPage /></Suspense>} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}

function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      onLogin(data.admin);
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(getError(requestError));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-page">
      <div className="login-decoration decoration-one" /><div className="login-decoration decoration-two" />
      <Link to="/login" className="login-brand"><img className="brand-logo" src="/sabari-studio-logo.png" alt="" aria-hidden="true" /><span><b>SABARI STUDIOS</b><small>PAYMENT MANAGEMENT</small></span></Link>
      <section className="login-card">
        <span className="eyebrow">WELCOME BACK</span>
        <h1>Your finances, <em>in focus.</em></h1>
        <p>Sign in to securely manage your studio payment records.</p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <form onSubmit={submit}>
          <label>Email address<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@studio.com" /></label>
          <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /></label>
          <button className="button button-primary button-wide" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} /></button>
        </form>
        <div className="login-secure"><ShieldCheck size={15} /> Protected administrator access</div>
      </section>
      <p className="login-footnote">Sabari Studio · Private payment records</p>
    </main>
  );
}

function DashboardLayout({ admin, onLogout }) {
  const [mobileMenu, setMobileMenu] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const pageTitles = { '/dashboard': ['Dashboard', 'Your studio’s payment overview'], '/payments': ['Payments', 'Review and manage payment history'], '/analytics': ['Analytics', 'Understand your collections over time'], '/customers': ['Customers', 'A summary of customer payments'], '/frames': ['Frame Details', 'Manage frame sizes and configured prices'], '/reports': ['Payment Reports', 'Generate filtered reports and download PDFs'] };
  const [title, subtitle] = pageTitles[location.pathname] || pageTitles['/dashboard'];
  async function logout() {
    try {
      await api.post('/auth/logout');
      onLogout();
      navigate('/login', { replace: true });
    } catch (error) {
      window.alert(getError(error));
    }
  }
  return (
    <div className="app-shell">
      {mobileMenu && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileMenu(false)} />}
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <Link className="brand" to="/dashboard"><img className="brand-logo" src="/sabari-studio-logo.png" alt="" aria-hidden="true" /><span><b>SABARI STUDIOS</b><small>PAYMENT MANAGEMENT</small></span></Link>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav">
          <NavLink to="/dashboard" onClick={() => setMobileMenu(false)}><LayoutDashboard size={18} /><span>Dashboard</span></NavLink>
          <NavLink to="/payments" onClick={() => setMobileMenu(false)}><WalletCards size={18} /><span>Payments</span></NavLink>
          <NavLink to="/analytics" onClick={() => setMobileMenu(false)}><TrendingUp size={18} /><span>Analytics</span></NavLink>
          <NavLink to="/customers" onClick={() => setMobileMenu(false)}><Users size={18} /><span>Customers</span></NavLink>
          <NavLink to="/frames" onClick={() => setMobileMenu(false)}><Image size={18} /><span>Frame Details</span></NavLink>
          <NavLink to="/reports" onClick={() => setMobileMenu(false)}><FileText size={18} /><span>Payment Reports</span></NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help"><ShieldCheck size={17} /><span><b>Private workspace</b><small>Your payment records are secure</small></span></div>
          <button className="logout-button" onClick={logout}><LogOut size={17} /> Sign out</button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu-button" onClick={() => setMobileMenu(true)} aria-label="Open navigation"><Menu size={21} /></button>
          <div className="topbar-title"><h1>{title}</h1><p>{subtitle}</p></div>
          <div className="topbar-right"><div className="today-chip"><CalendarDays size={15} /><span>{displayDate.format(new Date())}</span></div><div className="profile-chip"><span className="avatar">{(admin.name || 'A').slice(0, 1).toUpperCase()}</span><span><b>{admin.name}</b><small>Administrator</small></span><ChevronDown size={15} /></div></div>
        </header>
        <div className="page-content"><Outlet /></div>
      </main>
    </div>
  );
}

function useNotice() {
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 3600);
    return () => clearTimeout(timer);
  }, [notice]);
  return [notice, setNotice];
}

function Notice({ notice, onClose }) {
  if (!notice) return null;
  return <div className={`toast ${notice.type === 'error' ? 'toast-error' : ''}`} role="status">{notice.type === 'error' ? <X size={17} /> : <Check size={17} />}<span>{notice.message}</span><button aria-label="Dismiss notification" onClick={onClose}><X size={15} /></button></div>;
}

function PaymentsWorkspace({ defaultTab }) {
  const [filters, setFilters] = useState(emptyFilters);
  const [paymentRows, setPaymentRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [modes, setModes] = useState([]);
  const [monthly, setMonthly] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, limit: PAYMENT_PAGE_SIZE });
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('date_desc');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalPayment, setModalPayment] = useState(undefined);
  const [collectionPayment, setCollectionPayment] = useState(null);
  const [deliveryPayment, setDeliveryPayment] = useState(null);
  const [undoDeliveryPayment, setUndoDeliveryPayment] = useState(null);
  const [notice, setNotice] = useNotice();
  const [searchText, setSearchText] = useState('');
  const [analyticsYear, setAnalyticsYear] = useState(String(currentYear));
  const [refreshVersion, setRefreshVersion] = useState(0);
  const isAnalytics = defaultTab === 'analytics';
  const showSummary = defaultTab === 'overview';
  const effectiveFilters = useMemo(() => ({ ...filters, month: filters.month === 'all' ? '' : filters.month }), [filters]);
  const queryFilters = useMemo(() => ({
    ...effectiveFilters,
    search: searchText,
    paymentStatus: paymentStatusFilter,
    sort,
    page,
    limit: PAYMENT_PAGE_SIZE,
  }), [effectiveFilters, searchText, paymentStatusFilter, sort, page]);
  const filtersKey = useMemo(() => queryString(queryFilters), [queryFilters]);

  useEffect(() => {
    let active = true;
    api.get('/customers').then(({ data }) => { if (active) setCustomers(data.customers || []); }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const filtersParams = { ...effectiveFilters, search: searchText };
    const params = queryString(filtersParams);
    const paymentsParams = queryString({ ...queryFilters });
    const tasks = [
      api.get(`/payments?${paymentsParams}`).then(({ data }) => { if (active) { setPaymentRows(data.payments); setPagination(data.pagination); } }),
      api.get(`/dashboard/summary?${params}`).then(({ data }) => { if (active) setSummary(data.summary); }),
      api.get(`/dashboard/payment-modes?${params}`).then(({ data }) => { if (active) setModes(data.modes); }),
    ];
    if (showSummary || isAnalytics) {
      tasks.push(api.get(`/dashboard/monthly-revenue?year=${analyticsYear}`).then(({ data }) => { if (active) setMonthly(data.months); }));
    }
    Promise.all(tasks).catch((requestError) => { if (active) setError(getError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filtersKey, analyticsYear, showSummary, isAnalytics, refreshVersion]);

  useEffect(() => { setPage(1); }, [filters, searchText, sort, paymentStatusFilter]);
  function updateFilter(key, value) { setFilters((current) => ({ ...current, [key]: value })); }
  function resetFilters() {
    setFilters({ ...emptyFilters });
    setSearchText('');
    setPaymentStatusFilter('');
    setSort('date_desc');
  }
  function refreshWorkspace() {
    setRefreshVersion((value) => value + 1);
  }

  const initialLoading = loading && !summary;
  return (
    <>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      {(showSummary || isAnalytics) && <FilterBar filters={filters} customers={customers} onChange={updateFilter} onReset={resetFilters} />}
      {showSummary && <SummaryCards summary={summary} loading={loading} />}
      {(showSummary || isAnalytics) && <AnalyticsGrid modes={modes} monthly={monthly} year={analyticsYear} onYearChange={setAnalyticsYear} loading={initialLoading} />}
      {isAnalytics && <section className="card analytics-note"><Activity size={17} /><span>Charts are built from real payment records. Monthly totals use the payment received date in India Standard Time.</span></section>}
      {defaultTab === 'payments' && <div className="payments-page-heading"><div><span className="eyebrow">RECORDS</span><h2>Payment history</h2><p>Search, filter, edit, or add a received payment.</p></div><button className="button button-primary" onClick={() => setModalPayment(null)}><Plus size={17} /> Add payment</button></div>}
      {showSummary && <div className="section-title-row"><div><span className="eyebrow">RECENT ACTIVITY</span><h2>Payment history</h2></div><Link to="/payments" className="text-link">View all <ArrowRight size={15} /></Link></div>}
      {error && <div className="alert alert-error"><span>{error}</span><button onClick={refreshWorkspace}>Retry</button></div>}
      <PaymentTable
        payments={paymentRows} pagination={pagination} loading={loading} search={searchText} onSearch={setSearchText}
        sort={sort} onSort={setSort} page={page} onPage={setPage} showFilters={defaultTab !== 'overview'}
        showStatusFilter={defaultTab === 'payments'} paymentStatus={paymentStatusFilter}
        onPaymentStatusChange={(value) => { setPaymentStatusFilter(value); setPage(1); }}
        onEdit={(payment) => setModalPayment(payment)} onDelete={async (payment) => {
          if (!window.confirm(`Delete the payment of ${formatCurrency(payment.amount)} from ${payment.customerName}? This cannot be undone.`)) return;
          try { await api.delete(`/payments/${payment._id}`); setNotice({ message: 'Payment deleted.' }); refreshWorkspace(); }
          catch (requestError) { setNotice({ type: 'error', message: getError(requestError) }); }
        }}         onCollect={setCollectionPayment} onDeliver={setDeliveryPayment} onUndoDelivery={setUndoDeliveryPayment}
        filters={filters} customers={customers} onFilterChange={updateFilter} onResetFilters={resetFilters}
        addPayment={() => setModalPayment(null)}
      />
      {modalPayment !== undefined && <PaymentModal payment={modalPayment} onClose={() => setModalPayment(undefined)} onSaved={(message) => { setModalPayment(undefined); setNotice({ message }); refreshWorkspace(); }} onError={(message) => setNotice({ type: 'error', message })} />}
      {collectionPayment && <BalanceCollectionModal payment={collectionPayment} onClose={() => setCollectionPayment(null)} onSaved={() => { setCollectionPayment(null); setNotice({ message: 'Balance payment collected successfully.' }); refreshWorkspace(); }} onError={(message) => setNotice({ type: 'error', message })} />}
      {deliveryPayment && <DeliveryConfirmationModal payment={deliveryPayment} onClose={() => setDeliveryPayment(null)} onSaved={() => { setDeliveryPayment(null); setNotice({ message: 'Frame delivery confirmed.' }); refreshWorkspace(); }} onError={(message) => setNotice({ type: 'error', message })} />}
      {undoDeliveryPayment && <UndoDeliveryConfirmationModal payment={undoDeliveryPayment} onClose={() => setUndoDeliveryPayment(null)} onSaved={() => { setUndoDeliveryPayment(null); setNotice({ message: 'Delivery undone. Order status is now In Progress.' }); refreshWorkspace(); }} onError={(message) => setNotice({ type: 'error', message })} />}
    </>
  );
}

function FilterBar({ filters, customers, onChange, onReset }) {
  return (
    <section className="filter-bar card">
      <div className="filter-title"><div><span className="eyebrow">FILTER COLLECTIONS</span><h2>Payment filters</h2></div><button className="reset-button" onClick={onReset}>Reset filters</button></div>
      <div className="filter-grid">
        <label>Month<select value={filters.month} onChange={(event) => onChange('month', event.target.value)}><option value="all">All months</option>{MONTHS.map((month, index) => <option value={index + 1} key={month}>{month}</option>)}</select></label>
        <label>Year<select value={filters.year} onChange={(event) => onChange('year', event.target.value)}>{Array.from({ length: 10 }, (_, index) => currentYear - index).map((year) => <option key={year} value={year}>{year}</option>)}</select></label>
        <label>Customer<select value={filters.customerName} onChange={(event) => onChange('customerName', event.target.value)}><option value="">All customers</option>{customers.map((customer) => <option key={customer._id} value={customer.name}>{customer.name}</option>)}</select></label>
        <label>Payment mode<select value={filters.paymentMode} onChange={(event) => onChange('paymentMode', event.target.value)}><option value="">All modes</option>{PAYMENT_MODES.map((mode) => <option key={mode}>{mode}</option>)}</select></label>
        <label>From date<input type="date" value={filters.from} max={filters.to || undefined} onChange={(event) => onChange('from', event.target.value)} /></label>
        <label>To date<input type="date" value={filters.to} min={filters.from || undefined} onChange={(event) => onChange('to', event.target.value)} /></label>
      </div>
      <p className="filter-hint"><CalendarDays size={14} /> Month and date filters use the date the payment was received (IST).</p>
    </section>
  );
}

function SummaryCards({ summary, loading }) {
  const cards = [
    { title: 'Total frame amount', amount: summary?.totalFrameAmount, caption: 'Based on active filters', icon: CircleDollarSign, tone: 'blue' },
    { title: 'Total received amount', amount: summary?.totalReceivedAmount, caption: 'Based on active filters', icon: CreditCard, tone: 'teal' },
    { title: 'Total balance amount', amount: summary?.totalBalanceAmount, caption: 'Outstanding in matching records', icon: WalletCards, tone: 'red' },
    { title: 'Paid Frames', amount: summary?.paidTransactionCount, caption: 'Matching your filters', icon: CircleCheck, tone: 'paid', number: true },
    { title: 'Pending Frames', amount: summary?.pendingTransactionCount, caption: 'Matching your filters', icon: Clock3, tone: 'pending', number: true },
    { title: 'Delivered Orders', amount: summary?.deliveredTransactionCount, caption: 'Delivered transactions in filters', icon: CircleCheck, tone: 'green', number: true },
    { title: 'On Progress Orders', amount: summary?.onProgressTransactionCount, caption: 'Undelivered transactions in filters', icon: Clock3, tone: 'violet', number: true },
    { title: "Today's collection", amount: summary?.todayRevenue, caption: 'Received today · IST', icon: Banknote, tone: 'amber' },
    { title: 'Transactions', amount: summary?.transactionCount, caption: 'Matching your filters', icon: WalletCards, tone: 'violet', number: true },
    { title: 'Customers', amount: summary?.customerCount, caption: 'Unique in filtered records', icon: Users, tone: 'rose', number: true },
  ];
  return <section className="summary-grid">{cards.map(({ title, amount, caption, icon: Icon, tone, number }) => <article className={`summary-card card summary-${tone}`} key={title}><div className={`summary-icon ${tone}`}><Icon size={19} /></div><div className="summary-card-top"><span>{title}</span><span className="summary-arrow"><ArrowDown size={14} /></span></div><strong className={number ? 'summary-value-count' : 'summary-value-amount'}>{loading ? <span className="value-skeleton" /> : number ? Number(amount || 0).toLocaleString('en-IN') : formatCurrency(amount)}</strong><small>{caption}</small></article>)}</section>;
}

function AnalyticsGrid({ modes, monthly, year, onYearChange, loading }) {
  const modeMap = new Map((modes || []).map((mode) => [mode._id, mode]));
  const modeColors = ['#d0103a', '#13a981', '#f59e0b', '#8b5cf6', '#e65371', '#06a6c8', '#94a3b8'];
  const modeValues = PAYMENT_MODES.map((name, index) => ({ name, amount: modeMap.get(name)?.total || 0, count: modeMap.get(name)?.count || 0, color: modeColors[index] }));
  const total = modeValues.reduce((sum, mode) => sum + mode.amount, 0);
  let cumulative = 0;
  const gradient = modeValues.map((mode) => {
    const start = total ? (cumulative / total) * 100 : 0;
    cumulative += mode.amount;
    const end = total ? (cumulative / total) * 100 : 0;
    return `${mode.color} ${start}% ${end}%`;
  }).join(', ');
  const chartData = monthly || Array(12).fill(0).map((_, index) => ({ month: index + 1, revenue: 0, transactions: 0 }));
  return (
    <section className="analytics-grid">
      <article className="card analytics-card">
        <div className="card-heading"><div><span className="eyebrow">COLLECTION MIX</span><h2>Payment modes</h2><p>Collection total {formatCurrency(total)}</p></div><CreditCard size={19} /></div>
        {loading ? <div className="chart-loading"><span className="spinner" /></div> : <div className="donut-layout"><div className="donut-chart" style={{ background: total ? `conic-gradient(${gradient})` : '#e8eef6' }}><div><strong>{formatCurrency(total)}</strong><small>Total received</small></div></div><div className="legend-list">{modeValues.map((mode) => <div className="legend-item" key={mode.name}><span style={{ background: mode.color }} /><span>{mode.name}</span><b>{formatCurrency(mode.amount)}</b></div>)}</div></div>}
      </article>
      <article className="card analytics-card monthly-card">
        <div className="card-heading"><div><span className="eyebrow">MONTHLY TREND</span><h2>Revenue by month</h2><p>Payments received during {year}</p></div><select aria-label="Chart year" value={year} onChange={(event) => onYearChange(event.target.value)}>{Array.from({ length: 8 }, (_, index) => currentYear - index).map((value) => <option key={value}>{value}</option>)}</select></div>
        {loading || chartData.length !== 12 ? <div className="chart-loading"><span className="spinner" /></div> : <MonthlyChart data={chartData} />}
      </article>
    </section>
  );
}

function MonthlyChart({ data }) {
  const values = data.map((item) => item.revenue);
  const max = Math.max(...values, 1);
  const points = values.map((value, index) => ({ x: 28 + index * 45, y: 174 - (value / max) * 132 }));
  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  return <div className="monthly-chart"><div className="chart-y-labels"><span>{formatCurrency(max)}</span><span>{formatCurrency(max / 2)}</span><span>₹0</span></div><svg viewBox="0 0 550 205" role="img" aria-label="Monthly revenue chart"><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#d0103a" stopOpacity=".22" /><stop offset="100%" stopColor="#d0103a" stopOpacity="0" /></linearGradient></defs><path d={`M ${points[0].x} 180 L ${line.replaceAll(' ', ' L ')} L ${points.at(-1).x} 180 Z`} fill="url(#chartFill)" /><path d={`M ${line.replaceAll(' ', ' L ')}`} fill="none" stroke="#d0103a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />{points.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r="3.5" fill="#ffffff" stroke="#d0103a" strokeWidth="2" />)}</svg><div className="chart-month-labels">{MONTHS.map((month) => <span key={month}>{month.slice(0, 1)}</span>)}</div></div>;
}

function PaymentTable({ payments, pagination, loading, search, onSearch, sort, onSort, page, onPage, showFilters, showStatusFilter, paymentStatus, onPaymentStatusChange, onEdit, onDelete, onCollect, onDeliver, onUndoDelivery, filters, customers, onFilterChange, onResetFilters, addPayment }) {
  const start = pagination.total ? (page - 1) * pagination.limit + 1 : 0;
  const end = Math.min(page * pagination.limit, pagination.total);
  return (
    <section className="card payment-table-card">
      {showFilters && <div className="table-filters"><FilterBar filters={filters} customers={customers} onChange={onFilterChange} onReset={onResetFilters} /></div>}
      <div className="table-toolbar">
        <div><h2>{showFilters ? 'Matching payments' : 'Recent payments'}</h2><p>{pagination.total} {pagination.total === 1 ? 'transaction' : 'transactions'} found</p></div>
        <div className="table-actions">
          <label className="search-box"><Search size={16} /><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search name, village, or contact…" aria-label="Search payments" /></label>
          {showStatusFilter && <label className="sort-box"><span>Status</span><select value={paymentStatus} onChange={(event) => onPaymentStatusChange(event.target.value)} aria-label="Filter payments by status"><option value="">All statuses</option><option value="Paid">Paid</option><option value="Pending">Pending</option></select></label>}
          <label className="sort-box"><ArrowDownUp size={15} /><select value={sort} onChange={(event) => onSort(event.target.value)} aria-label="Sort payments"><option value="date_desc">Newest first</option><option value="date_asc">Oldest first</option><option value="amount_desc">Amount: high to low</option><option value="amount_asc">Amount: low to high</option></select></label>
          {!showFilters && <button className="button button-primary add-small" onClick={addPayment}><Plus size={16} /> Add payment</button>}
        </div>
      </div>
      <div className="table-scroll payments-table-scroll">
        <table className="payments-table payments-table-records">
          <colgroup>
            <col /><col /><col /><col /><col /><col />
            <col /><col /><col /><col /><col /><col />
          </colgroup>
          <thead>
            <tr>
              <th>S.No</th>
              <th>Payment date</th>
              <th>Customer</th>
              <th>Village name</th>
              <th>Frame details</th>
              <th>Frame amount</th>
              <th>Amount received</th>
              <th>Balance</th>
              <th>Status</th>
              <th>Payment mode</th>
              <th>Delivery status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr className="table-state-row">
                <td className="table-state-cell" colSpan="12">
                  <div className="table-loading"><span className="spinner" /> Loading payment records…</div>
                </td>
              </tr>
            ) : payments.length === 0 ? (
              <tr className="table-state-row">
                <td className="table-state-cell" colSpan="12">
                  <div className="empty-table">
                    <span className="empty-icon"><WalletCards size={22} /></span>
                    <b>No payment records found</b>
                    <span>Try adjusting your filters or add a payment to get started.</span>
                    <button className="button button-primary" onClick={addPayment}><Plus size={16} /> Add payment</button>
                  </div>
                </td>
              </tr>
            ) : payments.map((payment, index) => (
              <tr key={payment._id}>
                <td className="serial-cell" data-label="S.No">{start + index}</td>
                <td data-label="Payment date"><span className="date-cell"><CalendarDays size={14} />{formatDate(payment.paymentDate)}</span></td>
                <td data-label="Customer" title={payment.customerName}>
                  <span className="customer-cell">
                    <span className="customer-avatar">{payment.customerName.slice(0, 1).toUpperCase()}</span>
                    <b>{payment.customerName}</b>
                  </span>
                </td>
                <td data-label="Village name" title={payment.villageName || ''}>{payment.villageName || '—'}</td>
                <td data-label="Frame details" title={formatFrameDetails(payment)}>{formatFrameDetails(payment)}</td>
                <td className="amount-cell" data-label="Frame amount">{payment.frameAmount == null ? '—' : formatCurrency(payment.frameAmount)}</td>
                <td className="amount-cell" data-label="Amount received">{formatCurrency(payment.amountReceived ?? payment.amount)}</td>
                <td className="amount-cell" data-label="Balance">{payment.balanceAmount == null ? '—' : formatCurrency(payment.balanceAmount)}</td>
                <td data-label="Status">{payment.paymentStatus ? <span className={`payment-status payment-${payment.paymentStatus.toLowerCase()}`}>{payment.paymentStatus}</span> : '—'}</td>
                <td data-label="Payment mode"><span className={`mode-badge mode-${payment.paymentMode.toLowerCase().replace(/[^a-z]/g, '')}`}>{payment.paymentMode}</span></td>
                <td data-label="Delivery status">
                  <span className={`delivery-status delivery-${(payment.deliveryStatus || 'On Progress') === 'Delivered' ? 'delivered' : 'progress'}`}>{payment.deliveryStatus || 'On Progress'}</span>
                  {payment.deliveryStatus === 'Delivered' && payment.deliveryDate && <small className="delivery-date">{formatDate(payment.deliveryDate)}</small>}
                </td>
                <td data-label="Actions">
                  <div className="row-actions">
                    {payment.paymentStatus === 'Pending' && Number(payment.frameAmount) > 0 && Number(payment.balanceAmount) > 0 && <button type="button" className="collect-payment-button" title="Collect balance payment" aria-label={`Collect balance payment for ${payment.customerName}`} onClick={() => onCollect(payment)}>Paid</button>}
                    {(payment.deliveryStatus || 'On Progress') === 'On Progress'
                      ? <button type="button" className="delivery-confirm-button" title="Mark as Delivered" aria-label={`Mark order as delivered for ${payment.customerName}`} onClick={() => onDeliver(payment)}><Check size={13} /> Mark as Delivered</button>
                      : <button type="button" className="undo-delivery-button" title="Undo Delivery" aria-label={`Undo delivery for ${payment.customerName}`} onClick={() => onUndoDelivery(payment)}><RotateCcw size={13} /> Undo Delivery</button>}
                    <button type="button" title="Edit payment" aria-label={`Edit payment by ${payment.customerName}`} onClick={() => onEdit(payment)}><Pencil size={15} /></button>
                    <button type="button" className="delete-action" title="Delete payment" aria-label={`Delete payment by ${payment.customerName}`} onClick={() => onDelete(payment)}><Trash2 size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-footer"><span>Showing <b>{start}–{end}</b> of <b>{pagination.total}</b></span><div className="pagination"><button aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => onPage(page - 1)}><ChevronLeft size={17} /></button><span>Page <b>{page}</b> of <b>{Math.max(1, pagination.pages)}</b></span><button aria-label="Next page" disabled={page >= pagination.pages || loading} onClick={() => onPage(page + 1)}><ChevronRight size={17} /></button></div></div>
    </section>
  );
}

function PaymentModal({ payment, onClose, onSaved, onError }) {
  const isEdit = Boolean(payment);
  const frameFlow = !isEdit || Boolean(payment.frames?.length || payment.frameId);
  const [idempotencyKey] = useState(() => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const [form, setForm] = useState({
    paymentDate: payment ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(payment.paymentDate)) : TODAY,
    customerName: payment?.customerName || '',
    villageName: payment?.villageName || '',
    contactNumber: payment?.contactNumber || '',
    amount: payment?.amount ?? '',
    amountReceived: payment?.amountReceived ?? payment?.amount ?? '',
    paymentMode: payment?.paymentMode || 'Cash',
    notes: payment?.notes || '',
  });
  const [selectedFrames, setSelectedFrames] = useState(() => {
    if (payment?.frames?.length) {
      return payment.frames.map((frame) => ({
        frameId: frame.frameId?._id?.toString() || frame.frameId?.toString() || '',
        frameSize: frame.frameSize,
        frameAmount: Number(frame.frameAmount),
        quantity: Number(frame.quantity) || 1,
      }));
    }
    return payment?.frameId ? [{
      frameId: payment.frameId.toString(),
      frameSize: payment.frameSize,
      frameAmount: Number(payment.frameAmount),
      quantity: 1,
    }] : [];
  });
  const [frameSelection, setFrameSelection] = useState('');
  const [frames, setFrames] = useState([]);
  const [framesLoading, setFramesLoading] = useState(frameFlow);
  const [framesError, setFramesError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!frameFlow) return undefined;
    let active = true;
    setFramesLoading(true);
    setFramesError('');
    api.get('/frames').then(({ data }) => {
      if (active) setFrames(data.frames || []);
    }).catch((requestError) => {
      if (!active) return;
      const message = getError(requestError);
      setFramesError(message);
      onError(message);
    }).finally(() => {
      if (active) setFramesLoading(false);
    });
    return () => { active = false; };
  }, [frameFlow]);

  const activeFrames = frames.filter((frame) => frame.status === 'Active');
  const selectedFrameIds = new Set(selectedFrames.map((frame) => frame.frameId));
  const availableFrames = activeFrames.filter((frame) => !selectedFrameIds.has(frame._id));
  const frameRows = selectedFrames.map((frame) => {
    const configuredFrame = frames.find((entry) => entry._id === frame.frameId);
    const frameSize = configuredFrame?.frameSize ?? frame.frameSize;
    const frameAmount = Number(frame.frameAmount);
    const quantity = Number(frame.quantity);
    const frameAmountValid = Number.isFinite(frameAmount)
      && frameAmount > 0
      && frameAmount <= 999999999
      && Math.abs(frameAmount - Math.round(frameAmount * 100) / 100) <= 0.000001;
    const quantityValid = Number.isSafeInteger(quantity) && quantity > 0;
    const rawSubtotal = frameAmountValid && quantityValid ? frameAmount * quantity : Number.NaN;
    const subtotalValid = Number.isFinite(rawSubtotal) && Number.isSafeInteger(Math.round(rawSubtotal * 100));
    const subtotal = subtotalValid
      ? Math.round((rawSubtotal + Number.EPSILON) * 100) / 100
      : 0;
    return { ...frame, frameSize, frameAmount, frameAmountValid, quantityValid, subtotalValid, subtotal };
  });
  const rawTotalFrameAmount = frameRows.reduce((total, frame) => total + frame.subtotal, 0);
  const totalFrameAmount = Number.isFinite(rawTotalFrameAmount)
    ? Math.round((rawTotalFrameAmount + Number.EPSILON) * 100) / 100
    : 0;
  const totalFrameAmountValid = Number.isSafeInteger(Math.round(totalFrameAmount * 100))
    && totalFrameAmount > 0 && totalFrameAmount <= 999999999;
  const hasFrameAmount = frameRows.length > 0
    && frameRows.every((frame) => frame.frameAmountValid && frame.quantityValid && frame.subtotalValid)
    && totalFrameAmountValid;
  const receivedAmount = form.amountReceived === '' ? 0 : Number(form.amountReceived);
  const balanceAmount = hasFrameAmount && Number.isFinite(receivedAmount)
    ? Math.max(0, Math.round((totalFrameAmount - receivedAmount + Number.EPSILON) * 100) / 100)
    : '';
  const paymentStatus = hasFrameAmount ? (balanceAmount === 0 ? 'Paid' : 'Pending') : '';
  const calculationError = frameRows.some((frame) => !frame.frameAmountValid)
    ? 'Each frame amount must be positive and have at most two decimal places.'
    : frameRows.some((frame) => !frame.quantityValid)
      ? 'Each frame count must be a positive whole number.'
      : frameRows.some((frame) => !frame.subtotalValid)
        ? 'A frame subtotal is too large.'
        : frameRows.length > 0 && totalFrameAmount > 999999999
          ? 'Total frame amount exceeds the supported maximum.'
          : form.amountReceived !== '' && (!Number.isFinite(receivedAmount) || receivedAmount < 0)
            ? 'Amount received must be a valid non-negative amount.'
            : form.amountReceived !== '' && hasFrameAmount && receivedAmount > totalFrameAmount
              ? 'Amount received cannot exceed the total frame amount.'
              : '';

  function update(key, value) { setForm((current) => ({ ...current, [key]: value })); }

  function selectFrame(frameId) {
    const selected = availableFrames.find((frame) => frame._id === frameId);
    if (selected) {
      setSelectedFrames((current) => current.some((frame) => frame.frameId === selected._id)
        ? current
        : [...current, {
          frameId: selected._id,
          frameSize: selected.frameSize,
          frameAmount: Number(selected.frameAmount),
          quantity: 1,
        }]);
    }
    setFrameSelection('');
  }

  function updateFrameQuantity(frameId, quantity) {
    setSelectedFrames((current) => current.map((frame) => frame.frameId === frameId
      ? { ...frame, quantity }
      : frame));
  }

  function updateFrameAmount(frameId, frameAmount) {
    setSelectedFrames((current) => current.map((frame) => frame.frameId === frameId
      ? { ...frame, frameAmount }
      : frame));
  }

  function removeFrame(frameId) {
    setSelectedFrames((current) => current.filter((frame) => frame.frameId !== frameId));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (frameFlow && selectedFrames.length === 0) {
      setError('Select at least one frame size before saving this payment.');
      return;
    }
    if (frameFlow && !hasFrameAmount) {
      setError(calculationError || 'Enter a valid positive whole number for each frame count.');
      return;
    }
    if (frameFlow && (form.amountReceived === '' || !Number.isFinite(Number(form.amountReceived)))) {
      setError('Enter a valid amount received.');
      return;
    }
    if (form.contactNumber && !/^[6-9]\d{9}$/.test(form.contactNumber)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (calculationError) {
      setError(calculationError);
      return;
    }
    setBusy(true);
    try {
      const payload = {
        ...form,
        customerName: form.customerName.trim(),
        villageName: form.villageName.trim(),
        contactNumber: form.contactNumber.trim(),
        notes: form.notes.trim(),
      };
      if (frameFlow) {
        payload.frames = selectedFrames.map((frame) => ({
          frameId: frame.frameId,
          frameAmount: Number(frame.frameAmount),
          quantity: Number(frame.quantity),
        }));
        payload.amountReceived = Number(form.amountReceived);
        delete payload.amount;
        delete payload.frameId;
      } else {
        payload.amount = Number(form.amount);
        delete payload.frames;
        delete payload.frameId;
        delete payload.amountReceived;
      }
      if (isEdit) await api.put(`/payments/${payment._id}`, payload);
      else await api.post('/payments', payload, { headers: { 'Idempotency-Key': idempotencyKey } });
      onSaved(isEdit ? 'Payment updated successfully.' : 'Payment added successfully.');
    } catch (requestError) {
      const message = getError(requestError);
      setError(message);
      onError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop payment-form-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="payment-modal payment-entry-modal" role="dialog" aria-modal="true" aria-labelledby="payment-modal-title">
        <div className="modal-heading"><div><span className="eyebrow">{isEdit ? 'UPDATE RECORD' : 'NEW RECORD'}</span><h2 id="payment-modal-title">{isEdit ? 'Edit payment' : 'Add payment'}</h2><p>Enter the details for a payment received by your studio.</p></div><button className="modal-close" onClick={onClose} disabled={busy} aria-label="Close"><X size={20} /></button></div>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {framesError && frameFlow && <div className="alert alert-error" role="alert">{framesError}</div>}
        <form className="payment-form" onSubmit={submit}>
          <div className="form-row">
            <label><span className="form-label-title">Payment received date<span className="required-mark">*</span></span><input type="date" required max={TODAY} value={form.paymentDate} onChange={(event) => update('paymentDate', event.target.value)} /></label>
            <label><span className="form-label-title">Customer name<span className="required-mark">*</span></span><input type="text" required minLength="2" maxLength="120" value={form.customerName} onChange={(event) => update('customerName', event.target.value)} placeholder="Enter customer name" /></label>
          </div>
          <div className="form-row">
            <label><span className="form-label-title">Village name</span><input type="text" maxLength="120" value={form.villageName} onChange={(event) => update('villageName', event.target.value)} placeholder="Enter village name" /></label>
            <label><span className="form-label-title">Contact number</span><input type="tel" inputMode="numeric" autoComplete="tel" maxLength="10" pattern="[6-9][0-9]{9}" value={form.contactNumber} onChange={(event) => update('contactNumber', event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit mobile number" aria-invalid={Boolean(form.contactNumber && !/^[6-9]\d{9}$/.test(form.contactNumber))} /></label>
          </div>
          {frameFlow ? <>
            <label><span className="form-label-title">Frame size<span className="required-mark">*</span></span>
              <select disabled={framesLoading || availableFrames.length === 0} value={frameSelection} onChange={(event) => selectFrame(event.target.value)}>
                <option value="">{framesLoading ? 'Loading frame sizes…' : availableFrames.length ? 'Select a frame size to add' : selectedFrames.length ? 'All active frame sizes selected' : 'No active frame sizes'}</option>
                {availableFrames.map((frame) => <option key={frame._id} value={frame._id}>{frame.frameSize} — {formatCurrency(frame.frameAmount)}</option>)}
              </select>
            </label>
            {activeFrames.length === 0 && !framesLoading && !framesError && <p className="frame-form-help">Add an active frame size in <Link to="/frames" className="text-link">Frame Details</Link> before recording this payment.</p>}
            {frameRows.length > 0 && <div className="selected-frame-table-scroll">
              <table className="selected-frame-table">
                <thead><tr><th>Frame size</th><th>Frame amount</th><th>Count</th><th>Subtotal</th><th>Action</th></tr></thead>
                <tbody>{frameRows.map((frame) => (
                  <tr key={frame.frameId}>
                    <td>{frame.frameSize}</td>
                    <td><div className="amount-input selected-frame-amount-input"><span>₹</span><input type="number" min="0.01" max="999999999" step="0.01" required value={frame.frameAmount} onChange={(event) => updateFrameAmount(frame.frameId, event.target.value)} aria-label={`Frame amount for ${frame.frameSize}`} aria-invalid={!frame.frameAmountValid} /></div></td>
                    <td><input type="number" min="1" step="1" required value={frame.quantity} onChange={(event) => updateFrameQuantity(frame.frameId, event.target.value)} aria-label={`Count for ${frame.frameSize}`} aria-invalid={!frame.quantityValid} /></td>
                    <td>{frame.subtotalValid ? formatCurrency(frame.subtotal) : '—'}</td>
                    <td><button type="button" className="remove-frame-button" onClick={() => removeFrame(frame.frameId)}>Remove</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>}
            {frameRows.length > 0 && calculationError && <p className="field-error" role="alert">{calculationError}</p>}
            <div className="form-row">
              <label>Total frame amount<input type="number" value={totalFrameAmount.toFixed(2)} readOnly placeholder="Select frame sizes" /></label>
              <label><span className="form-label-title">Amount received<span className="required-mark">*</span></span><input type="number" required min="0" max={hasFrameAmount ? totalFrameAmount : undefined} step="0.01" value={form.amountReceived} onChange={(event) => update('amountReceived', event.target.value)} disabled={!hasFrameAmount} placeholder="0.00" aria-invalid={Boolean(calculationError)} /></label>
            </div>
            {calculationError && frameRows.length === 0 && <p className="field-error" role="alert">{calculationError}</p>}
            <div className="payment-breakdown">
              <label>Balance amount<input type="number" value={balanceAmount} readOnly placeholder="—" /></label>
              <div><span>Payment status</span><span className={`payment-status payment-${paymentStatus.toLowerCase()}`}>{paymentStatus || 'Select frame sizes'}</span></div>
            </div>
          </> : <label><span className="form-label-title">Payment amount<span className="required-mark">*</span></span><div className="amount-input"><span>₹</span><input type="number" required min="0.01" max="999999999" step="0.01" value={form.amount} onChange={(event) => update('amount', event.target.value)} placeholder="0.00" /></div></label>}
          <div className="form-row">
            <label><span className="form-label-title">Payment mode<span className="required-mark">*</span></span><select value={form.paymentMode} onChange={(event) => update('paymentMode', event.target.value)}>{PAYMENT_MODES.map((mode) => <option key={mode}>{mode}</option>)}</select></label>
            <label>Notes <span className="optional-label">Optional</span><textarea rows="3" maxLength="1000" value={form.notes} onChange={(event) => update('notes', event.target.value)} placeholder="Add a note about this payment" /></label>
          </div>
          <div className="modal-footer"><button type="button" className="button button-secondary" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={busy || (frameFlow && (framesLoading || !hasFrameAmount || form.amountReceived === '' || Boolean(calculationError)))}>{busy ? 'Saving…' : isEdit ? 'Save changes' : 'Save payment'} {!busy && <ArrowRight size={16} />}</button></div>
        </form>
      </section>
    </div>
  );
}

function BalanceCollectionModal({ payment, onClose, onSaved, onError }) {
  const frameAmount = Number(payment.frameAmount);
  const currentBalance = Number(payment.balanceAmount);
  const currentReceived = Number(payment.amountReceived ?? (frameAmount - currentBalance));
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const enteredAmount = Number(amount);
  const hasAtMostTwoDecimals = Number.isFinite(enteredAmount)
    && Math.abs(enteredAmount * 100 - Math.round(enteredAmount * 100)) < 0.000001;
  const validAmount = amount !== '' && Number.isFinite(enteredAmount)
    && enteredAmount > 0 && enteredAmount <= currentBalance && hasAtMostTwoDecimals;
  const amountError = amount === '' ? '' : !Number.isFinite(enteredAmount) || enteredAmount <= 0
    ? 'Enter an amount greater than zero.'
    : !hasAtMostTwoDecimals
      ? 'Enter no more than two decimal places.'
      : enteredAmount > currentBalance
        ? 'The amount cannot exceed the current balance.'
        : '';
  const newReceived = validAmount
    ? Math.round((currentReceived + enteredAmount + Number.EPSILON) * 100) / 100
    : currentReceived;
  const newBalance = validAmount
    ? Math.max(0, Math.round((frameAmount - newReceived + Number.EPSILON) * 100) / 100)
    : currentBalance;
  const newStatus = newBalance === 0 ? 'Paid' : 'Pending';

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!validAmount) return;
    setBusy(true);
    try {
      await api.patch(`/payments/${payment._id}/collect`, { balanceAmountReceived: enteredAmount });
      onSaved();
    } catch (requestError) {
      const message = getError(requestError);
      setError(message);
      onError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="payment-modal collection-modal" role="dialog" aria-modal="true" aria-labelledby="collection-modal-title">
        <div className="modal-heading">
          <div><span className="eyebrow">PAYMENT COLLECTION</span><h2 id="collection-modal-title">Collect balance</h2><p>Record an additional amount against this payment.</p></div>
          <button className="modal-close" onClick={onClose} disabled={busy} aria-label="Close"><X size={20} /></button>
        </div>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <form className="payment-form" onSubmit={submit}>
          <div className="collection-details" aria-label="Payment details">
            <div><span>Customer</span><b>{payment.customerName}</b></div>
            <div><span>Frame details</span><b>{formatFrameDetails(payment)}</b></div>
            <div><span>Total frame amount</span><b>{formatCurrency(frameAmount)}</b></div>
            <div><span>Already received</span><b>{formatCurrency(currentReceived)}</b></div>
            <div><span>Current balance</span><b>{formatCurrency(currentBalance)}</b></div>
          </div>
          <label>
            <span className="form-label-title">Balance amount received<span className="required-mark">*</span></span>
            <div className="amount-input"><span>₹</span><input type="number" required min="0.01" max={currentBalance} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Enter amount" aria-invalid={Boolean(amountError)} /></div>
          </label>
          {amountError && <p className="field-error" role="alert">{amountError}</p>}
          <div className="collection-preview">
            <div><span>New total received</span><b>{formatCurrency(newReceived)}</b></div>
            <div><span>Remaining balance</span><b>{formatCurrency(newBalance)}</b></div>
            <div><span>Payment status</span><span className={`payment-status payment-${newStatus.toLowerCase()}`}>{newStatus}</span></div>
          </div>
          <div className="modal-footer">
            <button type="button" className="button button-secondary" disabled={busy} onClick={onClose}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={busy || !validAmount}>{busy ? 'Saving…' : 'Confirm payment'} {!busy && <Check size={16} />}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function DeliveryConfirmationModal({ payment, onClose, onSaved, onError }) {
  const [deliveryDate, setDeliveryDate] = useState(TODAY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const deliveredCount = getFrameCount(payment);
  const dateValue = new Date(`${deliveryDate}T00:00:00Z`);
  const validDeliveryDate = /^\d{4}-\d{2}-\d{2}$/.test(deliveryDate)
    && Number.isFinite(dateValue.getTime())
    && dateValue.toISOString().slice(0, 10) === deliveryDate;

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!validDeliveryDate) {
      setError('Choose a valid delivery date.');
      return;
    }
    setBusy(true);
    try {
      await api.patch(`/payments/${payment._id}/deliver`, { deliveryDate });
      onSaved();
    } catch (requestError) {
      const message = getError(requestError);
      setError(message);
      onError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="payment-modal delivery-modal" role="dialog" aria-modal="true" aria-labelledby="delivery-modal-title">
        <div className="modal-heading">
          <div><span className="eyebrow">FRAME DELIVERY</span><h2 id="delivery-modal-title">Confirm Frame Delivery</h2><p>Confirm delivery for {payment.customerName}.</p></div>
          <button className="modal-close" onClick={onClose} disabled={busy} aria-label="Close"><X size={20} /></button>
        </div>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <form className="payment-form" onSubmit={submit}>
          <div className="delivery-details">
            <div><span>Customer</span><b>{payment.customerName}</b></div>
            <div><span>Frame details</span><b>{formatFrameDetails(payment)}</b></div>
            <label><span>Delivered count</span><input type="number" value={deliveredCount} readOnly aria-label="Total frame count" /></label>
          </div>
          <label>
            <span className="form-label-title">Delivery date<span className="required-mark">*</span></span>
            <input type="date" required value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)} aria-invalid={!validDeliveryDate} />
          </label>
          <div className="modal-footer">
            <button type="button" className="button button-secondary" disabled={busy} onClick={onClose}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={busy || !validDeliveryDate}>{busy ? 'Saving…' : 'Confirm Delivery'} {!busy && <Check size={16} />}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const pageSize = CUSTOMER_PAGE_SIZE;
  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get(`/customers?${queryString({ search })}`).then(({ data }) => { if (active) setCustomers(data.customers); })
      .catch((requestError) => { if (active) setError(getError(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search]);
  const total = customers.reduce((sum, customer) => sum + customer.totalPaid, 0);
  const pageCount = Math.max(1, Math.ceil(customers.length / pageSize));
  const start = customers.length ? (page - 1) * pageSize + 1 : 0;
  const end = Math.min(page * pageSize, customers.length);
  const visibleCustomers = customers.slice(start - 1, end);

  return (
    <section className="card customers-card">
      <div className="table-toolbar">
        <div>
          <span className="eyebrow">CUSTOMER DIRECTORY</span>
          <h2>Customers</h2>
          <p>{customers.length} unique customers · {formatCurrency(total)} total in matching records</p>
        </div>
        <label className="search-box">
          <Search size={16} />
          <input placeholder="Search customers…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
        </label>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="table-scroll">
        <table className="payments-table customer-data-table">
          <thead><tr><th>Customer</th><th>Village name</th><th>Contact number</th><th>Transactions</th><th>Total paid</th><th>Last payment</th></tr></thead>
          <tbody>
            {loading ? (
              <tr className="table-state-row"><td className="table-state-cell" colSpan="6"><div className="table-loading"><span className="spinner" /> Loading customers…</div></td></tr>
            ) : visibleCustomers.length ? visibleCustomers.map((customer) => (
              <tr key={customer._id}>
                <td data-label="Customer"><span className="customer-cell"><span className="customer-avatar">{customer.name.slice(0, 1).toUpperCase()}</span><b>{customer.name}</b></span></td>
                <td data-label="Village name">{customer.villageName || '—'}</td>
                <td data-label="Contact number">{customer.contactNumber || '—'}</td>
                <td data-label="Transactions">{customer.transactionCount}</td>
                <td data-label="Total paid" className="amount-cell">{formatCurrency(customer.totalPaid)}</td>
                <td data-label="Last payment">{formatDate(customer.lastPaymentDate)}</td>
              </tr>
            )) : (
              <tr className="table-state-row"><td className="table-state-cell" colSpan="6"><div className="empty-table"><Users size={24} /><b>No customers found</b></div></td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="table-footer">
        <span>Showing <b>{start}–{end}</b> of <b>{customers.length}</b> customers</span>
        <div className="pagination">
          <button aria-label="Previous customer page" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={17} /></button>
          <span>Page <b>{page}</b> of <b>{pageCount}</b></span>
          <button aria-label="Next customer page" disabled={page >= pageCount || loading} onClick={() => setPage((current) => current + 1)}><ChevronRight size={17} /></button>
        </div>
      </div>
    </section>
  );
}

function UndoDeliveryConfirmationModal({ payment, onClose, onSaved, onError }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function confirmUndo() {
    setError('');
    setBusy(true);
    try {
      await api.patch(`/payments/${payment._id}/undo-delivery`);
      onSaved();
    } catch (requestError) {
      const message = getError(requestError);
      setError(message);
      onError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="payment-modal delivery-modal" role="alertdialog" aria-modal="true" aria-labelledby="undo-delivery-title" aria-describedby="undo-delivery-description">
        <div className="modal-heading">
          <div><span className="eyebrow">UNDO DELIVERY</span><h2 id="undo-delivery-title">Undo Delivery?</h2></div>
          <button className="modal-close" onClick={onClose} disabled={busy} aria-label="Close"><X size={20} /></button>
        </div>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <p id="undo-delivery-description">Are you sure you want to undo the delivery? This order status will change back to In Progress.</p>
        <div className="modal-footer">
          <button type="button" className="button button-secondary" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className="button button-primary" disabled={busy} onClick={confirmUndo}>{busy ? 'Undoing…' : 'Confirm'} {!busy && <RotateCcw size={15} />}</button>
        </div>
      </section>
    </div>
  );
}

export default App;
