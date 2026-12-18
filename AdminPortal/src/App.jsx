import { useCallback, useEffect, useState } from 'react'
import {
  CreditCard,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Palette,
  RefreshCw,
  ShoppingBag,
  Truck,
  Users,
  X,
} from 'lucide-react'
import logo from './assets/Logo.png'
import AdminLogin from './components/AdminLogin'
import DesignsReviewsTab from './components/DesignsReviewsTab'
import OrdersTab from './components/OrdersTab'
import OverviewTab from './components/OverviewTab'
import { AuditsTab, PartnersTab } from './components/PartnersAuditsTab'
import ProductsTab from './components/ProductsTab'
import TransactionsTab from './components/TransactionsTab'
import UsersTab from './components/UsersTab'
import {
  adminApi,
  clearAdminSession,
  getStoredAdminUser,
  getStoredToken,
} from './services/adminApi'

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products & Custom API', icon: Package },
  { id: 'users', label: 'Users & Wallets', icon: Users },
  { id: 'orders', label: 'Orders & Tracking', icon: ShoppingBag },
  { id: 'transactions', label: 'Transactions & Payments', icon: CreditCard },
  { id: 'designs', label: 'Design Check & Reviews', icon: Palette },
  { id: 'partners', label: 'Delivery Partners', icon: Truck },
  { id: 'audits', label: 'Audit Logs', icon: History },
]

export default function App() {
  const [adminUser, setAdminUser] = useState(() =>
    getStoredToken() ? getStoredAdminUser() : null
  )
  const [activeTab, setActiveTab] = useState('overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [toasts, setToasts] = useState([])

  // Live datasets
  const [dashboard, setDashboard] = useState(null)
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [users, setUsers] = useState([])
  const [orders, setOrders] = useState([])
  const [designs, setDesigns] = useState([])
  const [reviews, setReviews] = useState([])
  const [partners, setPartners] = useState([])
  const [audits, setAudits] = useState([])

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    setToasts((prev) => [...prev.slice(-3), { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3400)
  }, [])

  const loadAllData = useCallback(async () => {
    if (!getStoredToken()) return
    setLoading(true)
    try {
      const [
        dashRes,
        prodRes,
        catRes,
        userRes,
        orderRes,
        designRes,
        reviewRes,
        partnerRes,
        auditRes,
      ] = await Promise.all([
        adminApi.getDashboard(),
        adminApi.getAdminProducts(true),
        adminApi.getCategories(),
        adminApi.getUsers(),
        adminApi.getOrders(),
        adminApi.getDesigns(),
        adminApi.getAdminReviews(),
        adminApi.getPartners(),
        adminApi.getAudits(),
      ])

      setDashboard(dashRes?.data || null)
      setProducts(prodRes?.data || [])
      setCategories(catRes?.data?.flat || [])
      setUsers(userRes?.data || [])
      setOrders(orderRes?.data || [])
      setDesigns(designRes?.data || [])
      setReviews(reviewRes?.data || [])
      setPartners(partnerRes?.data || [])
      setAudits(auditRes?.data || [])
    } catch (err) {
      if (!getStoredToken()) {
        setAdminUser(null)
      } else {
        addToast(err.message || 'Failed to sync admin data', 'error')
      }
    } finally {
      setLoading(false)
    }
  }, [addToast])

  useEffect(() => {
    if (!adminUser) return
    adminApi
      .getMe()
      .then((res) => {
        if ((res?.data?.role || '').toLowerCase() !== 'admin') {
          clearAdminSession()
          setAdminUser(null)
          return
        }
        setAdminUser(res.data)
        loadAllData()
      })
      .catch(() => {
        clearAdminSession()
        setAdminUser(null)
      })
  }, [adminUser?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleLogout = async () => {
    await adminApi.logout()
    clearAdminSession()
    setAdminUser(null)
  }

  if (!adminUser) {
    return (
      <AdminLogin
        onSuccess={(user) => {
          setAdminUser(user)
          addToast(`Welcome back, ${user.name}!`, 'success')
        }}
      />
    )
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0]

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-68 bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 text-slate-100 flex flex-col border-r border-white/10 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="bg-white rounded-xl px-2.5 py-1.5 shadow-sm">
              <img src={logo} alt="RdsRoyal" className="h-6 w-auto" />
            </div>
            <div>
              <p className="text-xs font-extrabold tracking-wide text-white">ADMIN PORTAL</p>
              <p className="text-[10px] text-amber-200 font-semibold">Kanpur Control Hub</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id)
                  setSidebarOpen(false)
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-white text-slate-950 shadow-md'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-indigo-700' : 'text-indigo-300'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="rounded-xl bg-white/10 border border-white/10 p-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs flex items-center justify-center shrink-0">
              {adminUser.avatar_initials || 'RA'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{adminUser.name}</p>
              <p className="text-[10px] text-slate-300 truncate">{adminUser.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-rose-200 text-xs font-bold transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
                {activeNav.label}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                RdsRoyal E-Commerce Administration • Live FastAPI Sync
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Backend Connected
            </span>
            <button
              type="button"
              onClick={loadAllData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync All</span>
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewTab
              dashboard={dashboard}
              products={products}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === 'products' && (
            <ProductsTab
              products={products}
              categories={categories}
              onRefresh={loadAllData}
              onToast={addToast}
            />
          )}
          {activeTab === 'users' && (
            <UsersTab
              users={users}
              currentAdmin={adminUser}
              onRefresh={loadAllData}
              onToast={addToast}
            />
          )}
          {activeTab === 'orders' && (
            <OrdersTab
              orders={orders}
              partners={partners}
              onRefresh={loadAllData}
              onToast={addToast}
            />
          )}
          {activeTab === 'transactions' && (
            <TransactionsTab onToast={addToast} onRefreshAll={loadAllData} />
          )}
          {activeTab === 'designs' && (
            <DesignsReviewsTab
              designs={designs}
              reviews={reviews}
              onRefresh={loadAllData}
              onToast={addToast}
            />
          )}
          {activeTab === 'partners' && (
            <PartnersTab
              partners={partners}
              onRefresh={loadAllData}
              onToast={addToast}
            />
          )}
          {activeTab === 'audits' && <AuditsTab audits={audits} />}
        </main>
      </div>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-xs w-full">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-xl px-4 py-3 text-xs font-bold shadow-lg border ${
                t.type === 'error'
                  ? 'bg-rose-600 text-white border-rose-700'
                  : t.type === 'success'
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-slate-900 text-white border-slate-800'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
