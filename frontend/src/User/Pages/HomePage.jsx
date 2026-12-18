import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, PackageCheck, RotateCcw, ShieldCheck, Star, Truck, Upload, Wallet } from 'lucide-react'
import Carousel from '../Components/Carousel'
import CategoryCircle from '../Components/CategoryCircle'
import ProductCard from '../Components/ProductCard'
import { useStore } from '../Context/storeCtx'
import { filterProductsByCategory, STORE_CATEGORIES } from '../Services/Api'

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Choose Products',
    description: 'Pick apparel, watches, 5G mobiles, stationery, jewellery, or gift hampers from our catalog.',
    Icon: PackageCheck,
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  },
  {
    step: '02',
    title: 'Upload Your Design',
    description: 'Upload your logo, photo, or engraving text and review a digital mockup within 24 hours.',
    Icon: Upload,
    badge: 'bg-purple-50 text-purple-700 border-purple-200/80',
  },
  {
    step: '03',
    title: 'Delivered to Your Location',
    description: 'Quality-checked printing & express doorstep delivery from our Kanpur hub across India.',
    Icon: MapPin,
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
]

const TRUST_PILLARS = [
  {
    title: 'Quality Checked',
    description: 'Every product is carefully checked for finish and durability before packing.',
    Icon: ShieldCheck,
    accent: 'text-emerald-700 bg-emerald-50 border-emerald-200/80',
  },
  {
    title: 'Fast India Delivery',
    description: 'Quick dispatch from our Kanpur hub with live tracking to your doorstep.',
    Icon: Truck,
    accent: 'text-sky-700 bg-sky-50 border-sky-200/80',
  },
  {
    title: 'Pay Online or on Delivery',
    description: 'Safe checkout with UPI, cards, wallet, or Cash on Delivery at zero extra fee.',
    Icon: Wallet,
    accent: 'text-amber-700 bg-amber-50 border-amber-200/80',
  },
  {
    title: '7-Day Easy Returns',
    description: 'Simple cancellation and doorstep pickup with fast refunds if you need help.',
    Icon: RotateCcw,
    accent: 'text-indigo-700 bg-indigo-50 border-indigo-200/80',
  },
]

const INITIAL_PRODUCT_COUNT = 16

