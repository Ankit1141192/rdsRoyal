import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SlidersHorizontal, X } from 'lucide-react'
import ProductCard from '../Components/ProductCard'
import { useStore } from '../Context/storeCtx'
import { filterProductsByCategory, formatINR, STORE_CATEGORIES } from '../Services/Api'

export default function Product() {
  const { products, productsLoading } = useStore()
  const [searchParams, setSearchParams] = useSearchParams()

  const activeCategory = (searchParams.get('category') || 'all').toLowerCase()
  const initialQuery = searchParams.get('q') || ''

  const initialSort = searchParams.get('sort') || 'featured'

  const [query, setQuery] = useState(initialQuery)
  const [maxPrice, setMaxPrice] = useState(30000)
  const [minRating, setMinRating] = useState(0)
  const [minDiscount, setMinDiscount] = useState(0)
  const [sortBy, setSortBy] = useState(initialSort)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const setCategory = (slug) => {
    const next = new URLSearchParams(searchParams)
    if (slug === 'all') next.delete('category')
    else next.set('category', slug)
    setSearchParams(next)
  }

  const filteredProducts = useMemo(() => {
    let list = filterProductsByCategory(products, activeCategory)

    const q = (searchParams.get('q') || query).trim().toLowerCase()
    if (q) {
      list = list.filter((p) =>
        `${p.title} ${p.description} ${p.category} ${p.brand}`.toLowerCase().includes(q)
      )
    }

    list = list.filter(
      (p) =>
        p.price <= maxPrice &&
        Number(p.rating?.rate || 0) >= minRating &&
        (p.discountPercent || 0) >= minDiscount
    )

    const sorted = [...list]
    if (sortBy === 'newest') sorted.sort((a, b) => Number(Boolean(b.isNewArrival)) - Number(Boolean(a.isNewArrival)))
    else if (sortBy === 'price-asc') sorted.sort((a, b) => a.price - b.price)
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.price - a.price)
    else if (sortBy === 'rating') sorted.sort((a, b) => (b.rating?.rate || 0) - (a.rating?.rate || 0))
    else if (sortBy === 'discount') sorted.sort((a, b) => (b.discountPercent || 0) - (a.discountPercent || 0))

    return sorted
  }, [products, activeCategory, searchParams, query, maxPrice, minRating, minDiscount, sortBy])

  const resetFilters = () => {
    setQuery('')
    setMaxPrice(30000)
    setMinRating(0)
    setMinDiscount(0)
    setSortBy('featured')
    setSearchParams({})
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900">
            {STORE_CATEGORIES.find((c) => c.slug === activeCategory)?.label || 'All'} Products
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Showing <span className="font-bold text-slate-900">{filteredProducts.length}</span> items • Free delivery above ₹999 • Cash on Delivery available
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              const next = new URLSearchParams(searchParams)
              if (e.target.value.trim()) next.set('q', e.target.value)
              else next.delete('q')
              setSearchParams(next, { replace: true })
            }}
            placeholder="Filter by keyword..."
            className="w-full sm:w-64 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              aria-expanded={mobileFiltersOpen}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 cursor-pointer"
            >
              {mobileFiltersOpen ? <X className="w-3.5 h-3.5" /> : <SlidersHorizontal className="w-3.5 h-3.5" />}
              <span>Filters</span>
            </button>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort products"
              className="flex-1 sm:flex-initial rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="featured">Sort: Featured</option>
              <option value="newest">Newest Arrivals</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
              <option value="discount">Biggest Discount</option>
            </select>
          </div>
        </div>
      </div>

      {/* Mobile Quick Category Strip */}
      <div className="lg:hidden mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 touch-pan-x">
        {STORE_CATEGORIES.map((c) => (
          <button
            key={`mob-${c.slug}`}
            type="button"
            onClick={() => setCategory(c.slug)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
              activeCategory === c.slug
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Main Grid */}
      <div className="mt-4 lg:mt-8 grid grid-cols-1 lg:grid-cols-4 gap-5 lg:gap-8">
        {/* Sidebar Filters */}
        <aside className={`lg:col-span-1 space-y-6 ${mobileFiltersOpen ? 'block' : 'hidden lg:block'}`}>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-6 sticky top-28">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                Filters
              </h2>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                Reset all
              </button>
            </div>

            {/* Category */}
            <div>
              <h3 className="text-xs font-bold text-slate-700 uppercase mb-2.5">Category</h3>
              <div className="space-y-1.5">
                {STORE_CATEGORIES.map((c) => (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => setCategory(c.slug)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      activeCategory === c.slug
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{c.label}</span>
                    {activeCategory === c.slug && <span>✓</span>}
                  </button>
                ))}
              </div>
            </div>

            {/* Max Price */}
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-2">
                <span>MAX PRICE</span>
                <span className="text-indigo-700 tabular-nums">{formatINR(maxPrice)}</span>
              </div>
              <input
                type="range"
                min={500}
                max={30000}
                step={500}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            {/* Minimum Rating */}
            <div>
              <h3 className="text-xs font-bold text-slate-700 uppercase mb-2">Customer Rating</h3>
              <div className="flex flex-wrap gap-2">
                {[0, 3.5, 4, 4.5].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setMinRating(r)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      minRating === r
                        ? 'bg-amber-50 border-amber-400 text-amber-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {r === 0 ? 'Any' : `${r}★ & up`}
                  </button>
                ))}
              </div>
            </div>

            {/* Minimum Discount */}
            <div>
              <h3 className="text-xs font-bold text-slate-700 uppercase mb-2">Discount</h3>
              <div className="flex flex-wrap gap-2">
                {[0, 20, 30, 35].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setMinDiscount(d)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      minDiscount === d
                        ? 'bg-rose-50 border-rose-400 text-rose-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {d === 0 ? 'All' : `${d}%+ OFF`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-3">
          {productsLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-60 sm:h-72 rounded-xl sm:rounded-2xl bg-white border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
              <p className="text-3xl mb-2">🔍</p>
              <h2 className="text-lg font-bold text-slate-900">No matching products found</h2>
              <p className="text-sm text-slate-500 mt-1 mb-5">
                Try clearing filters or exploring another category.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-700 transition cursor-pointer"
              >
                Show All Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
