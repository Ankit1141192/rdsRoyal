import { useState } from 'react'
import { useStore } from '../Context/storeCtx'
import { formatINR } from '../Services/Api'

export default function Wallet() {
  const { wallet, coupons, addMoneyToWallet, addToast } = useStore()
  const [customAmt, setCustomAmt] = useState('')

  const handleTopUp = (e) => {
    e.preventDefault()
    if (!customAmt) return
    addMoneyToWallet(Number(customAmt), 'Instant Royal Wallet Top-Up')
    setCustomAmt('')
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
            RdsRoyal Cash &amp; Rewards
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold mt-1 tabular-nums">
            {formatINR(wallet.balance)}
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Use Wallet balance alongside Cash on Delivery or UPI • Earn 2% cashback on every order
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {[500, 1000, 2000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => addMoneyToWallet(amt)}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white hover:text-slate-900 text-xs font-bold transition cursor-pointer"
              >
                + {formatINR(amt)}
              </button>
            ))}
          </div>
          <form onSubmit={handleTopUp} className="flex gap-2">
            <input
              type="number"
              min={100}
              max={50000}
              value={customAmt}
              onChange={(e) => setCustomAmt(e.target.value)}
              placeholder="Custom ₹"
              className="w-32 rounded-xl bg-white/10 border border-white/20 px-3 py-1.5 text-xs text-white placeholder:text-slate-400"
            />
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              Add Money
            </button>
          </form>
        </div>
      </div>

      {/* Coupons */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-lg font-extrabold text-slate-900 mb-4">Available Royal Coupons</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {coupons.length === 0 ? (
            <p className="text-xs text-slate-500 col-span-full">No active coupons available right now.</p>
          ) : (
            coupons.map((c) => (
            <div
              key={c.code}
              className="p-4 rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40 flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-extrabold text-indigo-900">{c.code}</p>
                <p className="text-xs font-semibold text-slate-700">{c.title}</p>
                <p className="text-[11px] text-slate-500">{c.description}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(c.code).catch(() => {})
                  addToast(`Copied ${c.code}!`, 'info')
                }}
                className="px-3 py-1.5 rounded-xl bg-white border border-indigo-200 text-xs font-bold text-indigo-700 hover:bg-indigo-600 hover:text-white transition cursor-pointer"
              >
                Copy
              </button>
            </div>
            ))
          )}
        </div>
      </section>

      {/* Transactions */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-lg font-extrabold text-slate-900 mb-4">Wallet Ledger</h2>
        {wallet.transactions.length === 0 ? (
          <p className="text-sm text-slate-500">No transactions yet.</p>
        ) : (
          <div className="space-y-2.5">
            {wallet.transactions.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-sm"
              >
                <div>
                  <p className="font-bold text-slate-900">{t.label}</p>
                  <p className="text-[11px] text-slate-500">
                    {new Date(t.date).toLocaleString('en-IN')}
                  </p>
                </div>
                <span
                  className={`font-extrabold tabular-nums ${
                    t.type === 'CREDIT' ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {t.type === 'CREDIT' ? '+' : '−'}
                  {formatINR(t.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
