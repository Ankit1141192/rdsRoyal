import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  Edit3,
  ImagePlus,
  MessageSquare,
  Palette,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { adminApi, formatDateTime, formatINR, resolveAssetUrl } from '../services/adminApi'

const EMPTY_FORM = {
  id: null,
  category_id: '',
  name: '',
  brand: 'RdsRoyal',
  price: '',
  mrp: '',
  description: '',
  image: '',
  images: [],
  stock: '15',
  low_stock_threshold: '5',
  cod_eligible: true,
  is_featured: false,
  is_new_arrival: false,
  is_active: true,
  allow_design_upload: false,
  design_template_image: '',
  design_instructions: '',
  customization_price: '0',
  placementsText: 'Front Center, Box Lid, Engraved Plaque',
  allow_engraving_text: true,
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Failed to read image file'))
    reader.readAsDataURL(file)
  })
}

export default function ProductsTab({ products, categories, onRefresh, onToast }) {
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('all')
  const [customFilter, setCustomFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [newImageUrl, setNewImageUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploadingImg, setUploadingImg] = useState(false)

  // New Category quick creator
  const [newCatName, setNewCatName] = useState('')
  const [addingCat, setAddingCat] = useState(false)

  // Product Reviews Inspector Modal
  const [reviewsModalProduct, setReviewsModalProduct] = useState(null)
  const [productReviews, setProductReviews] = useState([])
  const [reviewsLoading, setReviewsLoading] = useState(false)

  const filtered = useMemo(() => {
    return (products || []).filter((p) => {
      if (catFilter !== 'all' && String(p.category_id) !== String(catFilter)) return false
      if (customFilter === 'customizable' && !p.allow_design_upload) return false
      if (customFilter === 'standard' && p.allow_design_upload) return false
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        return (
          (p.title || p.name || '').toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          (p.category_name || '').toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [products, catFilter, customFilter, search])

  const openCreateModal = () => {
    setForm({
      ...EMPTY_FORM,
      category_id: categories?.[0]?.id ? String(categories[0].id) : '',
    })
    setNewImageUrl('')
    setModalOpen(true)
  }

  const openEditModal = (p) => {
    const imgs = Array.isArray(p.images) && p.images.length > 0 ? p.images : p.image ? [p.image] : []
    const opts = p.customization_options || {}
    setForm({
      id: p.id,
      category_id: String(p.category_id || ''),
      name: p.title || p.name || '',
      brand: p.brand || 'RdsRoyal',
      price: String(p.price ?? ''),
      mrp: String(p.mrp ?? ''),
      description: p.description || '',
      image: p.image || imgs[0] || '',
      images: imgs,
      stock: String(p.stock ?? 0),
      low_stock_threshold: String(p.low_stock_threshold ?? 5),
      cod_eligible: Boolean(p.cod_eligible),
      is_featured: Boolean(p.is_featured),
      is_new_arrival: Boolean(p.is_new_arrival),
      is_active: p.is_active !== false,
      allow_design_upload: Boolean(p.allow_design_upload),
      design_template_image: p.design_template_image || '',
      design_instructions: p.design_instructions || '',
      customization_price: String(p.customization_price ?? 0),
      placementsText: Array.isArray(opts.placements)
        ? opts.placements.join(', ')
        : 'Front Center, Box Lid, Engraved Plaque',
      allow_engraving_text: opts.allow_engraving_text !== false,
    })
    setNewImageUrl('')
    setModalOpen(true)
  }

  const handleUploadProductImage = async (e, target = 'gallery') => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    setUploadingImg(true)
    try {
      for (const file of files) {
        if (file.size > 5 * 1024 * 1024) {
          onToast(`"${file.name}" exceeds 5MB limit`, 'error')
          continue
        }
        const dataUrl = await readFileAsDataUrl(file)
        const res = await adminApi.uploadImage(file.name, dataUrl, 'products')
        const uploadedUrl = res?.data?.url
        if (uploadedUrl) {
          if (target === 'template') {
            setForm((prev) => ({ ...prev, design_template_image: uploadedUrl }))
          } else {
            setForm((prev) => {
              const nextImgs = [...prev.images, uploadedUrl]
              return {
                ...prev,
                images: nextImgs,
                image: prev.image || uploadedUrl,
              }
            })
          }
        }
      }
      onToast('Image uploaded to server', 'success')
    } catch (err) {
      onToast(err.message || 'Image upload failed', 'error')
    } finally {
      setUploadingImg(false)
      e.target.value = ''
    }
  }

  const handleAddImageUrl = () => {
    const url = newImageUrl.trim()
    if (!url) return
    setForm((prev) => {
      const next = prev.images.includes(url) ? prev.images : [...prev.images, url]
      return { ...prev, images: next, image: prev.image || url }
    })
    setNewImageUrl('')
  }

  const handleRemoveImage = (url) => {
    setForm((prev) => {
      const next = prev.images.filter((x) => x !== url)
      return {
        ...prev,
        images: next,
        image: prev.image === url ? next[0] || '' : prev.image,
      }
    })
  }

  const handleSaveProduct = async (e) => {
    e.preventDefault()
    if (!form.category_id) {
      onToast('Please select or create a category first', 'error')
      return
    }
    setSaving(true)
    try {
      const placements = form.placementsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const images = form.images.length > 0 ? form.images : form.image ? [form.image] : []
      const payload = {
        category_id: Number(form.category_id),
        name: form.name.trim(),
        brand: form.brand.trim() || 'RdsRoyal',
        price: Number(form.price),
        mrp: form.mrp ? Number(form.mrp) : Number(form.price),
        description: form.description,
        image: form.image || images[0] || '',
        images,
        stock: Number(form.stock || 0),
        low_stock_threshold: Number(form.low_stock_threshold || 5),
        cod_eligible: form.cod_eligible,
        is_featured: form.is_featured,
        is_new_arrival: form.is_new_arrival,
        allow_design_upload: form.allow_design_upload,
        design_template_image: form.design_template_image || null,
        design_instructions: form.design_instructions || null,
        customization_price: Number(form.customization_price || 0),
        customization_options: form.allow_design_upload
          ? {
              placements,
              allow_engraving_text: form.allow_engraving_text,
              accepted_formats: ['PNG', 'JPG', 'SVG', 'PDF'],
              max_file_mb: 5,
            }
          : {},
      }

      if (form.id) {
        await adminApi.updateProduct(form.id, { ...payload, is_active: form.is_active })
        onToast('Product updated successfully', 'success')
      } else {
        await adminApi.createProduct(payload)
        onToast('Product created successfully', 'success')
      }
      setModalOpen(false)
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Failed to save product', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleDesignUpload = async (p) => {
    try {
      const next = !p.allow_design_upload
      await adminApi.updateProductCustomization(p.id, {
        allow_design_upload: next,
        design_template_image: p.design_template_image || p.image || null,
        design_instructions:
          p.design_instructions ||
          (next
            ? 'Upload your transparent PNG/SVG artwork or logo for custom print/engraving.'
            : null),
        customization_price: Number(p.customization_price || (next ? 149 : 0)),
        customization_options: next
          ? p.customization_options && Object.keys(p.customization_options).length > 0
            ? p.customization_options
            : {
                placements: ['Front Center', 'Box Lid', 'Engraved Plaque'],
                allow_engraving_text: true,
                accepted_formats: ['PNG', 'JPG', 'SVG', 'PDF'],
                max_file_mb: 5,
              }
          : {},
      })
      onToast(
        next
          ? `Design customization enabled for "${p.title}"`
          : `Design customization disabled for "${p.title}"`,
        'success'
      )
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Failed to update customization toggle', 'error')
    }
  }

  const handleDeleteProduct = async (p, hard = false) => {
    const label = hard ? 'permanently delete' : 'archive'
    if (!window.confirm(`Are you sure you want to ${label} "${p.title}"?`)) return
    try {
      await adminApi.deleteProduct(p.id, hard)
      onToast(hard ? 'Product permanently deleted' : 'Product archived', 'success')
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Delete failed', 'error')
    }
  }

  const handleCreateCategory = async () => {
    if (newCatName.trim().length < 2) return
    setAddingCat(true)
    try {
      const res = await adminApi.createCategory({ name: newCatName.trim() })
      const createdId = res?.data?.id
      setNewCatName('')
      onToast('Category created', 'success')
      await onRefresh()
      if (createdId) {
        setForm((prev) => ({ ...prev, category_id: String(createdId) }))
      }
    } catch (err) {
      onToast(err.message || 'Failed to create category', 'error')
    } finally {
      setAddingCat(false)
    }
  }

  const openReviewsModal = async (p) => {
    setReviewsModalProduct(p)
    setReviewsLoading(true)
    try {
      const res = await adminApi.getAdminReviews()
      const all = res?.data || []
      setProductReviews(all.filter((r) => r.product_id === p.id))
    } catch (err) {
      onToast(err.message || 'Failed to load reviews', 'error')
    } finally {
      setReviewsLoading(false)
    }
  }

  const handleModerateReview = async (reviewId, status) => {
    try {
      await adminApi.moderateReview(reviewId, status, `Moderated by Admin (${status})`)
      onToast(`Review marked ${status}`, 'success')
      if (reviewsModalProduct) {
        await openReviewsModal(reviewsModalProduct)
      }
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Failed to moderate review', 'error')
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[210px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products by title, brand, category..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="all">All Categories ({products.length})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={customFilter}
            onChange={(e) => setCustomFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="all">All Design Modes</option>
            <option value="customizable">Design Upload Enabled</option>
            <option value="standard">Standard (No Design Upload)</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Product</span>
        </button>
      </div>

      {/* Product Grid / Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Product &amp; Images</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Price / MRP</th>
                <th className="py-3 px-3">Rating &amp; Reviews</th>
                <th className="py-3 px-3">Stock &amp; Sales</th>
                <th className="py-3 px-3">Design Customization API</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No products match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className={`hover:bg-slate-50/70 ${!p.is_active ? 'opacity-60' : ''}`}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 max-w-xs">
                        <div className="relative shrink-0">
                          <img
                            src={resolveAssetUrl(p.image)}
                            alt={p.title}
                            className="w-12 h-12 rounded-xl object-contain bg-slate-50 border border-slate-200 p-1"
                          />
                          {(p.images?.length || 0) > 1 && (
                            <span className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full bg-slate-900 text-white text-[9px] font-bold">
                              +{p.images.length - 1}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{p.title}</p>
                          <p className="text-[11px] text-slate-500 line-clamp-1">{p.description}</p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="text-[10px] font-semibold text-slate-500">{p.brand}</span>
                            {!p.is_active && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                                Archived
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold capitalize">
                        {p.category_name || '—'}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="font-extrabold text-slate-900 tabular-nums">{formatINR(p.price)}</p>
                      <p className="text-[11px] text-slate-400 line-through tabular-nums">{formatINR(p.mrp)}</p>
                      <span className="text-[10px] font-bold text-emerald-700">{p.discount_percent}% OFF</span>
                    </td>

                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => openReviewsModal(p)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-bold transition cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        <span>{Number(p.rating_avg || 0).toFixed(1)}</span>
                        <span className="text-[11px] font-normal text-amber-700">
                          ({p.total_reviews_count ?? p.rating_count ?? 0})
                        </span>
                      </button>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className={`font-bold ${p.is_low_stock ? 'text-rose-600' : 'text-slate-900'}`}>
                        {p.stock} in stock
                      </p>
                      <p className="text-[11px] text-slate-500">{p.units_sold || 0} sold</p>
                    </td>

                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => handleToggleDesignUpload(p)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                          p.allow_design_upload
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-800 hover:bg-indigo-100'
                            : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                        }`}
                        title="Toggle whether customers can upload custom design on this product"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        <span>{p.allow_design_upload ? 'Upload Enabled' : 'Standard Only'}</span>
                      </button>
                      {p.allow_design_upload && Number(p.customization_price || 0) > 0 && (
                        <p className="text-[10px] text-indigo-600 font-semibold mt-0.5">
                          +{formatINR(p.customization_price)} custom fee
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openReviewsModal(p)}
                          title="Inspect Reviews"
                          className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          title="Edit Product"
                          className="p-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p, false)}
                          title="Archive Product"
                          className="p-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  {form.id ? 'Edit Product & Design Configuration' : 'Create New Product'}
                </h2>
                <p className="text-xs text-slate-500">
                  Manage title, description, multi-images, pricing, category, and user design-upload rules
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Product Title</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. RdsRoyal Custom Corporate Gift Box"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                  <select
                    required
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  >
                    <option value="">Select category...</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <div className="mt-2 flex gap-1.5">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="New category name..."
                      className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={addingCat || newCatName.trim().length < 2}
                      onClick={handleCreateCategory}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      + Add
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Brand</label>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Selling Price (₹)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.mrp}
                    onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                    placeholder="Optional (defaults to Price)"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Stock Units</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Low Stock Alert Threshold</label>
                  <input
                    type="number"
                    min="0"
                    value={form.low_stock_threshold}
                    onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Product Description</label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Detailed materials, specs, packaging & delivery notes..."
                    className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                  />
                </div>
              </div>

              {/* Multi-Image Gallery Manager */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">Product Images Gallery</p>
                    <p className="text-[11px] text-slate-500">
                      Add multiple image URLs or upload files directly. Click any image to set it as primary.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImg ? 'Uploading...' : 'Upload Images'}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={(e) => handleUploadProductImage(e, 'gallery')}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="Paste image URL (https://... or /uploads/...)"
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    Add URL
                  </button>
                </div>

                {form.images.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    {form.images.map((imgUrl) => {
                      const isPrimary = form.image === imgUrl
                      return (
                        <div
                          key={imgUrl}
                          className={`relative rounded-xl border p-1.5 bg-white ${
                            isPrimary ? 'border-indigo-500 ring-2 ring-indigo-200' : 'border-slate-200'
                          }`}
                        >
                          <img
                            src={resolveAssetUrl(imgUrl)}
                            alt="Product preview"
                            onClick={() => setForm({ ...form, image: imgUrl })}
                            className="w-full h-16 object-contain rounded-lg cursor-pointer"
                          />
                          {isPrimary && (
                            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[9px] font-bold">
                              Primary
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(imgUrl)}
                            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Design Customization Config */}
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
                      <Palette className="w-4 h-4 text-indigo-600" />
                      <span>Design Customization API Settings</span>
                    </p>
                    <p className="text-[11px] text-indigo-800/80 mt-0.5">
                      Enable this only for products where customers are allowed to upload custom artwork or logos.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={form.allow_design_upload}
                      onChange={(e) => setForm({ ...form, allow_design_upload: e.target.checked })}
                      className="w-4 h-4 accent-indigo-600"
                    />
                    <span className="text-xs font-bold text-indigo-950">Allow User Design Upload</span>
                  </label>
                </div>

                {form.allow_design_upload && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-indigo-200/70">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Customization Fee (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={form.customization_price}
                        onChange={(e) => setForm({ ...form, customization_price: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Allowed Placements (comma separated)
                      </label>
                      <input
                        type="text"
                        value={form.placementsText}
                        onChange={(e) => setForm({ ...form, placementsText: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Design Upload Template / Guide Image (Optional)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={form.design_template_image}
                          onChange={(e) => setForm({ ...form, design_template_image: e.target.value })}
                          placeholder="Template image URL or upload file..."
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                        <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-indigo-300 text-indigo-800 text-xs font-bold cursor-pointer hover:bg-indigo-50">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Upload Template</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleUploadProductImage(e, 'template')}
                            className="sr-only"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Instructions Shown to Customer
                      </label>
                      <textarea
                        rows={2}
                        value={form.design_instructions}
                        onChange={(e) => setForm({ ...form, design_instructions: e.target.value })}
                        placeholder="e.g. Upload transparent PNG/SVG logo (min 1000px). Specify placement."
                        className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs"
                      />
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={form.allow_engraving_text}
                        onChange={(e) => setForm({ ...form, allow_engraving_text: e.target.checked })}
                        className="accent-indigo-600"
                      />
                      <span>Allow custom engraving / monogram text input</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Flags */}
              <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.cod_eligible}
                    onChange={(e) => setForm({ ...form, cod_eligible: e.target.checked })}
                    className="accent-indigo-600"
                  />
                  <span>COD Eligible</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                    className="accent-indigo-600"
                  />
                  <span>Featured Product</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_new_arrival}
                    onChange={(e) => setForm({ ...form, is_new_arrival: e.target.checked })}
                    className="accent-indigo-600"
                  />
                  <span>New Arrival</span>
                </label>
                {form.id && (
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                      className="accent-indigo-600"
                    />
                    <span>Active in Storefront</span>
                  </label>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : form.id ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Reviews Inspector Modal */}
      {reviewsModalProduct && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Reviews &amp; Rating: {reviewsModalProduct.title}
                </h3>
                <p className="text-xs text-slate-500">
                  Current Average: ★ {Number(reviewsModalProduct.rating_avg || 0).toFixed(2)} (
                  {reviewsModalProduct.rating_count || 0} approved ratings)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewsModalProduct(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              {reviewsLoading ? (
                <p className="text-xs text-slate-500 py-8 text-center">Loading reviews...</p>
              ) : productReviews.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  No customer reviews submitted for this product yet.
                </p>
              ) : (
                productReviews.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{r.author || 'Customer'}</span>
                        <span className="text-xs font-bold text-amber-600">{'★'.repeat(r.rating)}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : r.status === 'REJECTED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {r.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 mt-1">{r.comment}</p>
                      <p className="text-[10px] text-slate-400 mt-1">{formatDateTime(r.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleModerateReview(r.id, 'APPROVED')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModerateReview(r.id, 'REJECTED')}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
