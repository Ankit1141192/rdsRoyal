import { useMemo, useState } from 'react'
import { CheckCircle2, ImagePlus, MapPin, PackageCheck, Trash2, Upload } from 'lucide-react'
import { useStore } from '../Context/storeCtx'
import { submitCustomDesignQuote } from '../Services/Api'
import { checkPincodeServiceability } from '../Services/businessLogic'

export default function CustomDesign() {
  const { products, addToast } = useStore()
  const [form, setForm] = useState({
    name: '',
    email: '',
    selectedProductId: '',
    category: 'Corporate Gift Hampers',
    quantity: '25',
    cityAddress: '',
    pincode: '208001',
    notes: '',
  })
  const [designFile, setDesignFile] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const customizableProducts = useMemo(
    () => (products || []).filter((p) => p.allow_design_upload !== false),
    [products]
  )

  const selectedProduct = useMemo(
    () => customizableProducts.find((p) => String(p.id) === String(form.selectedProductId)) || null,
    [customizableProducts, form.selectedProductId]
  )

  const pinResult = useMemo(
    () => (form.pincode.trim() ? checkPincodeServiceability(form.pincode) : null),
    [form.pincode]
  )

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      addToast('Please upload a design file under 10 MB.', 'error')
      return
    }
    const isImage = file.type.startsWith('image/')
    if (isImage) {
      const reader = new FileReader()
      reader.onload = () => {
        setDesignFile({
          name: file.name,
          sizeKB: Math.max(1, Math.round(file.size / 1024)),
          previewUrl: typeof reader.result === 'string' ? reader.result : '',
        })
      }
      reader.readAsDataURL(file)
    } else {
      setDesignFile({
        name: file.name,
        sizeKB: Math.max(1, Math.round(file.size / 1024)),
        previewUrl: '',
      })
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await submitCustomDesignQuote({
        product_id: form.selectedProductId ? Number(form.selectedProductId) : null,
        name: form.name,
        email: form.email,
        category: form.category,
        quantity: Number(form.quantity || 1),
        city_address: form.cityAddress,
        pincode: form.pincode,
        notes: form.notes,
        file_name: designFile?.name || null,
        file_size_kb: designFile?.sizeKB || null,
        file_data_base64: designFile?.previewUrl || null,
      })
    } catch {
      // Fallback to local storage when backend is offline
    }
    try {
      const existing = JSON.parse(localStorage.getItem('rdsroyal_custom_quotes') || '[]')
      localStorage.setItem(
        'rdsroyal_custom_quotes',
        JSON.stringify([
          {
            ...form,
            productTitle: selectedProduct?.title || form.category,
            designFileName: designFile?.name || '',
            id: Date.now(),
            createdAt: new Date().toISOString(),
          },
          ...existing,
        ])
      )
    } catch {
      // ignore
    }
    setSubmitting(false)
    setSubmitted(true)
    addToast('Design uploaded & request submitted! Kanpur studio will reply within 24h.', 'success')
  }

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-10 space-y-5 sm:space-y-8">
      <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-5 sm:p-10 text-white shadow-xl border border-slate-800">
        <p className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-amber-200">
          RdsRoyal Bespoke Studio • Kanpur
        </p>
        <h1 className="text-xl sm:text-4xl font-extrabold mt-1.5 sm:mt-2 leading-tight">
          Choose Product, Upload Design &amp; Get Doorstep Delivery
        </h1>
        <p className="text-xs sm:text-sm text-white/90 mt-2 max-w-2xl">
          Select any product, upload your logo or artwork, and RdsRoyal delivers customized orders directly to your location.
        </p>

        <div className="mt-4 sm:mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 text-xs">
          <div className="rounded-xl sm:rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center gap-2.5">
            <PackageCheck className="w-4 h-4 text-amber-300 shrink-0" />
            <span><strong>1. Choose Product</strong> from catalog</span>
          </div>
          <div className="rounded-xl sm:rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center gap-2.5">
            <Upload className="w-4 h-4 text-amber-300 shrink-0" />
            <span><strong>2. Upload Design</strong> / brand logo</span>
          </div>
          <div className="rounded-xl sm:rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center gap-2.5">
            <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
            <span><strong>3. Delivered</strong> to your location</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-8 shadow-sm">
        {submitted ? (
          <div className="text-center py-8 max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">Design Request Received!</h2>
            <p className="text-sm text-slate-600 mt-1.5 mb-5">
              Our Kanpur studio team will prepare your mockup for{' '}
              <strong>{selectedProduct?.title || form.category}</strong> and send details to{' '}
              <strong>{form.email}</strong> for delivery to{' '}
              <strong>{form.cityAddress || form.pincode}</strong>.
            </p>
            {designFile?.previewUrl && (
              <div className="mb-5 inline-block rounded-2xl border border-slate-200 p-2 bg-slate-50">
                <img
                  src={designFile.previewUrl}
                  alt={designFile.name}
                  className="h-24 w-auto object-contain rounded-xl"
                />
                <p className="text-[11px] text-slate-500 mt-1">{designFile.name}</p>
              </div>
            )}
            <div>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
              >
                Submit Another Request
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Step 1: Choose Product */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                1. Choose Product to Customize
              </label>
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                <select
                  value={form.selectedProductId}
                  onChange={(e) => setForm({ ...form, selectedProductId: e.target.value })}
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                >
                  <option value="">Custom Category ({form.category})</option>
                  {customizableProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                {selectedProduct && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 shrink-0">
                    <img
                      src={selectedProduct.image}
                      alt={selectedProduct.title}
                      className="w-8 h-8 object-contain"
                    />
                    <span className="text-xs font-semibold text-slate-700 max-w-[160px] truncate">
                      {selectedProduct.title}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Your Name / Company</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Verma Enterprises"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Work Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@company.in"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Product Line</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                <option>Corporate Gift Hampers</option>
                <option>Custom Logo Apparel &amp; T-Shirts</option>
                <option>Engraved Stationery &amp; Diaries</option>
                <option>Custom Watch / Trophy Gifting</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Estimated Quantity</label>
              <input
                type="number"
                min={1}
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            {/* Step 2: Upload Design */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                2. Upload Your Design / Logo (PNG, JPG, SVG, PDF up to 10MB)
              </label>
              {designFile ? (
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {designFile.previewUrl ? (
                      <img
                        src={designFile.previewUrl}
                        alt={designFile.name}
                        className="w-14 h-14 rounded-xl object-contain bg-white border border-slate-200 p-1 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-indigo-600 shrink-0">
                        <Upload className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{designFile.name}</p>
                      <p className="text-xs text-slate-500">{designFile.sizeKB} KB • Ready for mockup</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDesignFile(null)}
                    aria-label="Remove uploaded design"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50 hover:bg-indigo-50/30 px-4 py-6 text-center transition cursor-pointer">
                  <ImagePlus className="w-7 h-7 text-indigo-600 mb-2" />
                  <span className="text-sm font-semibold text-slate-800">
                    Click to upload your logo or custom artwork
                  </span>
                  <span className="text-xs text-slate-500 mt-0.5">
                    Supports PNG, JPG, SVG, PDF, AI, EPS
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf,.svg,.ai,.eps"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            {/* Step 3: Delivery Location */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                3. Delivery Location / City
              </label>
              <input
                type="text"
                required
                value={form.cityAddress}
                onChange={(e) => setForm({ ...form, cityAddress: e.target.value })}
                placeholder="e.g. Civil Lines, Kanpur / Gomti Nagar, Lucknow"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Delivery Pincode
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                placeholder="6-digit pincode"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              {pinResult && (
                <p
                  className={`mt-1.5 text-xs font-medium ${
                    pinResult.valid ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {pinResult.valid
                    ? `✓ ${pinResult.cityHint}: ${pinResult.deliveryDays}`
                    : pinResult.message}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Customization Brief</label>
              <textarea
                rows={3}
                required
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Describe colors, logo placement, engraving text, and delivery date..."
                className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-sm font-bold transition cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Request Free Mockup & Delivery Quote'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
