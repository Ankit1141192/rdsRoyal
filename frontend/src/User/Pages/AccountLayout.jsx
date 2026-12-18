import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Heart, LayoutDashboard, LogOut, Package, Settings, Truck, User, Wallet } from 'lucide-react'
import { useStore } from '../Context/storeCtx'
import { formatINR } from '../Services/Api'

const navItems = [
  { to: '/account', label: 'Dashboard', Icon: LayoutDashboard, end: true },
  { to: '/account/profile', label: 'Profile & Addresses', Icon: User },
  { to: '/account/orders', label: 'My Orders', Icon: Package },
  { to: '/account/track', label: 'Track Order', Icon: Truck },
  { to: '/account/wishlist', label: 'Favorites', Icon: Heart },
  { to: '/account/wallet', label: 'Wallet & Coupons', Icon: Wallet },
  { to: '/account/settings', label: 'Settings', Icon: Settings },
]

export default function AccountLayout() {
  const navigate = useNavigate()
  const { user, wallet, openAuthModal, signOut } = useStore()

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center mx-auto mb-4">
            <User className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Sign in to Your Royal Account</h1>
          <p className="text-sm text-slate-600 mt-2 mb-6">
            Manage your profile, Cash on Delivery orders, wishlist, wallet credits, and settings.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('Sign in to open your RdsRoyal dashboard.')}
            className="px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-indigo-700 transition cursor-pointer"
          >
            Sign In / Create Account
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar */}
        <aside className="lg:col-span-3">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden sticky top-28">
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 p-5 text-white">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-white/15 border border-white/20 text-white flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{user.name}</p>
                  <p className="text-[11px] text-slate-300 truncate">{user.email}</p>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-amber-300">
                    {user.role}
                  </span>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-slate-300">Wallet Balance</span>
                <span className="font-extrabold text-emerald-300 tabular-nums">
                  {formatINR(wallet.balance)}
                </span>
              </div>
            </div>

            <nav aria-label="Account navigation" className="p-2.5 space-y-1">
              {navItems.map((item) => {
                const Icon = item.Icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
              <button
                type="button"
                onClick={() => {
                  signOut()
                  navigate('/')
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer mt-2"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Logout</span>
              </button>
            </nav>
          </div>
        </aside>

        {/* Nested Route Content */}
        <main className="lg:col-span-9 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
