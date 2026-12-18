import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ChevronRight,
  Headphones,
  Heart,
  LogOut,
  Menu,
  Package,
  Palette,
  Search,
  Settings,
  ShoppingBag,
  Truck,
  User,
  Wallet,
  X,
} from 'lucide-react'
import logo from '../../assets/Logo.png'
import { useStore } from '../Context/storeCtx'

const Navbar = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const {
    user,
    cartPricing,
    wishlist,
    setCartDrawerOpen,
    openAuthModal,
    signOut,
  } = useStore()

  const routeKey = `${location.pathname}${location.search}`
  const urlQuery = new URLSearchParams(location.search).get('q') || ''

  const [searchDraft, setSearchDraft] = useState({ key: location.search, value: urlQuery })
  const [accountMenuRoute, setAccountMenuRoute] = useState(null)
  const [mobileMenuRoute, setMobileMenuRoute] = useState(null)
  const accountRef = useRef(null)
  const mobileMenuRef = useRef(null)

  const searchQuery = searchDraft.key === location.search ? searchDraft.value : urlQuery
  const accountOpen = accountMenuRoute === routeKey
  const mobileMenuOpen = mobileMenuRoute === routeKey

  const setSearchQuery = (value) => {
    setSearchDraft({ key: location.search, value })
  }

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountMenuRoute(null)
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target)) {
        setMobileMenuRoute(null)
      }
    }
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setAccountMenuRoute(null)
        setMobileMenuRoute(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [])

  const mobileNavLinks = [
    {
      to: '/products',
      label: 'All Products',
      Icon: ShoppingBag,
      iconWrap: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
    {
      to: '/custom-design',
      label: 'Custom Design Studio',
      Icon: Palette,
      iconWrap: 'bg-amber-50 text-amber-600 border-amber-100',
    },
    {
      to: '/track-order',
      label: 'Track Order',
      Icon: Truck,
      iconWrap: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      to: '/wishlist',
      label: 'Wishlist',
      badge: wishlist.length > 0 ? wishlist.length : null,
      Icon: Heart,
      iconWrap: 'bg-rose-50 text-rose-600 border-rose-100',
    },
    {
      to: '/contact',
      label: 'Support',
      Icon: Headphones,
      iconWrap: 'bg-sky-50 text-sky-600 border-sky-100',
    },
  ]

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    const trimmed = searchQuery.trim()
    navigate(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : '/products')
  }

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="h-16 flex items-center justify-between gap-3 sm:gap-5">
          {/* Left: Mobile toggle + Logo */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="relative lg:hidden" ref={mobileMenuRef}>
              <button
                type="button"
                onClick={() => setMobileMenuRoute((prev) => (prev === routeKey ? null : routeKey))}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition cursor-pointer ${
                  mobileMenuOpen
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              {/* Floating Card Mobile Menu */}
              {mobileMenuOpen && (
                <div
                  role="menu"
                  aria-label="Mobile navigation"
                  className="absolute left-0 top-full mt-2 w-60 max-w-[calc(100vw-24px)] rounded-2xl bg-white border border-slate-200/90 shadow-xl p-1.5 z-50"
                >
                  <div className="space-y-0.5">
                    {mobileNavLinks.map(({ to, label, badge, Icon, iconWrap }) => {
                      const isActive = location.pathname === to
                      return (
                        <Link
                          key={to}
                          to={to}
                          role="menuitem"
                          onClick={() => setMobileMenuRoute(null)}
                          className={`group flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition ${
                            isActive
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${iconWrap}`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <span className="flex-1 truncate">{label}</span>
                          {badge !== null && badge !== undefined && (
                            <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold leading-none">
                              {badge}
                            </span>
                          )}
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 group-hover:translate-x-0.5 transition shrink-0" />
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            <Link to="/" className="flex items-center gap-2.5 group">
              <img
                src={logo}
                alt="RdsRoyal"
                className="h-9 sm:h-10 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
              />
            </Link>
          </div>

          {/* Center: Desktop Search */}
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            className="hidden md:flex flex-1 max-w-xl items-center relative"
          >
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search apparel, watches, 5G mobiles, gifts..."
              aria-label="Search products"
              className="w-full h-10 pl-4 pr-16 rounded-full bg-slate-100/90 border border-slate-200/90 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-10 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-1.5 w-7 h-7 rounded-full bg-slate-900 hover:bg-indigo-700 text-white flex items-center justify-center transition cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Right: Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              to="/track-order"
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-indigo-700 hover:bg-slate-100 transition"
            >
              <Truck className="w-4 h-4 text-slate-500" />
              <span>Track Order</span>
            </Link>

            <Link
              to="/wishlist"
              aria-label={`Wishlist (${wishlist.length} items)`}
              className="relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-rose-600 hover:bg-rose-50/70 transition"
            >
              <Heart className="w-5 h-5 text-slate-700" />
              <span className="hidden sm:inline">Wishlist</span>
              {wishlist.length > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label={`Open cart (${cartPricing.itemCount} items)`}
              className="relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-indigo-700 transition cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              <span className="hidden sm:inline">Cart</span>
              {cartPricing.itemCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                  {cartPricing.itemCount}
                </span>
              )}
            </button>

            {user ? (
              <div className="relative" ref={accountRef}>
                <button
                  type="button"
                  onClick={() => setAccountMenuRoute((prev) => (prev === routeKey ? null : routeKey))}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  aria-label={`${user.name} account menu`}
                  className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-semibold text-slate-800 hover:text-indigo-700 transition cursor-pointer"
                >
                  <User className="w-5 h-5 text-slate-800 shrink-0" />
                  <span className="text-xs font-semibold text-indigo-700 max-w-[96px] truncate">
                    {user.name.split(' ')[0]}
                  </span>
                </button>

                {accountOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-slate-200 shadow-xl py-2 z-50"
                  >
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="text-sm font-bold text-slate-900 truncate">{user.name}</p>
                      <p className="text-xs text-slate-500 truncate">{user.email}</p>
                    </div>

                    <div className="py-1">
                      <Link
                        to="/account"
                        role="menuitem"
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-700"
                      >
                        <User className="w-4 h-4 text-slate-400" />
                        <span>My Royal Account</span>
                      </Link>
                      <Link
                        to="/account/orders"
                        role="menuitem"
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-700"
                      >
                        <Package className="w-4 h-4 text-slate-400" />
                        <span>My Orders</span>
                      </Link>
                      <Link
                        to="/account/wallet"
                        role="menuitem"
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-700"
                      >
                        <Wallet className="w-4 h-4 text-slate-400" />
                        <span>Royal Wallet</span>
                      </Link>
                      <Link
                        to="/account/settings"
                        role="menuitem"
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-700"
                      >
                        <Settings className="w-4 h-4 text-slate-400" />
                        <span>Settings</span>
                      </Link>
                    </div>

                    <div className="border-t border-slate-100 pt-1 mt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuRoute(null)
                          signOut()
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('Sign in to access your RdsRoyal account, orders & wallet.')}
                aria-label="Sign in"
                className="inline-flex items-center justify-center p-2 rounded-xl text-slate-800 hover:text-indigo-700 transition cursor-pointer"
              >
                <User className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Search Bar */}
        <form onSubmit={handleSearchSubmit} role="search" className="md:hidden pb-3">
          <div className="relative flex items-center">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search RdsRoyal catalog..."
              aria-label="Search products"
              className="w-full h-9 pl-4 pr-14 rounded-full bg-slate-100 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-9 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-1 w-7 h-7 rounded-full bg-slate-900 hover:bg-indigo-700 text-white flex items-center justify-center transition cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </header>
  )
}

export default Navbar
