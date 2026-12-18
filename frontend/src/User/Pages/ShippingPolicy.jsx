export default function ShippingPolicy() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-sm space-y-5">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Shipping &amp; Delivery Policy</h1>
          <p className="text-xs text-slate-500 mt-1">
            Last Updated: December 2026 • RdsRoyal Retail (Kanpur, Uttar Pradesh)
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">1. Delivery Coverage &amp; Timelines</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            We deliver across India from our Kanpur hub. Orders within Kanpur typically arrive next day, across Uttar Pradesh in 2–3 business days, and Pan-India metro &amp; major cities in 3–5 business days.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">2. Shipping Charges &amp; Free Delivery</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Orders of ₹999 or more qualify for free express shipping. For orders below ₹999, a standard flat shipping fee of ₹79 applies. Cash on Delivery is available at zero extra handling charge.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">3. Order Tracking</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Once your order is packed and dispatched, you can check live status updates anytime using the{' '}
            <span className="font-semibold">Track Order</span> page with your order ID.
          </p>
        </section>
      </div>
    </div>
  )
}
