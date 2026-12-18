// Centralized RdsRoyal FastAPI client (Live backend only — no mock or FakeStore fallbacks)

export const BACKEND_API_BASE = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')

export const AUTH_TOKEN_KEY = 'rdsroyal_token'
const SESSION_KEY_STORAGE = 'rdsroyal_session_id'

export function resolveBackendAssetUrl(url) {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url
  }
  return `${BACKEND_API_BASE}${url.startsWith('/') ? '' : '/'}${url}`
}

export function getAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token)
    else localStorage.removeItem(AUTH_TOKEN_KEY)
  } catch {
    // ignore
  }
}

export function getSessionId() {
  try {
    let sid = localStorage.getItem(SESSION_KEY_STORAGE)
    if (!sid) {
      sid = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
      localStorage.setItem(SESSION_KEY_STORAGE, sid)
    }
    return sid
  } catch {
    return ''
  }
}

export async function apiRequest(path, options = {}) {
  const token = getAuthToken()
  const sessionId = getSessionId()
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(sessionId ? { 'X-Session-Id': sessionId } : {}),
    ...(options.headers || {}),
  }

  const res = await fetch(`${BACKEND_API_BASE}${path}`, {
    ...options,
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401) {
      setAuthToken('')
    }
    const msg = data?.detail || data?.message || `Request failed (${res.status})`
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg))
  }
  return data
}

export const STORE_CATEGORIES = [
  { id: 'all', label: 'All', slug: 'all', ring: 'from-rose-500 via-pink-600 to-fuchsia-600', badgeBg: 'bg-rose-50 text-rose-700' },
  { id: 'apparel', label: 'Apparel', slug: 'apparel', ring: 'from-blue-600 via-blue-700 to-indigo-800', badgeBg: 'bg-blue-50 text-blue-700' },
  { id: 'watch', label: 'Watch', slug: 'watch', ring: 'from-red-500 via-rose-500 to-orange-500', badgeBg: 'bg-red-50 text-red-700' },
  { id: 'mobiles', label: 'Mobiles', slug: 'mobiles', ring: 'from-sky-500 via-blue-600 to-indigo-700', badgeBg: 'bg-sky-50 text-sky-700' },
  { id: 'stationery', label: 'Stationery', slug: 'stationery', ring: 'from-indigo-600 via-blue-800 to-slate-900', badgeBg: 'bg-indigo-50 text-indigo-700' },
  { id: 'gifts', label: 'Gifts', slug: 'gifts', ring: 'from-pink-500 via-rose-500 to-amber-500', badgeBg: 'bg-pink-50 text-pink-700' },
  { id: 'jewellery', label: 'Jewellery', slug: 'jewellery', ring: 'from-amber-400 via-yellow-500 to-orange-500', badgeBg: 'bg-amber-50 text-amber-800' },
  { id: 'offers', label: 'Offers', slug: 'offers', ring: 'from-emerald-500 via-teal-500 to-cyan-600', badgeBg: 'bg-emerald-50 text-emerald-700' },
]

