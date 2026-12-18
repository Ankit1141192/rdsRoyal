import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ImagePlus, Palette, Trash2 } from 'lucide-react'
import { useStore } from '../Context/storeCtx'
import { fetchProductById, formatINR, uploadProductDesign } from '../Services/Api'
import { checkPincodeServiceability } from '../Services/businessLogic'
import ProductCard from '../Components/ProductCard'

function ProductDetailsInner({ id }) {
  const navigate = useNavigate()
  const {
    user,
    products,
    addToCart,
    toggleWishlist,
    isInWishlist,
    reviews,
    loadProductReviews,
    addProductReview,
    addToast,
  } = useStore()

  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeImage, setActiveImage] = useState('')
  const [selectedVariant, setSelectedVariant] = useState('')
  const [qty, setQty] = useState(1)
  const [activeTab, setActiveTab] = useState('description')
  const [pincode, setPincode] = useState('208001')
  const [pinResult, setPinResult] = useState(() => checkPincodeServiceability('208001'))
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewText, setReviewText] = useState('')

  // Product Design Upload state (only shown when product.allow_design_upload === true)
  const [customFile, setCustomFile] = useState(null)
  const [customPlacement, setCustomPlacement] = useState('')
  const [engravingText, setEngravingText] = useState('')
  const [customNotes, setCustomNotes] = useState('')
  const [uploadingDesign, setUploadingDesign] = useState(false)
  const [uploadedDesignInfo, setUploadedDesignInfo] = useState(null)

  useEffect(() => {
    let active = true
    fetchProductById(id)
      .then((item) => {
        if (!active) return
        setProduct(item)
        setActiveImage(item?.image || item?.images?.[0] || '')
        setSelectedVariant(item?.variants?.[0] || 'Standard')
        const placements = item?.customization_options?.placements
        if (Array.isArray(placements) && placements.length > 0) {
          setCustomPlacement(placements[0])
        }
        if (item?.id) loadProductReviews(item.id)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, loadProductReviews])

  const related = useMemo(() => {
    if (!product) return []
    return products
      .filter((p) => p.id !== product.id && p.category === product.category)
      .slice(0, 5)
  }, [products, product])

  const productReviews = useMemo(() => {
    if (!product) return []
    return reviews[product.id] || []
  }, [reviews, product])

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 animate-pulse">
          <div className="h-[460px] rounded-3xl bg-white border border-slate-200" />
          <div className="space-y-4">
            <div className="h-5 w-32 bg-slate-200 rounded" />
            <div className="h-9 w-3/4 bg-slate-200 rounded" />
            <div className="h-24 w-full bg-slate-200 rounded-2xl" />
            <div className="h-12 w-1/2 bg-slate-200 rounded-xl" />
          </div>
        </div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold text-slate-900">Product Not Found</h1>
        <p className="text-sm text-slate-600 mt-2 mb-6">
          This item may have been moved or removed from our catalog.
        </p>
        <Link
          to="/products"
          className="px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-indigo-700 transition"
        >
          Back to Catalog
        </Link>
      </div>
    )
  }

  const liked = isInWishlist(product.id)

  const handleBuyNow = () => {
    const added = addToCart(product, qty, selectedVariant, false)
    if (added) {
      navigate('/checkout')
    }
  }

  const handleCheckPincode = (e) => {
    e.preventDefault()
    setPinResult(checkPincodeServiceability(pincode))
  }

  const handleReviewSubmit = (e) => {
    e.preventDefault()
    if (!reviewText.trim()) return
    addProductReview(product.id, { rating: reviewRating, comment: reviewText })
    setReviewText('')
  }

  const handleDesignFileSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      addToast('Please upload a design file under 5 MB.', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setCustomFile({
        name: file.name,
        sizeKB: Math.max(1, Math.round(file.size / 1024)),
        dataUrl: typeof reader.result === 'string' ? reader.result : '',
      })
      setUploadedDesignInfo(null)
    }
    reader.readAsDataURL(file)
  }

  const handleUploadProductDesign = async () => {
    if (!customFile) {
      addToast('Select a design image or logo file first.', 'error')
      return
    }
    setUploadingDesign(true)
    try {
      const res = await uploadProductDesign(product.id, {
        file_name: customFile.name,
        file_data_base64: customFile.dataUrl,
        engraving_text: engravingText || null,
        placement: customPlacement || null,
        notes: customNotes || '',
        quantity: qty,
        name: user?.name || 'Storefront Customer',
        email: user?.email || 'customer@rdsroyal.in',
      })
      setUploadedDesignInfo(res?.data || { file_name: customFile.name })
      addToast('Custom design uploaded & saved for this product!', 'success')
    } catch (err) {
      addToast(err.message || 'Design saved locally for your order.', 'info')
      setUploadedDesignInfo({ file_name: customFile.name })
    } finally {
      setUploadingDesign(false)
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-8">
      <div className="mb-4 sm:mb-6">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/products'))}
          aria-label="Go back"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-700 hover:text-slate-950 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10">
        <div className="lg:col-span-5 flex flex-col gap-3 sm:gap-4">
          <div className="relative h-64 sm:h-[440px] rounded-2xl bg-slate-50 border border-slate-100 p-5 sm:p-8 flex items-center justify-center overflow-hidden group">
            <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-bold shadow">
              Save {product.discountPercent}%
            </span>
            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              aria-label="Toggle favorite"
              className={`absolute top-4 right-4 w-10 h-10 rounded-full border shadow-sm flex items-center justify-center transition cursor-pointer ${
                liked
                  ? 'bg-rose-50 border-rose-200 text-rose-600'
                  : 'bg-white border-slate-200 text-slate-400 hover:text-rose-500'
              }`}
            >
              ♥
            </button>
            <img
              src={activeImage || product.image}
              alt={product.title}
              className="max-h-full max-w-full object-contain group-hover:scale-108 transition-transform duration-500"
            />
          </div>
          {Array.isArray(product.images) && product.images.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {product.images.map((imgUrl) => (
                <button
                  key={imgUrl}
                  type="button"
                  onClick={() => setActiveImage(imgUrl)}
                  className={`w-14 h-14 rounded-xl border p-1 bg-white shrink-0 cursor-pointer transition ${
                    (activeImage || product.image) === imgUrl
                      ? 'border-indigo-600 ring-2 ring-indigo-200'
                      : 'border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <img src={imgUrl} alt="" className="w-full h-full object-contain rounded-lg" />
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-3 gap-3 text-center text-[11px] font-semibold text-slate-600">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 py-2.5 px-2">
              ✓ 100% Authentic
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 py-2.5 px-2">
              💵 Cash on Delivery
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 py-2.5 px-2">
              ↺ 7-Day Easy Return
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                {product.brand}
              </span>
              <span className="text-slate-400">SKU: {product.sku}</span>
              <span className="ml-auto inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                ● In Stock ({product.stock} units)
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-3 leading-tight">
              {product.title}
            </h1>

            <div className="mt-3 flex items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-bold border border-amber-200">
                ★ {Number(product.rating?.rate || 4.4).toFixed(1)}
              </span>
              <span className="text-slate-500">
                {(product.rating?.count || 0) + productReviews.length} verified ratings
              </span>
            </div>

            <div className="mt-5 p-4 rounded-2xl bg-slate-50 border border-slate-200/90">
              <div className="flex items-baseline gap-3 flex-wrap">
                <span className="text-3xl font-extrabold text-slate-900 tabular-nums">
                  {formatINR(product.price)}
                </span>
                <span className="text-base text-slate-400 line-through tabular-nums">
                  {formatINR(product.mrp)}
                </span>
                <span className="text-sm font-bold text-emerald-700">
                  You save {formatINR(product.mrp - product.price)} ({product.discountPercent}% OFF)
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Inclusive of all taxes (GST). Apply coupon{' '}
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText('ROYAL10').catch(() => {})
                    addToast('Coupon ROYAL10 copied for 10% extra off!', 'info')
                  }}
                  className="font-bold text-indigo-700 underline cursor-pointer"
                >
                  ROYAL10
                </button>{' '}
                at checkout for extra savings.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Select Option
                </p>
                <div className="flex flex-wrap gap-2">
                  {(product.variants || ['Standard']).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setSelectedVariant(v)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        selectedVariant === v
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Quantity
                </p>
                <div className="inline-flex items-center border border-slate-300 rounded-xl bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 text-base font-bold text-slate-700 hover:bg-slate-100 rounded-l-xl cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-12 text-center text-sm font-bold tabular-nums">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(product.stock || 15, q + 1))}
                    className="w-10 h-10 text-base font-bold text-slate-700 hover:bg-slate-100 rounded-r-xl cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-slate-200 p-4">
              <form onSubmit={handleCheckPincode} className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-700 mr-1">📍 Delivery &amp; COD:</span>
                <input
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="Enter 6-digit pincode"
                  className="w-36 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 transition cursor-pointer"
                >
                  Check
                </button>
              </form>
              {pinResult && (
                <p
                  className={`mt-2 text-xs font-medium ${
                    pinResult.valid ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {pinResult.valid
                    ? `✓ ${pinResult.cityHint}: ${pinResult.deliveryDays} • Cash on Delivery Available (₹0 fee)`
                    : pinResult.message}
                </p>
              )}
            </div>

            {product.allow_design_upload ? (
              <div className="mt-5 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
                      <Palette className="w-4 h-4 text-indigo-600" />
                      <span>Upload Your Custom Design / Logo</span>
                    </p>
                    <p className="text-[11px] text-indigo-900/80 mt-0.5">
                      {product.design_instructions ||
                        'Upload your artwork or brand logo to customize this product.'}
                    </p>
                  </div>
                  {Number(product.customization_price || 0) > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold shrink-0">
                      +{formatINR(product.customization_price)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {Array.isArray(product.customization_options?.placements) &&
                    product.customization_options.placements.length > 0 && (
                      <select
                        value={customPlacement}
                        onChange={(e) => setCustomPlacement(e.target.value)}
                        className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold"
                      >
                        {product.customization_options.placements.map((pl) => (
                          <option key={pl} value={pl}>
                            Placement: {pl}
                          </option>
                        ))}
                      </select>
                    )}

                  {product.customization_options?.allow_engraving_text !== false && (
                    <input
                      type="text"
                      value={engravingText}
                      onChange={(e) => setEngravingText(e.target.value)}
                      placeholder="Custom engraving / monogram text (optional)"
                      className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs"
                    />
                  )}
                </div>

                {customFile ? (
                  <div className="rounded-xl border border-indigo-200 bg-white p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {customFile.dataUrl?.startsWith('data:image/') && (
                        <img
                          src={customFile.dataUrl}
                          alt={customFile.name}
                          className="w-10 h-10 rounded-lg object-contain border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{customFile.name}</p>
                        <p className="text-[10px] text-slate-500">{customFile.sizeKB} KB</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {uploadedDesignInfo ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Uploaded
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={uploadingDesign}
                          onClick={handleUploadProductDesign}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          {uploadingDesign ? 'Uploading...' : 'Upload Design'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setCustomFile(null)
                          setUploadedDesignInfo(null)
                        }}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-indigo-300 bg-white/80 hover:bg-white py-3 px-4 text-xs font-bold text-indigo-800 cursor-pointer transition">
                    <ImagePlus className="w-4 h-4 text-indigo-600" />
                    <span>Choose Artwork / Logo File (PNG, JPG, SVG, PDF)</span>
                    <input
                      type="file"
                      accept="image/*,.pdf,.svg"
                      onChange={handleDesignFileSelect}
                      className="sr-only"
                    />
                  </label>
                )}

                <input
                  type="text"
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder="Optional design notes (colors, sizing, alignment)..."
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs"
                />
              </div>
            ) : (
              <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2 text-[11px] text-slate-500">
                Ready-to-ship standard product (custom design upload is not enabled for this item).
              </div>
            )}
          </div>

          <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => addToCart(product, qty, selectedVariant, true)}
              className="py-3.5 px-6 rounded-2xl border-2 border-slate-900 bg-white hover:bg-slate-50 text-slate-900 font-bold text-sm transition cursor-pointer"
            >
              🛒 Add to Cart
            </button>
            <button
              type="button"
              onClick={handleBuyNow}
              className="py-3.5 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold text-sm shadow-lg shadow-indigo-500/20 transition cursor-pointer"
            >
              ⚡ Buy Now (Cash on Delivery)
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm">
        <div className="flex gap-6 border-b border-slate-200 pb-3 text-sm font-bold">
          {[
            { id: 'description', label: 'Description' },
            { id: 'specs', label: 'Specifications' },
            { id: 'reviews', label: `Reviews (${productReviews.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 -mb-3.5 border-b-2 transition cursor-pointer ${
                activeTab === tab.id
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="pt-6 text-sm text-slate-700 leading-relaxed">
          {activeTab === 'description' && (
            <div className="space-y-3 max-w-3xl">
              <p>{product.description}</p>
              <p className="text-slate-500">
                Dispatched from RdsRoyal Fulfillment Hub (Kanpur, UP) with tamper-evident royal packaging and full Cash on Delivery support.
              </p>
            </div>
          )}

          {activeTab === 'specs' && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <dt className="text-xs text-slate-500">Brand</dt>
                <dd className="font-bold text-slate-900">{product.brand}</dd>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <dt className="text-xs text-slate-500">Category</dt>
                <dd className="font-bold text-slate-900 capitalize">{product.category}</dd>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <dt className="text-xs text-slate-500">SKU Code</dt>
                <dd className="font-bold text-slate-900">{product.sku}</dd>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <dt className="text-xs text-slate-500">Payment Support</dt>
                <dd className="font-bold text-emerald-700">Cash on Delivery, Wallet, UPI &amp; Cards</dd>
              </div>
            </dl>
          )}

          {activeTab === 'reviews' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-4">
                {productReviews.length === 0 ? (
                  <p className="text-slate-500">No customer reviews yet. Be the first to review this product!</p>
                ) : (
                  productReviews.map((r) => (
                    <div key={r.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{r.author}</span>
                        <span className="text-xs font-bold text-amber-600">{'★'.repeat(r.rating)}</span>
                      </div>
                      <p className="text-slate-700 mt-1.5">{r.comment}</p>
                      <p className="text-[11px] text-slate-400 mt-1">{r.date}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleReviewSubmit} className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 h-fit">
                <h3 className="font-bold text-slate-900">Write a Review</h3>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Rating</label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    <option value={5}>5 ★ — Excellent</option>
                    <option value={4}>4 ★ — Very Good</option>
                    <option value={3}>3 ★ — Good</option>
                    <option value={2}>2 ★ — Fair</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Your Review</label>
                  <textarea
                    rows={3}
                    required
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="Share quality, fit, or delivery feedback..."
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-indigo-700 transition cursor-pointer"
                >
                  Publish Review
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-extrabold text-slate-900 mb-5">Similar Products You May Like</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export default function ProductDetails() {
  const { id } = useParams()
  return <ProductDetailsInner key={id} id={id} />
}
