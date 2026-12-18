import { Link } from 'react-router-dom'
import { useStore } from '../Context/storeCtx'
import { formatINR } from '../Services/Api'

export default function Dashboard() {
  const { user, orders, wishlist, wallet, cartPricing } = useStore()

  const activeOrders = orders.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED')
  const totalSaved = orders.reduce((sum, o) => sum + (o.pricing?.totalSavings || 0), 0)

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Welcome back, {user.name.split(' ')[0]} 👋
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Here&rsquo;s a live summary of your orders, saved favorites, and Royal Wallet rewards.
          </p>
        </div>
        <Link
          to="/products"
          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold transition self-start"
        >
          Continue Shopping →
        </Link>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/account/orders"
          className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-indigo-300 transition shadow-sm"
        >
          <p className="text-xs font-bold text-slate-500 uppercase">Total Orders</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{orders.length}</p>
          <p className="text-xs text-indigo-600 font-semibold mt-1">
            {activeOrders.length} active shipments
          </p>
        </Link>

        <Link
          to="/account/wallet"
          className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-emerald-300 transition shadow-sm"
        >
          <p className="text-xs font-bold text-slate-500 uppercase">Royal Wallet</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {formatINR(wallet.balance)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Redeemable on COD</p>
        </Link>

        <Link
          to="/account/wishlist"
          className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-rose-300 transition shadow-sm"
        >
          <p className="text-xs font-bold text-slate-500 uppercase">Favorites</p>
          <p className="text-2xl font-extrabold text-rose-600 mt-1 tabular-nums">{wishlist.length}</p>
          <p className="text-xs text-slate-500 mt-1">Saved products</p>
        </Link>

        <Link
          to="/cart"
          className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-amber-300 transition shadow-sm"
        >
          <p className="text-xs font-bold text-slate-500 uppercase">Cart / Savings</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {cartPricing.itemCount} items
          </p>
          <p className="text-xs text-amber-700 font-semibold mt-1">
            Saved {formatINR(totalSaved)} so far
          </p>
        </Link>
      </div>

      {/* Recent Orders */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-extrabold text-slate-900">Recent Orders</h2>
          <Link to="/account/orders" className="text-xs font-bold text-indigo-600 hover:underline">
            View all →
          </Link>
        </div>

        {orders.length === 0 ? (
          <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <p className="text-sm font-semibold text-slate-700">No orders placed yet</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Place your first order using Cash on Delivery or Royal Wallet.
            </p>
            <Link
              to="/products"
              className="inline-block px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              Browse Catalog
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.slice(0, 4).map((order) => (
              <Link
                key={order.id}
                to={`/account/orders/${order.id}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 hover:bg-slate-50 transition"
              >
                <div>
                  <p className="text-sm font-extrabold text-slate-900">{order.id}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {order.items.length} item(s) • {order.paymentMethod} • ETA {order.estimatedDelivery}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                    {order.status.replace(/_/g, ' ')}
                  </span>
                  <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                    {formatINR(order.pricing.netPayable)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
