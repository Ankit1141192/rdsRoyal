import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  CreditCard,
  MapPin,
  Package,
  Search,
  Truck,
  X,
} from 'lucide-react'
import { adminApi, formatDateTime, formatINR, resolveAssetUrl } from '../services/adminApi'

const ORDER_STATUSES = ['PLACED', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']

export default function OrdersTab({ orders, partners, onRefresh, onToast }) {
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [trackData, setTrackData] = useState(null)
  const [paymentModal, setPaymentModal] = useState(null)
  const [savingPay, setSavingPay] = useState(false)

  const filtered = useMemo(() => {
    return (orders || []).filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        return (
          (o.order_number || '').toLowerCase().includes(q) ||
          (o.user_name || '').toLowerCase().includes(q) ||
          (o.user_email || '').toLowerCase().includes(q) ||
          (o.address?.city || '').toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [orders, statusFilter, search])

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await adminApi.updateOrderStatus(orderId, newStatus)
      onToast(`Order status updated to ${newStatus}`, 'success')
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Status update failed', 'error')
    }
  }

  const handleAssignPartner = async (orderId, partnerIdRaw) => {
    try {
      const pid = partnerIdRaw ? Number(partnerIdRaw) : null
      await adminApi.assignOrderPartner(orderId, pid)
      onToast(pid ? 'Delivery partner assigned' : 'Delivery partner unassigned', 'success')
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Assignment failed', 'error')
    }
  }

  const openTrackModal = async (orderId) => {
    try {
      const res = await adminApi.trackOrder(orderId)
      setTrackData(res?.data || null)
    } catch (err) {
      onToast(err.message || 'Failed to load tracking timeline', 'error')
    }
  }

  const handleManualPaymentUpdate = async (e) => {
    e.preventDefault()
    if (!paymentModal) return
    setSavingPay(true)
    try {
      await adminApi.updatePaymentStatus(paymentModal.payment_id, {
        status: paymentModal.status,
        gateway_reference: paymentModal.gateway_reference || null,
        note: paymentModal.note || null,
      })
      onToast(`Payment updated to ${paymentModal.status}`, 'success')
      setPaymentModal(null)
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Payment update failed', 'error')
    } finally {
      setSavingPay(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order number, customer, city..."
            className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['ALL', ...ORDER_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
            No orders match your filter.
          </div>
        ) : (
          filtered.map((o) => {
            const primaryPayment = o.payments?.[0]
            return (
              <div
                key={o.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900">{o.order_number}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-bold">
                        {o.status.replace(/_/g, ' ')}
                      </span>
                      <span className="text-xs text-slate-500">{formatDateTime(o.created_at)}</span>
                    </div>
                    <p className="text-xs text-slate-700 mt-1">
                      <strong>{o.user_name || o.address?.full_name || 'Customer'}</strong> ({o.user_email || '—'}) •{' '}
                      <MapPin className="w-3 h-3 inline text-rose-500" /> {o.address?.city},{' '}
                      {o.address?.pincode}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openTrackModal(o.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
                    >
                      <Package className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Track Status</span>
                    </button>

                    <select
                      value={o.status}
                      onChange={(e) => handleStatusChange(o.id, e.target.value)}
                      className="rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-900 cursor-pointer"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          Status: {st.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Items + Payment + Delivery Partner */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-slate-100">
                  <div className="lg:col-span-6 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Items ({o.items?.length || 0})
                    </p>
                    <div className="space-y-1.5">
                      {(o.items || []).map((it) => (
                        <div key={it.id} className="flex items-center gap-2.5 text-xs">
                          <img
                            src={resolveAssetUrl(it.image)}
                            alt={it.title}
                            className="w-8 h-8 rounded-lg object-contain bg-slate-50 border border-slate-200 p-0.5 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-slate-900 truncate">{it.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {it.variant} × {it.quantity}
                            </p>
                          </div>
                          <span className="font-bold text-slate-900 tabular-nums">
                            {formatINR(it.price * it.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-3 rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Payment &amp; Total</span>
                    </p>
                    <p className="text-base font-extrabold text-slate-900 tabular-nums">
                      {formatINR(o.total_amount)}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {o.payment_method} • <strong>{o.payment_status}</strong>
                    </p>
                    {primaryPayment && (
                      <div className="pt-1">
                        <p className="text-[10px] text-slate-500 truncate">
                          Txn: {primaryPayment.transaction_id} ({primaryPayment.status})
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setPaymentModal({
                              payment_id: primaryPayment.payment_id,
                              transaction_id: primaryPayment.transaction_id,
                              order_number: o.order_number,
                              status: primaryPayment.status,
                              gateway_reference: '',
                              note: 'Manual admin payment verification',
                            })
                          }
                          className="mt-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Update Payment Status
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-3 rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-amber-600" />
                      <span>Delivery Partner</span>
                    </p>
                    <select
                      value={o.delivery_partner_id || ''}
                      onChange={(e) => handleAssignPartner(o.id, e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="">Unassigned</option>
                      {(partners || []).map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {pt.name} ({pt.status})
                        </option>
                      ))}
                    </select>
                    {o.delivery_partner && (
                      <p className="text-[11px] text-slate-600">
                        {o.delivery_partner.phone} • {o.delivery_partner.vehicle_type}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Track Order Modal */}
      {trackData && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Order Tracking — {trackData.order_number}
                </h3>
                <p className="text-xs text-slate-500">
                  ETA: {trackData.estimated_delivery} • {trackData.payment_status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrackData(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-3">
                {(trackData.timeline || []).map((step) => (
                  <div key={step.key} className="flex items-start gap-3">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        step.completed
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-400 border border-slate-300'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <p
                        className={`text-xs font-extrabold ${
                          step.current ? 'text-indigo-700' : 'text-slate-900'
                        }`}
                      >
                        {step.label}
                      </p>
                      <p className="text-[11px] text-slate-500">{step.subtitle}</p>
                    </div>
                  </div>
                ))}
              </div>
              {trackData.delivery_partner && (
                <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-xs">
                  <p className="font-bold text-indigo-950">
                    Assigned Partner: {trackData.delivery_partner.name}
                  </p>
                  <p className="text-indigo-800">
                    {trackData.delivery_partner.phone} • {trackData.delivery_partner.vehicle_type} (
                    {trackData.delivery_partner.hub_city})
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manual Payment Status Update Modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Manual Payment Verification</h3>
                <p className="text-xs text-slate-500">
                  {paymentModal.order_number} • {paymentModal.transaction_id}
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
            <form onSubmit={handleManualPaymentUpdate} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Payment Status</label>
                <select
                  value={paymentModal.status}
                  onChange={(e) => setPaymentModal({ ...paymentModal, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold"
                >
                  <option value="SUCCESS">SUCCESS (Mark Paid &amp; Sign Receipt)</option>
                  <option value="PENDING">PENDING</option>
                  <option value="INITIATED">INITIATED</option>
                  <option value="FAILED">FAILED</option>
                  <option value="REFUNDED">REFUNDED</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Gateway / UTR Reference (Optional)
                </label>
                <input
                  type="text"
                  value={paymentModal.gateway_reference}
                  onChange={(e) =>
                    setPaymentModal({ ...paymentModal, gateway_reference: e.target.value })
                  }
                  placeholder="e.g. UTR412890123"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Admin Audit Note</label>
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
                  {savingPay ? 'Updating...' : 'Update Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
