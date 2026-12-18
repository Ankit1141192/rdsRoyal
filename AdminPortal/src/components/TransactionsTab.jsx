import { useCallback, useEffect, useState } from 'react'
import { Calendar, Coins, CreditCard, RefreshCw, Search, Wallet, X } from 'lucide-react'
import { adminApi, formatDateTime, formatINR } from '../services/adminApi'

const PERIODS = [
  { id: 'all', label: 'All Time' },
  { id: 'daily', label: 'Daily (Today)' },
  { id: 'weekly', label: 'Weekly (7 Days)' },
  { id: 'monthly', label: 'Monthly (30 Days)' },
  { id: 'custom', label: 'Custom Date' },
]

export default function TransactionsTab({ onToast, onRefreshAll }) {
  const [period, setPeriod] = useState('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [source, setSource] = useState('all')
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [txns, setTxns] = useState([])
  const [summary, setSummary] = useState({})

  const [paymentModal, setPaymentModal] = useState(null)
  const [savingPay, setSavingPay] = useState(false)

  const fetchTransactionsData = useCallback(async () => {
    const res = await adminApi.getTransactions({
      period,
      start_date: period === 'custom' ? startDate : '',
      end_date: period === 'custom' ? endDate : '',
      source,
      status_filter: statusFilter,
      q: search,
    })
    return res?.data || { items: [], summary: {} }
  }, [period, startDate, endDate, source, statusFilter, search])

  const loadTransactions = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchTransactionsData()
      setTxns(data.items || [])
      setSummary(data.summary || {})
    } catch (err) {
      onToast(err.message || 'Failed to load transactions', 'error')
    } finally {
      setLoading(false)
    }
  }, [fetchTransactionsData, onToast])

  useEffect(() => {
    let active = true
    fetchTransactionsData()
      .then((data) => {
        if (!active) return
        setTxns(data.items || [])
        setSummary(data.summary || {})
      })
      .catch((err) => {
        if (active) onToast(err.message || 'Failed to load transactions', 'error')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [fetchTransactionsData, onToast])

  const handleManualPaymentSave = async (e) => {
    e.preventDefault()
    if (!paymentModal) return
    setSavingPay(true)
    try {
      await adminApi.updatePaymentStatus(paymentModal.id, {
        status: paymentModal.status,
        gateway_reference: paymentModal.gateway_reference || null,
        note: paymentModal.note || 'Manual admin payment status reconciliation',
      })
      onToast(`Payment ${paymentModal.reference} marked ${paymentModal.status}`, 'success')
      setPaymentModal(null)
      await loadTransactions()
      onRefreshAll?.()
    } catch (err) {
      onToast(err.message || 'Failed to update payment status', 'error')
    } finally {
      setSavingPay(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Period Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <CreditCard className="w-4 h-4 text-emerald-600" />
            <span>Gateway Paid Volume</span>
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {formatINR(summary.payment_success_volume || 0)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Pending: {formatINR(summary.payment_pending_volume || 0)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <Wallet className="w-4 h-4 text-indigo-600" />
            <span>Wallet Credits / Debits</span>
          </div>
          <p className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
            +{formatINR(summary.wallet_credits || 0)}
          </p>
          <p className="text-[11px] text-rose-600 font-semibold">
            Debits: −{formatINR(summary.wallet_debits || 0)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <Coins className="w-4 h-4 text-amber-600" />
            <span>Royal Coins Activity</span>
          </div>
          <p className="text-xl font-extrabold text-amber-700 mt-1 tabular-nums">
            +{Number(summary.coins_earned || 0).toLocaleString('en-IN')} earned
          </p>
          <p className="text-[11px] text-slate-500">
            Spent: {Number(summary.coins_spent || 0).toLocaleString('en-IN')} coins
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <Calendar className="w-4 h-4 text-violet-600" />
            <span>Filtered Records</span>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {summary.total_count ?? txns.length}
          </p>
          <p className="text-[11px] text-slate-500 capitalize">Range: {period}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  period === p.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadTransactions}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {period === 'custom' && (
            <>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-bold text-slate-600">From:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-bold text-slate-600">To:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
            </>
          )}

          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="all">All Sources (Payments + Wallet + Coins)</option>
            <option value="payment">Gateway Payments Only</option>
            <option value="wallet">Wallet Credits / Debits Only</option>
            <option value="coin">Royal Coins Only</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="">All Statuses</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="PENDING">PENDING</option>
            <option value="INITIATED">INITIATED</option>
            <option value="FAILED">FAILED</option>
            <option value="REFUNDED">REFUNDED</option>
            <option value="COMPLETED">COMPLETED (Wallet/Coins)</option>
          </select>

          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, txn ID, order..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Reference &amp; Label</th>
                <th className="py-3 px-3">Customer</th>
                <th className="py-3 px-3">Source / Method</th>
                <th className="py-3 px-3">Amount / Coins</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Loading transactions...
                  </td>
                </tr>
              ) : txns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No transactions found for the selected filter.
                  </td>
                </tr>
              ) : (
                txns.map((t) => (
                  <tr key={`${t.source}-${t.id}`} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{t.reference}</p>
                      <p className="text-[11px] text-slate-500">{t.label}</p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900">{t.user_name}</p>
                      <p className="text-[11px] text-slate-400">{t.user_email}</p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold uppercase text-[10px]">
                        {t.source} • {t.method}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-extrabold tabular-nums">
                      {t.source === 'coin' ? (
                        <span className={t.txn_type === 'EARN' ? 'text-amber-700' : 'text-rose-600'}>
                          {t.txn_type === 'EARN' ? '+' : '−'}
                          {t.coins} coins
                        </span>
                      ) : (
                        <span
                          className={
                            t.txn_type === 'DEBIT' ? 'text-rose-600' : 'text-slate-900'
                          }
                        >
                          {t.txn_type === 'DEBIT' ? '−' : ''}
                          {formatINR(t.amount)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          t.status === 'SUCCESS' || t.status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : t.status === 'FAILED' || t.status === 'REFUNDED'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-slate-500">
                      {formatDateTime(t.created_at)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {t.source === 'payment' ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPaymentModal({
                              ...t,
                              gateway_reference: t.gateway_reference || '',
                              note: 'Manual admin payment status override',
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Edit Status
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Payment Status Override Modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Update Payment Transaction
                </h3>
                <p className="text-xs text-slate-500">
                  {paymentModal.reference} • {formatINR(paymentModal.amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleManualPaymentSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                <select
                  value={paymentModal.status}
                  onChange={(e) => setPaymentModal({ ...paymentModal, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold"
                >
                  <option value="SUCCESS">SUCCESS</option>
                  <option value="PENDING">PENDING</option>
                  <option value="INITIATED">INITIATED</option>
                  <option value="FAILED">FAILED</option>
                  <option value="REFUNDED">REFUNDED</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Gateway Reference / UTR
                </label>
                <input
                  type="text"
                  value={paymentModal.gateway_reference}
                  onChange={(e) =>
                    setPaymentModal({ ...paymentModal, gateway_reference: e.target.value })
                  }
                  placeholder="Optional UTR / bank reference"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason / Note</label>
                <input
                  type="text"
                  value={paymentModal.note}
                  onChange={(e) => setPaymentModal({ ...paymentModal, note: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPay}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  {savingPay ? 'Saving...' : 'Update Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
