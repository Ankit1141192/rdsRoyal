import {
  AlertTriangle,
  IndianRupee,
  Package,
  Palette,
  ShoppingBag,
  Star,
  Truck,
  Users,
} from 'lucide-react'
import { formatDateTime, formatINR, resolveAssetUrl } from '../services/adminApi'

const ORDER_STATUS_BADGES = {
  PLACED: 'bg-blue-50 text-blue-700 border-blue-200',
  PACKED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  SHIPPED: 'bg-amber-50 text-amber-800 border-amber-200',
  OUT_FOR_DELIVERY: 'bg-purple-50 text-purple-700 border-purple-200',
  DELIVERED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
}

export default function OverviewTab({ dashboard, products, onNavigate }) {
  const m = dashboard?.metrics || {}
  const ordersByStatus = dashboard?.orders_by_status || {}
  const topProducts = dashboard?.top_products || []
  const recentOrders = dashboard?.recent_orders || []

  const kpis = [
    {
      label: 'Total Revenue',
      value: formatINR(m.total_revenue || 0),
      sub: `${m.total_orders || 0} orders placed`,
      icon: IndianRupee,
      tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      onClick: () => onNavigate('transactions'),
    },
    {
      label: 'Total Sales (Units Sold)',
      value: Number(m.total_units_sold || 0).toLocaleString('en-IN'),
      sub: `${m.pending_payments || 0} pending payment checks`,
      icon: ShoppingBag,
      tone: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      onClick: () => onNavigate('orders'),
    },
    {
      label: 'Active Users / Total',
      value: `${m.active_users || 0} / ${m.total_users || 0}`,
      sub: `${m.inactive_users || 0} inactive accounts`,
      icon: Users,
      tone: 'bg-sky-50 text-sky-700 border-sky-200',
      onClick: () => onNavigate('users'),
    },
    {
      label: 'Whole Products',
      value: `${m.active_products || 0} / ${m.total_products || 0}`,
      sub: `${m.customizable_products || 0} support design upload`,
      icon: Package,
      tone: 'bg-violet-50 text-violet-700 border-violet-200',
      onClick: () => onNavigate('products'),
    },
    {
      label: 'Delivery Partners',
      value: `${m.active_delivery_partners || 0} / ${m.total_delivery_partners || 0}`,
      sub: 'Active fleet riders & hubs',
      icon: Truck,
      tone: 'bg-amber-50 text-amber-800 border-amber-200',
      onClick: () => onNavigate('partners'),
    },
    {
      label: 'Design & Moderation Queue',
      value: (m.pending_designs || 0) + (m.pending_reviews || 0),
      sub: `${m.pending_designs || 0} designs • ${m.pending_reviews || 0} reviews • ${m.open_low_stock_alerts || 0} low stock`,
      icon: Palette,
      tone: 'bg-rose-50 text-rose-700 border-rose-200',
      onClick: () => onNavigate('designs'),
    },
  ]

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((card) => {
          const Icon = card.icon
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="text-left bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-indigo-200 transition cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {card.label}
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
                    {card.value}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">{card.sub}</p>
                </div>
                <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${card.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* Order Status Breakdown + Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-extrabold text-slate-900">Orders Pipeline</h3>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
            >
              Manage Orders →
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {['PLACED', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].map((st) => (
              <div
                key={st}
                className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex items-center justify-between"
              >
                <span className="text-[11px] font-bold text-slate-600">{st.replace(/_/g, ' ')}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-extrabold border ${
                    ORDER_STATUS_BADGES[st] || 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {ordersByStatus[st] || 0}
                </span>
              </div>
            ))}
          </div>

          {Number(m.open_low_stock_alerts || 0) > 0 && (
            <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-amber-900 font-semibold">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{m.open_low_stock_alerts} product(s) currently below low-stock threshold.</span>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-extrabold text-slate-900">Top Selling Products</h3>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
            >
              View All Products →
            </button>
          </div>
          {topProducts.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No sales recorded yet. Orders placed on the storefront will appear here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {topProducts.map((tp, idx) => (
                <div
                  key={`${tp.product_id}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {tp.title}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-extrabold text-slate-900 tabular-nums">
                      {formatINR(tp.gross_sales)}
                    </p>
                    <p className="text-[11px] text-slate-500">{tp.units_sold} units sold</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Whole Products Snapshot in UI */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Whole Catalog Overview ({products.length} Products)
            </h3>
            <p className="text-xs text-slate-500">
              Live snapshot of pricing, stock, ratings, and design customization availability
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
          >
            Open Product CRUD
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {products.slice(0, 8).map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-200 p-3 flex items-center gap-3 bg-slate-50/60"
            >
              <img
                src={resolveAssetUrl(p.image)}
                alt={p.title}
                className="w-12 h-12 rounded-lg object-contain bg-white border border-slate-200 p-1 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 truncate">{p.title}</p>
                <div className="flex items-center gap-2 mt-0.5 text-[11px]">
                  <span className="font-extrabold text-indigo-700 tabular-nums">{formatINR(p.price)}</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-700 font-bold">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                    {Number(p.rating_avg || 0).toFixed(1)}
                  </span>
                  <span className="text-slate-500">Stock: {p.stock}</span>
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 font-semibold capitalize">
                    {p.category_name || 'General'}
                  </span>
                  {p.allow_design_upload && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold">
                      Design Upload
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-extrabold text-slate-900">Recent Orders</h3>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
          >
            View All Orders →
          </button>
        </div>

        {recentOrders.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">No recent orders yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 pr-4">Order</th>
                  <th className="py-2.5 pr-4">Customer</th>
                  <th className="py-2.5 pr-4">Total</th>
                  <th className="py-2.5 pr-4">Payment</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 pr-4 font-bold text-slate-900">{o.order_number}</td>
                    <td className="py-2.5 pr-4 text-slate-700">{o.user_name || o.address?.full_name || 'Customer'}</td>
                    <td className="py-2.5 pr-4 font-extrabold text-slate-900 tabular-nums">
                      {formatINR(o.total_amount)}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">
                      {o.payment_method} • {o.payment_status}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          ORDER_STATUS_BADGES[o.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-500">{formatDateTime(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
