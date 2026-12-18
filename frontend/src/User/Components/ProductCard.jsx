import { Link } from 'react-router-dom'
import { Heart, ShoppingCart, Star } from 'lucide-react'
import { useStore } from '../Context/storeCtx'
import { formatINR } from '../Services/Api'

export default function ProductCard({ product }) {
  const { addToCart, toggleWishlist, isInWishlist } = useStore()
  const liked = isInWishlist(product.id)

  return (
    <article className="group relative bg-white rounded-xl sm:rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-xl sm:hover:-translate-y-0.5 transition-all duration-300 flex flex-col overflow-hidden">
      {/* Top badges */}
      <div className="absolute top-1.5 left-1.5 right-1.5 sm:top-2.5 sm:left-2.5 sm:right-2.5 z-10 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-1">
          <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-rose-600 text-white shadow-sm">
            {product.discountPercent}% OFF
          </span>
          {product.isNewArrival && (
            <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-indigo-600 text-white shadow-sm">
              NEW
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={liked ? 'Remove from favorites' : 'Save to favorites'}
          className={`pointer-events-auto w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center border shadow-sm transition cursor-pointer ${
            liked
              ? 'bg-rose-50 border-rose-200 text-rose-600 scale-105'
              : 'bg-white/90 border-slate-200 text-slate-400 hover:text-rose-500 hover:bg-white'
          }`}
        >
          <Heart className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${liked ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Image */}
      <Link
        to={`/products/${product.id}`}
        className="relative h-28 sm:h-40 bg-gradient-to-b from-slate-50 to-white p-2.5 sm:p-4 flex items-center justify-center overflow-hidden"
      >
        <img
          src={product.image}
          alt={product.title}
          loading="lazy"
          className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
        />
      </Link>

      {/* Body */}
      <div className="p-2 sm:p-3 pt-1.5 sm:pt-2 flex-1 flex flex-col justify-between border-t border-slate-100">
        <div>
          <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            <span className="truncate">{product.category}</span>
            <span className="shrink-0 inline-flex items-center gap-0.5 px-1 sm:px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200/70">
              <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" />
              <span>{Number(product.rating?.rate || 4.3).toFixed(1)}</span>
            </span>
          </div>

          <Link to={`/products/${product.id}`}>
            <h3 className="mt-1 text-[11px] sm:text-[13px] font-bold text-slate-900 line-clamp-2 group-hover:text-indigo-700 transition leading-snug min-h-[1.9rem] sm:min-h-[2.1rem]">
              {product.title}
            </h3>
          </Link>
        </div>

        <div className="mt-2 sm:mt-2.5 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1 sm:gap-1.5 flex-wrap min-w-0">
            <span className="text-xs sm:text-base font-extrabold text-slate-900 tabular-nums">
              {formatINR(product.price)}
            </span>
            <span className="text-[10px] sm:text-[11px] text-slate-400 line-through tabular-nums">
              {formatINR(product.mrp)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => addToCart(product, 1, product.variants?.[0], true)}
            aria-label={`Add ${product.title} to cart`}
            title="Add to Cart"
            className="shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-slate-900 hover:bg-indigo-700 text-white flex items-center justify-center shadow-xs transition cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>
    </article>
  )
}
