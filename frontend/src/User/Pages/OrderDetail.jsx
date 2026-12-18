import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useStore } from '../Context/storeCtx'
import { formatINR } from '../Services/Api'
import { ORDER_TIMELINE_STEPS } from '../Services/businessLogic'

export default function OrderDetail() {
  const { orderId } = useParams()
  const [searchParams] = useSearchParams()
  const isConfirmed = searchParams.get('confirmed') === '1'
  const { orders, advanceOrderStatus, cancelOrder } = useStore()

  const order = orders.find((o) => o.id === orderId)

  if (!order) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-sm">
        <h1 className="text-xl font-extrabold text-slate-900">Order Not Found</h1>
        <p className="text-sm text-slate-500 mt-1 mb-5">
          We couldn&rsquo;t locate order {orderId} in this account.
        </p>
        <Link to="/account/orders" className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold">
          Back to Orders
        </Link>
      </div>
    )
  }

  const currentStepIdx = ORDER_TIMELINE_STEPS.findIndex((s) => s.key === order.status)

  return (
    <div className="space-y-6">
      {isConfirmed && (
        <div className="rounded-3xl bg-gradient-to-r from-emerald-600 to-teal-600 p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-100">
              Order Confirmed!
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold mt-0.5">
              Thank you! Order {order.id} is confirmed.
            </h1>
            <p className="text-xs text-emerald-50 mt-1">
              {order.paymentMethod === 'COD'
                ? `Pay ${formatINR(order.pricing.netPayable)} via Cash or UPI QR when your package arrives.`
                : 'Payment verified. Your order is being packed at our Kanpur hub.'}
            </p>
          </div>
          <Link
            to="/products"
            className="px-4 py-2 rounded-xl bg-white text-emerald-900 text-xs font-extrabold self-start sm:self-center"
          >
            Continue Shopping
          </Link>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <Link to="/account/orders" className="text-xs font-bold text-indigo-600 hover:underline">
              ← Back to My Orders
            </Link>
            <h2 className="text-2xl font-extrabold text-slate-900 mt-1">Order {order.id}</h2>
            <p className="text-xs text-slate-500">
              Placed on {new Date(order.createdAt).toLocaleString('en-IN')} • Estimated Delivery:{' '}
              <strong>{order.estimatedDelivery}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {order.status !== 'DELIVERED' && order.status !== 'CANCELLED' && (
              <>
                <button
                  type="button"
                  onClick={() => advanceOrderStatus(order.id)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
                >
                  Simulate Next Delivery Stage →
                </button>
                <button
                  type="button"
                  onClick={() => cancelOrder(order.id)}
                  className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50 cursor-pointer"
                >
                  Cancel Order
                </button>
              </>
            )}
          </div>
        </div>

        {/* Shipment Timeline */}
        {order.status === 'CANCELLED' ? (
          <div className="my-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm font-bold text-rose-700">
            This order was cancelled. Any wallet or online payment has been refunded to your Royal Wallet.
          </div>
        ) : (
          <div className="my-6 grid grid-cols-1 sm:grid-cols-5 gap-3">
            {ORDER_TIMELINE_STEPS.map((step, idx) => {
              const completed = idx <= currentStepIdx
              return (
                <div
                  key={step.key}
                  className={`p-3.5 rounded-2xl border ${
                    completed
                      ? 'bg-emerald-50/70 border-emerald-300'
                      : 'bg-slate-50 border-slate-200 opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center ${
                        completed ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'
                      }`}
                    >
                      {completed ? '✓' : idx + 1}
                    </span>
                  </div>
                  <p className="text-xs font-extrabold text-slate-900">{step.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{step.subtitle}</p>
                </div>
              )
            })}
          </div>
        )}

        {/* Items & Invoice */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-slate-100">
          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Items Ordered</h3>
            {order.items.map((item) => (
              <div
                key={`${item.id}-${item.variant}`}
                className="flex items-center gap-4 p-3 rounded-2xl border border-slate-200"
              >
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-14 h-14 object-contain bg-slate-50 rounded-xl p-1"
                />
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/products/${item.id}`}
                    className="text-sm font-bold text-slate-900 hover:text-indigo-700 line-clamp-1"
                  >
                    {item.title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    Option: {item.variant} • Qty: {item.qty}
                  </p>
                </div>
                <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                  {formatINR(item.price * item.qty)}
                </p>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <h3 className="text-sm font-extrabold text-slate-900 mb-2">Delivery &amp; Payment</h3>
              <p className="font-bold text-slate-900">{order.address?.fullName}</p>
              <p className="text-slate-600">{order.address?.line1}</p>
              <p className="text-slate-600">
                {order.address?.city}, {order.address?.state} — {order.address?.pincode}
              </p>
              <p className="text-slate-700 font-semibold pt-1">
                Payment: {order.paymentMethod} ({order.paymentStatus})
              </p>
              {order.notes && <p className="text-indigo-700">Note: {order.notes}</p>}
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <h3 className="text-sm font-extrabold text-slate-900 mb-2">Invoice Breakdown</h3>
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(order.pricing.subtotal)}</span>
              </div>
              {order.pricing.couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon ({order.couponCode})</span>
                  <span className="tabular-nums">−{formatINR(order.pricing.couponDiscount)}</span>
                </div>
              )}
              {order.pricing.walletUsed > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Wallet Applied</span>
                  <span className="tabular-nums">−{formatINR(order.pricing.walletUsed)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span>{order.pricing.shippingFee === 0 ? 'FREE' : formatINR(order.pricing.shippingFee)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-extrabold text-slate-900">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(order.pricing.netPayable)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