export function normalizeBackendProduct(raw) {
  const rawImages = Array.isArray(raw.images) && raw.images.length > 0 ? raw.images : raw.image ? [raw.image] : []
  const images = rawImages.map(resolveBackendAssetUrl).filter(Boolean)
  const variantOptions = Array.isArray(raw.variants)
    ? raw.variants
        .filter((v) => v && typeof v === 'object')
        .map((v) => ({
          id: v.id ?? v.variant_id ?? null,
          label: v.label || v.sku || 'Standard',
          sku: v.sku || null,
          stock: Number(v.stock ?? raw.stock ?? 0),
          price_override: v.price_override != null ? Number(v.price_override) : null,
        }))
    : []
  const variants = variantOptions.length > 0
    ? variantOptions.map((v) => v.label)
    : Array.isArray(raw.variants) && raw.variants.length > 0
      ? raw.variants.map((v) => String(v))
      : ['Standard']

  return {
    id: Number(raw.id),
    title: raw.title || raw.name,
    price: Number(raw.price || 0),
    mrp: Number(raw.mrp || raw.price || 0),
    discountPercent: Number(raw.discount_percent || 0),
    description: raw.description || '',
    category: (raw.category_slug || raw.category_name || 'general').toLowerCase(),
    categoryName: raw.category_name || 'General',
    brand: raw.brand || 'RdsRoyal',
    sku: `RDS-${String(raw.id).padStart(3, '0')}`,
    image: resolveBackendAssetUrl(raw.image) || images[0] || '',
    images,
    rating: raw.rating || { rate: Number(raw.rating_avg || 0), count: Number(raw.rating_count || 0) },
    stock: Number(raw.stock ?? 0),
    variants,
    variantOptions,
    codEligible: raw.cod_eligible !== false,
    isFeatured: Boolean(raw.is_featured),
    isNewArrival: Boolean(raw.is_new_arrival),
    allow_design_upload: Boolean(raw.allow_design_upload),
    design_template_image: resolveBackendAssetUrl(raw.design_template_image || ''),
    design_instructions: raw.design_instructions || '',
    customization_price: Number(raw.customization_price || 0),
    customization_options: raw.customization_options || {},
    source: 'backend',
  }
}

let cachedCatalog = null
let pendingPromise = null

export async function fetchAllProducts(forceRefresh = false) {
  if (cachedCatalog && !forceRefresh) return cachedCatalog
  if (pendingPromise && !forceRefresh) return pendingPromise

  pendingPromise = (async () => {
    try {
      const json = await apiRequest('/api/v1/products?limit=100')
      const backendItems = json?.data?.items
      cachedCatalog = Array.isArray(backendItems) ? backendItems.map(normalizeBackendProduct) : []
      return cachedCatalog
    } finally {
      pendingPromise = null
    }
  })()

  return pendingPromise
}

export async function fetchCategories() {
  const json = await apiRequest('/api/v1/categories')
  return json?.data?.flat || []
}

export async function fetchProductById(id) {
  const numId = Number(id)
  const json = await apiRequest(`/api/v1/products/${numId}`)
  if (json?.data?.id) {
    return normalizeBackendProduct(json.data)
  }
  return null
}

export async function fetchPublicCoupons() {
  const json = await apiRequest('/api/v1/coupons')
  const list = Array.isArray(json?.data) ? json.data : []
  return list.map((c) => ({
    id: c.id,
    code: c.code,
    title: c.title,
    description: c.description || '',
    type: c.discount_type || c.type || 'percent',
    value: Number(c.discount ?? c.value ?? 0),
    minOrder: Number(c.min_order_amount ?? c.minOrder ?? 0),
    maxDiscount: Number(c.max_discount_amount ?? c.maxDiscount ?? 0),
    tag: c.tag || '',
  }))
}

export async function fetchProductReviewsApi(productId) {
  const json = await apiRequest(`/api/v1/reviews/product/${productId}`)
  return Array.isArray(json?.data) ? json.data : []
}

export async function createProductReviewApi(productId, { rating, comment }) {
  return apiRequest(`/api/v1/reviews/product/${productId}`, {
    method: 'POST',
    body: JSON.stringify({ rating: Number(rating), comment }),
  })
}

export async function uploadProductDesign(productId, payload) {
  return apiRequest(`/api/v1/products/${productId}/design-upload`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function submitCustomDesignQuote(payload) {
  return apiRequest('/api/v1/designs', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function trackOrderByIdentifier(identifier) {
  return apiRequest(`/api/v1/orders/track/${encodeURIComponent(identifier)}`)
}

export function filterProductsByCategory(products, categorySlug) {
  const slug = (categorySlug || 'all').toLowerCase()
  if (slug === 'all') return products
  if (slug === 'offers') return products.filter((p) => p.discountPercent >= 25)
  if (slug === 'gifts') {
    return products.filter(
      (p) => p.category === 'gifts' || p.category === 'jewellery' || p.category === 'watch'
    )
  }
  return products.filter((p) => p.category === slug)
}

export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(Number(amount) || 0))
}