export default function HomePage() {
  const { products, productsLoading } = useStore()
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [visibleCount, setVisibleCount] = useState(INITIAL_PRODUCT_COUNT)

  const filteredProducts = useMemo(
    () => filterProductsByCategory(products, selectedCategory),
    [products, selectedCategory]
  )

  const displayedProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  )

  const hasMoreProducts = filteredProducts.length > displayedProducts.length

  const galleryProducts = useMemo(() => products.slice(0, 6), [products])

  const newArrivalProducts = useMemo(() => {
    const marked = products.filter((p) => p.isNewArrival)
    if (marked.length >= 6) return marked.slice(0, 6)
    const rest = products.filter((p) => !p.isNewArrival).slice(-(6 - marked.length))
    return [...marked, ...rest]
  }, [products])

  const handleCategorySelect = (slug) => {
    setSelectedCategory(slug)
    setVisibleCount(INITIAL_PRODUCT_COUNT)
  }

  return (
    <div className="bg-slate-50">
      {/* Hero Wireframe Zone: Animated Carousel + Category Circles */}
      <section className="bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-5 pb-3 sm:pb-6">
          <Carousel />
          <div className="mt-1 sm:mt-2">
            <CategoryCircle
              activeCategory={selectedCategory}
              onSelectCategory={handleCategorySelect}
            />
          </div>
        </div>
      </section>

      {/* Curated + FakeStore Live Product Showcase */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-12">
        <div className="flex items-center justify-between gap-3 mb-4 sm:mb-7">
          <h1 className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
            {selectedCategory === 'all'
              ? 'Trending Across RdsRoyal'
              : `${STORE_CATEGORIES.find((c) => c.slug === selectedCategory)?.label || 'Featured'} Collection`}
          </h1>
          <Link
            to={selectedCategory === 'all' ? '/products' : `/products?category=${selectedCategory}`}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-5 sm:py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold transition whitespace-nowrap"
          >
            <span>Explore Products</span>
            <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </Link>
        </div>

        {productsLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-4">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="h-60 sm:h-72 rounded-xl sm:rounded-2xl bg-white border border-slate-200 p-2.5 sm:p-3 animate-pulse flex flex-col justify-between"
              >
                <div className="h-28 sm:h-36 bg-slate-100 rounded-xl" />
                <div className="space-y-2">
                  <div className="h-2.5 w-14 bg-slate-100 rounded" />
                  <div className="h-3 w-full bg-slate-100 rounded" />
                  <div className="h-3 w-2/3 bg-slate-100 rounded" />
                  <div className="h-6 sm:h-7 w-full bg-slate-100 rounded-lg sm:rounded-xl mt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-4">
              {displayedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {hasMoreProducts && (
              <div className="mt-5 sm:mt-7 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 10)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-800 text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
                >
                  <span>Show More Products ({filteredProducts.length - displayedProducts.length} more)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* New Arrivals Section */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 pb-8 sm:pb-12">
        <div className="flex items-center justify-between gap-3 mb-4 sm:mb-6">
          <div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] sm:text-[11px] font-bold border border-indigo-100">
              ✨ JUST IN
            </span>
            <h2 className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-slate-900 mt-1 tracking-tight">
              New Arrivals
            </h2>
          </div>
          <Link
            to="/products?sort=newest"
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-800 text-xs font-bold transition whitespace-nowrap"
          >
            <span>View All</span>
            <span className="hidden sm:inline">New Arrivals</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {productsLoading ? (
          <div className="grid grid-flow-col auto-cols-[46%] sm:auto-cols-[31%] md:auto-cols-[24%] lg:auto-cols-[calc(20%-13px)] gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="h-60 sm:h-72 rounded-xl sm:rounded-2xl bg-white border border-slate-200 p-2.5 sm:p-3 animate-pulse flex flex-col justify-between"
              >
                <div className="h-28 sm:h-36 bg-slate-100 rounded-xl" />
                <div className="space-y-2">
                  <div className="h-2.5 w-14 bg-slate-100 rounded" />
                  <div className="h-3 w-full bg-slate-100 rounded" />
                  <div className="h-6 sm:h-7 w-full bg-slate-100 rounded-lg sm:rounded-xl mt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-flow-col auto-cols-[46%] sm:auto-cols-[31%] md:auto-cols-[24%] lg:auto-cols-[calc(20%-13px)] gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1 touch-pan-x">
            {newArrivalProducts.map((product) => (
              <ProductCard key={`new-${product.id}`} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Searching by You (Image-Only Row) */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 pb-8 sm:pb-12">
        <div className="flex items-center justify-between gap-3 mb-4 sm:mb-6">
          <div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] sm:text-[11px] font-bold border border-amber-200/80">
              Suggested by RdsRoyal
            </span>
            <h2 className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-slate-900 mt-1 tracking-tight">
              Searching by You
            </h2>
          </div>
          <Link
            to="/products"
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-800 text-xs font-bold transition whitespace-nowrap"
          >
            <span>Explore Products</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {productsLoading ? (
          <div className="grid grid-flow-col auto-cols-[42%] sm:auto-cols-[31%] md:auto-cols-[24%] lg:auto-cols-[calc(20%-13px)] gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-square rounded-xl sm:rounded-2xl bg-white border border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-flow-col auto-cols-[42%] sm:auto-cols-[31%] md:auto-cols-[24%] lg:auto-cols-[calc(20%-13px)] gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1 touch-pan-x">
            {galleryProducts.map((product) => (
              <Link
                key={`gallery-${product.id}`}
                to={`/products/${product.id}`}
                aria-label={product.title}
                className="group relative aspect-square rounded-xl sm:rounded-2xl border border-slate-200/90 bg-gradient-to-b from-slate-50 to-white p-3 sm:p-4 flex items-center justify-center overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300"
              >
                <img
                  src={product.image}
                  alt={product.title}
                  loading="lazy"
                  className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* How RdsRoyal Works: Choose Products -> Upload Design -> Delivered to Your Location */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 pb-8 sm:pb-12">
        <div className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 p-4 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-2.5 sm:gap-3 mb-5 sm:mb-6">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] sm:text-xs font-bold border border-indigo-100">
                Simple 3-Step Process
              </span>
              <h2 className="text-base sm:text-2xl lg:text-3xl font-extrabold text-slate-900 mt-1.5 tracking-tight leading-snug">
                How RdsRoyal Works
              </h2>
            </div>
            <Link
              to="/custom-design"
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-[11px] sm:text-xs font-bold transition whitespace-nowrap"
            >
              <span>Upload Design</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-0 md:gap-5">
            {HOW_IT_WORKS_STEPS.map((item, idx) => {
              const Icon = item.Icon
              const isLast = idx === HOW_IT_WORKS_STEPS.length - 1
              return (
                <div
                  key={item.step}
                  className="relative flex md:flex-col md:justify-between gap-3.5 md:gap-0 md:rounded-2xl md:bg-slate-50/80 md:border md:border-slate-200/80 md:p-5 md:hover:border-indigo-200 md:hover:bg-white transition"
                >
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="md:hidden absolute left-[19px] top-11 bottom-1 w-0.5 bg-gradient-to-b from-slate-200 to-slate-100"
                    />
                  )}

                  <div className="shrink-0 flex md:items-center md:justify-between md:gap-2">
                    <span
                      className={`relative z-10 w-10 h-10 rounded-xl border inline-flex items-center justify-center ${item.badge}`}
                    >
                      <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                    </span>
                    <span className="hidden md:inline text-xs font-extrabold tracking-widest text-slate-400">
                      STEP {item.step}
                    </span>
                  </div>

                  <div className={`flex-1 min-w-0 ${isLast ? 'pb-0' : 'pb-4'} md:pb-0 md:mt-4`}>
                    <div className="flex items-center gap-2">
                      <span className="md:hidden text-[10px] font-extrabold tracking-wider uppercase text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded shrink-0">
                        Step {item.step}
                      </span>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Why Choose RdsRoyal Section */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 pb-8 sm:pb-12">
        <div className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 p-4 sm:p-8 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5 mb-5 sm:mb-7">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] sm:text-xs font-bold border border-emerald-200/80">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Trusted by 15,000+ Shoppers Across India</span>
              </span>
              <h2 className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-slate-900 mt-2 tracking-tight">
                Why Choose RdsRoyal
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
                Quality products, clear pricing, and dependable delivery straight to your location.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2.5 sm:gap-3 shrink-0">
              <div className="rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200/90 px-3 sm:px-4 py-2 sm:py-2.5 text-center">
                <p className="text-base sm:text-xl font-extrabold text-slate-900 tabular-nums">99.2%</p>
                <p className="text-[10px] sm:text-[11px] text-slate-500 font-semibold">On-Time Delivery</p>
              </div>
              <div className="rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200/90 px-3 sm:px-4 py-2 sm:py-2.5 text-center">
                <p className="inline-flex items-center gap-1 text-base sm:text-xl font-extrabold text-slate-900 tabular-nums">
                  <span>4.8</span>
                  <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-amber-400 text-amber-500" />
                </p>
                <p className="text-[10px] sm:text-[11px] text-slate-500 font-semibold">Verified Rating</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {TRUST_PILLARS.map((pillar) => {
              const Icon = pillar.Icon
              return (
                <div
                  key={pillar.title}
                  className="rounded-xl sm:rounded-2xl bg-slate-50/80 border border-slate-200/80 p-3.5 sm:p-5 hover:bg-white hover:border-indigo-200 hover:shadow-sm transition"
                >
                  <span
                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl border inline-flex items-center justify-center ${pillar.accent}`}
                  >
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </span>
                  <h3 className="text-xs sm:text-base font-bold text-slate-900 mt-2.5 sm:mt-3.5">
                    {pillar.title}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-600 mt-1 leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Custom Design & Gift Orders Section */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 pb-6 sm:pb-8">
        <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-indigo-50 via-white to-purple-50 border border-indigo-100 p-4 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center shadow-sm">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-600/10 text-indigo-700 text-[11px] sm:text-xs font-bold border border-indigo-200/80">
              <Upload className="w-3.5 h-3.5" />
              <span>Custom Design Studio</span>
            </span>
            <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 mt-2.5 sm:mt-3 leading-tight">
              Print Your Own Logo, Name, or Photo on Any Product
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-2 sm:mt-3 leading-relaxed">
              Need custom T-shirts, name-printed pens, watches, or gift boxes for your team, wedding, or family event? Just upload your design, review a free preview before we print, and get fast doorstep delivery.
            </p>
            <div className="mt-4 sm:mt-6 flex flex-wrap gap-2.5 sm:gap-3">
              <Link
                to="/custom-design"
                className="inline-flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-sm transition"
              >
                <span>Upload Your Design</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Link>
              <Link
                to="/contact"
                className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-xs sm:text-sm font-semibold transition"
              >
                Contact Support
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-2.5 sm:gap-4">
            <div className="rounded-xl sm:rounded-2xl bg-white border border-slate-200/90 p-3.5 sm:p-5 shadow-xs">
              <p className="text-lg sm:text-2xl font-extrabold text-indigo-700">24 Hours</p>
              <p className="text-[11px] sm:text-xs font-bold text-slate-900 mt-1">Free Design Preview</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 leading-snug">
                See how your product looks before printing
              </p>
            </div>
            <div className="rounded-xl sm:rounded-2xl bg-white border border-slate-200/90 p-3.5 sm:p-5 shadow-xs">
              <p className="text-lg sm:text-2xl font-extrabold text-emerald-700">Easy Pay</p>
              <p className="text-[11px] sm:text-xs font-bold text-slate-900 mt-1">Pay Online or on Delivery</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 leading-snug">
                UPI, cards, and Cash on Delivery available
              </p>
            </div>
            <div className="rounded-xl sm:rounded-2xl bg-white border border-slate-200/90 p-3.5 sm:p-5 shadow-xs">
              <p className="text-lg sm:text-2xl font-extrabold text-rose-600">500+</p>
              <p className="text-[11px] sm:text-xs font-bold text-slate-900 mt-1">Happy Teams &amp; Events</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 leading-snug">
                Bulk &amp; single custom orders across India
              </p>
            </div>
            <div className="rounded-xl sm:rounded-2xl bg-white border border-slate-200/90 p-3.5 sm:p-5 shadow-xs">
              <p className="inline-flex items-center gap-1 text-lg sm:text-2xl font-extrabold text-amber-600">
                <span>4.8</span>
                <Star className="w-4 h-4 sm:w-5 sm:h-5 fill-amber-400 text-amber-500" />
              </p>
              <p className="text-[11px] sm:text-xs font-bold text-slate-900 mt-1">Quality Checked</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 leading-snug">
                Checked carefully before we ship to you
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
