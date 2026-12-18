import { useMemo, useState } from 'react'
import {
  Coins,
  Edit3,
  Eye,
  History,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Users,
  UserX,
  Wallet,
  X,
} from 'lucide-react'
import { adminApi, formatDateTime, formatINR, resolveAssetUrl } from '../services/adminApi'

export default function UsersTab({ users, currentAdmin, onRefresh, onToast }) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [editUser, setEditUser] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)

  // Detail modal
  const [detailData, setDetailData] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailSubTab, setDetailSubTab] = useState('wallet')

  // Wallet & Coin adjustment forms
  const [walletForm, setWalletForm] = useState({ txn_type: 'CREDIT', amount: '', label: 'Admin Bonus Credit' })
  const [coinForm, setCoinForm] = useState({ txn_type: 'EARN', coins: '', label: 'Admin Loyalty Coins' })
  const [adjusting, setAdjusting] = useState(false)

  const stats = useMemo(() => {
    const list = users || []
    const active = list.filter((u) => u.is_active).length
    const walletSum = list.reduce((s, u) => s + Number(u.wallet_balance || 0), 0)
    const coinSum = list.reduce((s, u) => s + Number(u.coin_balance || 0), 0)
    return {
      total: list.length,
      active,
      inactive: list.length - active,
      walletSum,
      coinSum,
    }
  }, [users])

  const filtered = useMemo(() => {
    return (users || []).filter((u) => {
      if (statusFilter === 'active' && !u.is_active) return false
      if (statusFilter === 'inactive' && u.is_active) return false
      if (statusFilter === 'admin' && (u.role || '').toLowerCase() !== 'admin') return false
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        return (
          (u.name || '').toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q) ||
          (u.mobile || '').toLowerCase().includes(q) ||
          (u.city || '').toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [users, statusFilter, search])

  const openUserDetail = async (userId) => {
    setDetailLoading(true)
    setDetailSubTab('wallet')
    try {
      const res = await adminApi.getUserDetail(userId)
      setDetailData(res?.data || null)
    } catch (err) {
      onToast(err.message || 'Failed to load user details', 'error')
    } finally {
      setDetailLoading(false)
    }
  }

  const handleSaveEdit = async (e) => {
    e.preventDefault()
    if (!editUser) return
    setSavingEdit(true)
    try {
      await adminApi.updateUser(editUser.id, {
        name: editUser.name,
        email: editUser.email,
        mobile: editUser.mobile || null,
        city: editUser.city || null,
        role: editUser.role,
        is_active: editUser.is_active,
      })
      onToast('User updated successfully', 'success')
      setEditUser(null)
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Update failed', 'error')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleDeleteUser = async (u) => {
    if (u.id === currentAdmin?.id) {
      onToast('Cannot delete your own active admin account', 'error')
      return
    }
    if (!window.confirm(`Delete user "${u.name}" (${u.email})? This removes their orders and wallet.`)) return
    try {
      await adminApi.deleteUser(u.id)
      onToast(`User ${u.email} deleted`, 'success')
      if (detailData?.user?.id === u.id) setDetailData(null)
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Failed to delete user', 'error')
    }
  }

  const handleWalletAdjust = async (e) => {
    e.preventDefault()
    if (!detailData?.user?.id) return
    setAdjusting(true)
    try {
      await adminApi.adjustUserWallet(detailData.user.id, {
        txn_type: walletForm.txn_type,
        amount: Number(walletForm.amount),
        label: walletForm.label,
      })
      onToast('User wallet updated', 'success')
      setWalletForm({ ...walletForm, amount: '' })
      await openUserDetail(detailData.user.id)
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Wallet update failed', 'error')
    } finally {
      setAdjusting(false)
    }
  }

  const handleCoinsAdjust = async (e) => {
    e.preventDefault()
    if (!detailData?.user?.id) return
    setAdjusting(true)
    try {
      await adminApi.adjustUserCoins(detailData.user.id, {
        txn_type: coinForm.txn_type,
        coins: Number(coinForm.coins),
        label: coinForm.label,
      })
      onToast('User Royal Coins updated', 'success')
      setCoinForm({ ...coinForm, coins: '' })
      await openUserDetail(detailData.user.id)
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Coins update failed', 'error')
    } finally {
      setAdjusting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <Users className="w-4 h-4 text-indigo-600" />
            <span>Total Users</span>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{stats.total}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <UserCheck className="w-4 h-4 text-emerald-600" />
            <span>Active Users</span>
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">{stats.active}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <UserX className="w-4 h-4 text-rose-600" />
            <span>Inactive Users</span>
          </div>
          <p className="text-2xl font-extrabold text-rose-700 mt-1 tabular-nums">{stats.inactive}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <Wallet className="w-4 h-4 text-violet-600" />
            <span>Total Wallets</span>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {formatINR(stats.walletSum)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm col-span-2 lg:col-span-1">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <Coins className="w-4 h-4 text-amber-600" />
            <span>Total Royal Coins</span>
          </div>
          <p className="text-2xl font-extrabold text-amber-700 mt-1 tabular-nums">
            {stats.coinSum.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, mobile, city..."
            className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'All Users' },
            { id: 'active', label: 'Active' },
            { id: 'inactive', label: 'Inactive' },
            { id: 'admin', label: 'Admins' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-3">Role &amp; Status</th>
                <th className="py-3 px-3">Wallet &amp; Coins</th>
                <th className="py-3 px-3">Orders &amp; Spent</th>
                <th className="py-3 px-3">Designs / Reviews</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No users found.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                          {u.avatar_initials || 'RR'}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{u.name}</p>
                          <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                          <p className="text-[10px] text-slate-400">
                            {u.mobile || 'No phone'} • {u.city || '—'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            u.role === 'admin'
                              ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          <Shield className="w-2.5 h-2.5" />
                          {u.role}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Suspended'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="font-extrabold text-slate-900 tabular-nums">
                        {formatINR(u.wallet_balance || 0)}
                      </p>
                      <p className="text-[11px] font-semibold text-amber-700 tabular-nums">
                        {Number(u.coin_balance || 0).toLocaleString('en-IN')} Coins
                      </p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="font-bold text-slate-900">{u.orders_count || 0} orders</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {formatINR(u.total_spent || 0)}
                      </p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                      <p>{u.designs_count || 0} designs</p>
                      <p>{u.reviews_count || 0} reviews</p>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openUserDetail(u.id)}
                          title="Wallets, Coins, Transactions & Audits"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 text-[11px] font-bold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditUser({ ...u })}
                          title="Edit User"
                          className="p-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={u.id === currentAdmin?.id}
                          onClick={() => handleDeleteUser(u)}
                          title="Delete User"
                          className="p-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer disabled:opacity-40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit User Modal */}
      {editUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Edit User Profile</h3>
              <button
                type="button"
                onClick={() => setEditUser(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editUser.name || ''}
                  onChange={(e) => setEditUser({ ...editUser, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={editUser.email || ''}
                  onChange={(e) => setEditUser({ ...editUser, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mobile</label>
                  <input
                    type="text"
                    value={editUser.mobile || ''}
                    onChange={(e) => setEditUser({ ...editUser, mobile: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={editUser.city || ''}
                    onChange={(e) => setEditUser({ ...editUser, city: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Role</label>
                  <select
                    value={editUser.role || 'user'}
                    onChange={(e) => setEditUser({ ...editUser, role: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  >
                    <option value="user">Customer (user)</option>
                    <option value="admin">Administrator (admin)</option>
                  </select>
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editUser.is_active)}
                      onChange={(e) => setEditUser({ ...editUser, is_active: e.target.checked })}
                      className="w-4 h-4 accent-indigo-600"
                    />
                    <span>Account Active</span>
                  </label>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditUser(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  {savingEdit ? 'Saving...' : 'Update User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User Detail / Wallet / Coins / Audits Modal */}
      {(detailLoading || detailData) && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            {detailLoading && !detailData ? (
              <div className="p-12 text-center text-sm text-slate-500">Loading user profile...</div>
            ) : (
              <>
                <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {detailData.user.name} — Wallet, Coins, Orders &amp; Audits
                    </h3>
                    <p className="text-xs text-slate-500">
                      {detailData.user.email} • {detailData.user.mobile || 'No phone'} • Referral:{' '}
                      <span className="font-bold text-indigo-700">{detailData.user.referral_code}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailData(null)}
                    className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6 space-y-5">
                  {/* Wallet + Coins Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-5">
                      <p className="text-xs uppercase tracking-wider text-indigo-200 font-bold">
                        Royal Wallet Balance
                      </p>
                      <p className="text-3xl font-extrabold mt-1 tabular-nums">
                        {formatINR(detailData.wallet.balance)}
                      </p>
                      <form onSubmit={handleWalletAdjust} className="mt-4 flex flex-wrap gap-2">
                        <select
                          value={walletForm.txn_type}
                          onChange={(e) => setWalletForm({ ...walletForm, txn_type: e.target.value })}
                          className="rounded-lg bg-white/10 border border-white/20 px-2.5 py-1.5 text-xs font-bold text-white"
                        >
                          <option value="CREDIT" className="text-slate-900">CREDIT (+₹)</option>
                          <option value="DEBIT" className="text-slate-900">DEBIT (−₹)</option>
                        </select>
                        <input
                          type="number"
                          min="1"
                          required
                          value={walletForm.amount}
                          onChange={(e) => setWalletForm({ ...walletForm, amount: e.target.value })}
                          placeholder="Amount ₹"
                          className="w-24 rounded-lg bg-white/10 border border-white/20 px-2.5 py-1.5 text-xs text-white placeholder:text-white/60"
                        />
                        <input
                          type="text"
                          required
                          value={walletForm.label}
                          onChange={(e) => setWalletForm({ ...walletForm, label: e.target.value })}
                          placeholder="Reason"
                          className="flex-1 min-w-[120px] rounded-lg bg-white/10 border border-white/20 px-2.5 py-1.5 text-xs text-white placeholder:text-white/60"
                        />
                        <button
                          type="submit"
                          disabled={adjusting}
                          className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                        >
                          Apply
                        </button>
                      </form>
                    </div>

                    <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 p-5">
                      <p className="text-xs uppercase tracking-wider text-amber-800 font-bold">
                        Royal Coins Balance
                      </p>
                      <p className="text-3xl font-extrabold text-amber-950 mt-1 tabular-nums">
                        {Number(detailData.wallet.coin_balance || 0).toLocaleString('en-IN')} Coins
                      </p>
                      <form onSubmit={handleCoinsAdjust} className="mt-4 flex flex-wrap gap-2">
                        <select
                          value={coinForm.txn_type}
                          onChange={(e) => setCoinForm({ ...coinForm, txn_type: e.target.value })}
                          className="rounded-lg bg-white border border-amber-300 px-2.5 py-1.5 text-xs font-bold text-slate-900"
                        >
                          <option value="EARN">ADD (+)</option>
                          <option value="SPEND">DEDUCT (−)</option>
                        </select>
                        <input
                          type="number"
                          min="1"
                          required
                          value={coinForm.coins}
                          onChange={(e) => setCoinForm({ ...coinForm, coins: e.target.value })}
                          placeholder="Coins"
                          className="w-24 rounded-lg bg-white border border-amber-300 px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          required
                          value={coinForm.label}
                          onChange={(e) => setCoinForm({ ...coinForm, label: e.target.value })}
                          placeholder="Reason"
                          className="flex-1 min-w-[120px] rounded-lg bg-white border border-amber-300 px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="submit"
                          disabled={adjusting}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Apply
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Sub-tabs */}
                  <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
                    {[
                      {
                        id: 'wallet',
                        label: `Wallet & Coin Txns (${
                          detailData.wallet.wallet_transactions.length +
                          detailData.wallet.coin_transactions.length
                        })`,
                      },
                      { id: 'orders', label: `Orders (${detailData.orders.length})` },
                      { id: 'designs', label: `Designs (${detailData.designs.length})` },
                      { id: 'audits', label: `User Audits (${detailData.audits.length})` },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setDetailSubTab(t.id)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                          detailSubTab === t.id
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {detailSubTab === 'wallet' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <h4 className="text-xs font-extrabold text-slate-700 uppercase">Wallet Transactions</h4>
                        {detailData.wallet.wallet_transactions.length === 0 ? (
                          <p className="text-xs text-slate-500">No wallet transactions.</p>
                        ) : (
                          detailData.wallet.wallet_transactions.map((wt) => (
                            <div
                              key={wt.id}
                              className="rounded-xl border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs"
                            >
                              <div>
                                <p className="font-bold text-slate-900">{wt.label}</p>
                                <p className="text-[11px] text-slate-400">{formatDateTime(wt.created_at)}</p>
                              </div>
                              <span
                                className={`font-extrabold tabular-nums ${
                                  wt.type === 'CREDIT' ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                              >
                                {wt.type === 'CREDIT' ? '+' : '−'}
                                {formatINR(wt.amount)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="space-y-2">
                        <h4 className="text-xs font-extrabold text-slate-700 uppercase">Coin Transactions</h4>
                        {detailData.wallet.coin_transactions.length === 0 ? (
                          <p className="text-xs text-slate-500">No coin transactions.</p>
                        ) : (
                          detailData.wallet.coin_transactions.map((ct) => (
                            <div
                              key={ct.id}
                              className="rounded-xl border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs"
                            >
                              <div>
                                <p className="font-bold text-slate-900">{ct.label}</p>
                                <p className="text-[11px] text-slate-400">{formatDateTime(ct.created_at)}</p>
                              </div>
                              <span
                                className={`font-extrabold tabular-nums ${
                                  ct.type === 'EARN' ? 'text-amber-700' : 'text-rose-600'
                                }`}
                              >
                                {ct.type === 'EARN' ? '+' : '−'}
                                {ct.coins} coins
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {detailSubTab === 'orders' && (
                    <div className="space-y-2.5">
                      {detailData.orders.length === 0 ? (
                        <p className="text-xs text-slate-500">No orders placed by this user.</p>
                      ) : (
                        detailData.orders.map((o) => (
                          <div
                            key={o.id}
                            className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <p className="font-bold text-slate-900">{o.order_number}</p>
                              <p className="text-[11px] text-slate-500">
                                {o.items?.length || 0} items • {o.payment_method} ({o.payment_status})
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-extrabold text-slate-900">{formatINR(o.total_amount)}</p>
                              <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                {o.status}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {detailSubTab === 'designs' && (
                    <div className="space-y-2.5">
                      {detailData.designs.length === 0 ? (
                        <p className="text-xs text-slate-500">No custom designs uploaded by this user.</p>
                      ) : (
                        detailData.designs.map((d) => (
                          <div
                            key={d.id}
                            className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-3">
                              {d.preview_url && (
                                <img
                                  src={resolveAssetUrl(d.preview_url)}
                                  alt={d.file_name || 'Design'}
                                  className="w-10 h-10 rounded-lg object-contain border border-slate-200"
                                />
                              )}
                              <div>
                                <p className="font-bold text-slate-900">
                                  {d.product_name || d.category} ({d.quantity} qty)
                                </p>
                                <p className="text-[11px] text-slate-500">{d.file_name || 'No file'}</p>
                              </div>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 text-[11px] font-bold">
                              {d.status}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {detailSubTab === 'audits' && (
                    <div className="space-y-2">
                      {detailData.audits.length === 0 ? (
                        <p className="text-xs text-slate-500">No audit trail entries recorded yet.</p>
                      ) : (
                        detailData.audits.map((a) => (
                          <div
                            key={a.id}
                            className="rounded-xl border border-slate-200 px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
                          >
                            <div className="flex items-start gap-2.5">
                              <History className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                              <div>
                                <p className="font-bold text-slate-900">
                                  {a.action} <span className="text-slate-400 font-normal">• {a.entity_type}</span>
                                </p>
                                <p className="text-slate-600">{a.summary}</p>
                                <p className="text-[10px] text-slate-400 mt-0.5">By {a.actor_name}</p>
                              </div>
                            </div>
                            <span className="text-[11px] text-slate-400 shrink-0">
                              {formatDateTime(a.created_at)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
