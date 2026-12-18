import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useStore } from '../Context/storeCtx'
import logo from '../../assets/Logo.png'

export default function Login() {
  const navigate = useNavigate()
  const { user, signIn, signUp } = useStore()
  const [mode, setMode] = useState('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (user) {
    return <Navigate to="/account" replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'signin') {
        const res = await signIn({ email, password })
        if (res.ok) navigate('/account')
        else setError(res.error)
      } else {
        if (name.trim().length < 2) {
          setError('Please enter your full name.')
          return
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.')
          return
        }
        const res = await signUp({ name, email, phone, password })
        if (res.ok) navigate('/account')
        else setError(res.error)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
        <div className="bg-gradient-to-br from-[#2e3192] via-[#7b2cbf] to-[#b5179e] p-8 sm:p-10 text-white flex flex-col justify-between">
          <div>
            <div className="inline-block bg-white px-3 py-1.5 rounded-xl mb-6">
              <img src={logo} alt="RdsRoyal" className="h-8 w-auto" />
            </div>
            <h1 className="text-3xl font-extrabold leading-tight">
              Your Royal Shopping &amp; Gifting Hub
            </h1>
            <p className="text-sm text-white/85 mt-3 leading-relaxed">
              Sign in to access your synced cart, saved favorites, Royal Wallet, instant coupons, and Cash on Delivery checkout.
            </p>
          </div>
          <div className="mt-8 space-y-2 text-xs text-white/90">
            <p>✓ Zero extra fee on Cash on Delivery</p>
            <p>✓ Next-day Kanpur express hub delivery</p>
            <p>✓ Synced securely with RdsRoyal backend</p>
          </div>
        </div>

        <div className="p-8 sm:p-10">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('signin')
                setError('')
              }}
              className={`px-4 py-2 rounded-lg transition cursor-pointer ${
                mode === 'signin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup')
                setError('')
              }}
              className={`px-4 py-2 rounded-lg transition cursor-pointer ${
                mode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9XXXXXXXXX"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-bold transition cursor-pointer"
            >
              {loading ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
