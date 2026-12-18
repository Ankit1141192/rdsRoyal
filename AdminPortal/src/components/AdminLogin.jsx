import { useState } from 'react'
import { Lock, ShieldCheck, Sparkles, Truck, Users, Wallet } from 'lucide-react'
import logo from '../assets/Logo.png'
import { adminApi, getApiBase, saveAdminSession } from '../services/adminApi'

export default function AdminLogin({ onSuccess }) {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await adminApi.login(identifier.trim(), password)
      const token = res?.data?.access_token
      const user = res?.data?.user
      if (!token || !user) throw new Error('Invalid authentication response')
      if ((user.role || '').toLowerCase() !== 'admin') {
        throw new Error('Administrator privileges required. Please sign in with an admin account.')
      }
      saveAdminSession(token, user)
      onSuccess(user)
    } catch (err) {
      setError(err.message || 'Sign in failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-10">
      <div className="max-w-5xl w-full bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
        <div className="bg-gradient-to-br from-[#2e3192] via-[#7b2cbf] to-[#b5179e] p-8 sm:p-10 text-white flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5 bg-white px-3.5 py-2 rounded-xl mb-6 shadow-sm">
              <img src={logo} alt="RdsRoyal" className="h-8 w-auto" />
              <span className="text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-100">
                AdminPortal
              </span>
            </div>
            <h1 className="text-3xl font-extrabold leading-tight">
              RdsRoyal Operations &amp; Commerce Control Center
            </h1>
            <p className="text-sm text-white/85 mt-3 leading-relaxed">
              Manage your catalog &amp; product customization templates, moderate reviews &amp; bespoke designs, oversee customer wallets, reconcile payments, and dispatch delivery partners.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-2.5 text-xs text-white/95">
            <div className="flex items-center gap-2.5 rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 backdrop-blur-sm">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Product CRUD, Multi-Image Galleries &amp; Design Upload Controls</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 backdrop-blur-sm">
              <Wallet className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>Daily / Weekly / Monthly / Custom Date Transaction Ledger</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 backdrop-blur-sm">
              <Users className="w-4 h-4 text-sky-300 shrink-0" />
              <span>User Management, Wallets, Royal Coins &amp; Full Audit Trail</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 backdrop-blur-sm">
              <Truck className="w-4 h-4 text-rose-200 shrink-0" />
              <span>Live Order Tracking, Manual Payment Verify &amp; Delivery Partners</span>
            </div>
          </div>
        </div>

        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Administrator Sign In</h2>
              <p className="text-xs text-slate-500">Connected to {getApiBase()}</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Admin Email or Username
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter admin email or username"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-bold transition cursor-pointer"
            >
              {loading ? 'Signing in...' : 'Sign In to AdminPortal'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
