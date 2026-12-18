export default function CancellationPolicy() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-sm space-y-5">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">
            Cancellation, Return &amp; Refund Policy
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Last Updated: December 2026 • RdsRoyal Retail (Kanpur, Uttar Pradesh)
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">1. Order Cancellation</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            You can cancel any standard order anytime before it is shipped from our Kanpur fulfillment hub from your{' '}
            <span className="font-semibold">My Orders</span> page. Once cancelled, any prepaid or wallet balance used is refunded immediately.
          </p>
        </section>

        <section id="returns" className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">2. 7-Day Easy Returns &amp; Exchanges</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            If you receive a damaged, defective, or incorrect item, or if a standard apparel size does not fit, you may request a free return or replacement within 7 days of delivery. Items should be unused with original tags and packaging intact.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">3. Custom-Printed Orders</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Custom-printed products and engraved items are made specifically from your uploaded design after you approve the digital preview. If there is a printing error or transit damage, we replace the order at zero extra cost.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">4. Refund Timeline</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Approved refunds are credited to your Royal Wallet instantly or returned to your original UPI/card payment method within 3–5 business days. For help, write to{' '}
            <span className="font-semibold">info@rdsroyal.in</span>.
          </p>
        </section>
      </div>
    </div>
  )
}
