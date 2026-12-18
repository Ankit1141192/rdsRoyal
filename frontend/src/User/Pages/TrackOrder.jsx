import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../Context/storeCtx'
import { ORDER_TIMELINE_STEPS } from '../Services/businessLogic'
import { formatINR } from '../Services/Api'

export default function TrackOrder() {
  const { orders, advanceOrderStatus } = useStore()
  const [queryId, setQueryId] = useState(orders[0]?.id || '')
  const [searchedId, setSearchedId] = useState(orders[0]?.id || '')

  const trackedOrder = orders.find(
    (o) => o.id.toLowerCase() === searchedId.trim().toLowerCase()
  )
  const stepIdx = trackedOrder
    ? ORDER_TIMELINE_STEPS.findIndex((s) => s.key === trackedOrder.status)
    : -1

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm">
        <h1 className="text-2xl font-extrabold text-slate-900">Track Your RdsRoyal Order</h1>
        <p className="text-sm text-slate-600 mt-1">
          Enter your Order ID (e.g. RDS-2026-XXXXXX) to check live shipment status from Kanpur Hub.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            setSearchedId(queryId)
          }}
          className="mt-5 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={queryId}
            onChange={(e) => setQueryId(e.target.value)}
            placeholder="Enter Order ID..."
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold uppercase"
          />
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-sm font-bold transition cursor-pointer"
          >
            Track Shipment
          </button>
        </form>

        {orders.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold">Recent Orders:</span>
            {orders.slice(0, 4).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setQueryId(o.id)
                  setSearchedId(o.id)
                }}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold hover:bg-indigo-100 cursor-pointer"
              >
                {o.id}
              </button>
            ))}
          </div>
        )}
      </div>

      {trackedOrder ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">{trackedOrder.id}</h2>
              <p className="text-xs text-slate-500">
                {trackedOrder.paymentMethod} • {formatINR(trackedOrder.pricing.netPayable)} • ETA{' '}
                {trackedOrder.estimatedDelivery}
              </p>
            </div>
            {trackedOrder.status !== 'DELIVERED' && trackedOrder.status !== 'CANCELLED' && (
              <button
                type="button"
                onClick={() => advanceOrderStatus(trackedOrder.id)}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
              >
                Advance Delivery Stage →
              </button>
            )}
          </div>

          <div className="space-y-3">
            {ORDER_TIMELINE_STEPS.map((step, i) => {
              const done = i <= stepIdx
              return (
                <div
                  key={step.key}
                  className={`flex items-center gap-4 p-4 rounded-2xl border ${
                    done
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-slate-50 border-slate-200 opacity-60'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      done ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'
                    }`}
                  >
                    {done ? '✓' : i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{step.label}</p>
                    <p className="text-xs text-slate-600">{step.subtitle}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center shadow-sm">
          <p className="text-sm text-slate-600">
            {orders.length === 0
              ? 'Place a Cash on Delivery order first to see live tracking here.'
              : 'Enter a valid Order ID above or click one of your recent orders.'}
          </p>
          <Link
            to="/products"
            className="inline-block mt-4 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            Explore Products
          </Link>
        </div>
      )}
    </div>
  )
}
