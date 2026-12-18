import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center">
      <p className="text-5xl font-extrabold text-indigo-600">404</p>
      <h1 className="text-2xl font-extrabold text-slate-900 mt-3">Page Not Found</h1>
      <p className="text-sm text-slate-600 mt-2 mb-6">
        The route you visited doesn&rsquo;t exist. Head back to RdsRoyal home or browse our catalog.
      </p>
      <div className="flex justify-center gap-3">
        <Link to="/" className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold">
          Go Home
        </Link>
        <Link to="/products" className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm font-bold">
          Browse Products
        </Link>
      </div>
    </div>
  )
}
