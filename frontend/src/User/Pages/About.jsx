import { Link } from 'react-router-dom'

export default function About() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Our Story</p>
        <h1 className="text-3xl font-extrabold text-slate-900 mt-1">
          About RdsRoyal — Crafted in Kanpur, Delivered Across India
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-4 leading-relaxed">
          RdsRoyal brings together everyday lifestyle essentials—apparel, watches, 5G mobiles, stationery, jewellery, and custom-printed gifts—under one reliable store with easy design uploads, clear pricing, and Cash on Delivery.
        </p>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
            <h2 className="font-extrabold text-slate-900">Kanpur Fulfillment Hub</h2>
            <p className="text-xs text-slate-600 mt-1">
              Careful quality checks &amp; fast delivery across Kanpur, Uttar Pradesh, and Pan-India.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
            <h2 className="font-extrabold text-slate-900">Upload Your Design</h2>
            <p className="text-xs text-slate-600 mt-1">
              Choose any product, upload your logo or artwork, and get a free preview before printing.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
            <h2 className="font-extrabold text-slate-900">Zero-Fee COD</h2>
            <p className="text-xs text-slate-600 mt-1">
              Shop with confidence and pay online or when your order reaches your doorstep.
            </p>
          </div>
        </div>

        <div className="mt-8">
          <Link
            to="/products"
            className="inline-block px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-indigo-700 transition"
          >
            Explore Catalog →
          </Link>
        </div>
      </div>
    </div>
  )
}
