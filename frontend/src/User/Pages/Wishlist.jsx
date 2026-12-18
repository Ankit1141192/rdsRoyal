import { Link } from 'react-router-dom'
import { useStore } from '../Context/storeCtx'
import ProductCard from '../Components/ProductCard'

export default function Wishlist() {
  const { user, wishlist, openAuthModal } = useStore()

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 shadow-sm">
          <p className="text-4xl mb-3">❤️</p>
          <h1 className="text-2xl font-extrabold text-slate-900">Sign in to view Favorites</h1>
          <p className="text-sm text-slate-600 mt-2 mb-6">
            Save products you love and move them to cart anytime.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('Sign in to view your saved favorites.')}
            className="px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Saved Favorites ({wishlist.length})
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Items saved to your RdsRoyal account in local storage.
          </p>
        </div>
        <Link
          to="/products"
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
        >
          Browse More
        </Link>
      </div>

      {wishlist.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-sm">
          <p className="text-3xl mb-2">💝</p>
          <h2 className="text-lg font-bold text-slate-900">No favorites saved yet</h2>
          <p className="text-sm text-slate-500 mt-1 mb-5">
            Tap the heart icon on any product to save it here.
          </p>
          <Link
            to="/products"
            className="inline-block px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            Discover Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {wishlist.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      )}
    </div>
  )
}
