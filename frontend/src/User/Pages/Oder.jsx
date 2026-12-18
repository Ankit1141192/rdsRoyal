import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../Context/storeCtx'
import { formatINR } from '../Services/Api'

export default function Oder() {
  const { orders, cancelOrder } = useStore()
  const [filter, setFilter] = useState('ALL')

  const filtered = orders.filter((o) => {
    if (filter === 'ALL') return true
    if (filter === 'ACTIVE') return o.status !== 'DELIVERED' && o.status !== 'CANCELLED'
    return o.status === filter
  })

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Orders</h1>
          <p className="text-xs text-slate-500 mt-1">
            Track shipments, inspect Cash on Delivery invoices, or cancel active orders.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['ALL', 'ACTIVE', 'DELIVERED', 'CANCELLED'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                filter === tab
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-sm">
          <p className="text-3xl mb-2">📦</p>
          <h2 className="text-lg font-bold text-slate-900">No orders in this view</h2>
          <p className="text-sm text-slate-500 mt-1 mb-5">
            Explore our latest collections and enjoy free Cash on Delivery.
          </p>
          <Link
            to="/products"
            className="inline-block px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => (
            <div
              key={order.id}
              className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-sm font-extrabold text-slate-900">{order.id}</p>
                  <p className="text-xs text-slate-500">
                    Placed {new Date(order.createdAt).toLocaleDateString('en-IN')} • {order.paymentMethod} ({order.paymentStatus})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                      order.status === 'CANCELLED'
                        ? 'bg-rose-50 text-rose-700'
                        : order.status === 'DELIVERED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-indigo-50 text-indigo-700'
                    }`}
                  >
                    {order.status.replace(/_/g, ' ')}
                  </span>
                  <span className="text-base font-extrabold text-slate-900 tabular-nums">
                    {formatINR(order.pricing.netPayable)}
                  </span>
                </div>
              </div>

              <div className="py-4 flex flex-wrap gap-3">
                {order.items.map((item) => (
                  <div
                    key={`${item.id}-${item.variant}`}
                    className="flex items-center gap-2.5 bg-slate-50 border border-slate-100 rounded-xl p-2 pr-3"
                  >
                    <img src={item.image} alt="" className="w-10 h-10 object-contain bg-white rounded p-0.5" />
                    <div className="text-xs">
                      <p className="font-semibold text-slate-900 max-w-[180px] truncate">{item.title}</p>
                      <p className="text-slate-500">
                        {item.variant} × {item.qty}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500">
                  Delivering to: <strong>{order.address?.city}</strong> ({order.address?.pincode})
                </span>
                <div className="flex items-center gap-2">
                  {order.status !== 'DELIVERED' && order.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      onClick={() => cancelOrder(order.id)}
                      className="px-3.5 py-1.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50 cursor-pointer"
                    >
                      Cancel Order
                    </button>
                  )}
                  <Link
                    to={`/account/orders/${order.id}`}
                    className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-indigo-700 transition"
                  >
                    Order Details &amp; Track →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
