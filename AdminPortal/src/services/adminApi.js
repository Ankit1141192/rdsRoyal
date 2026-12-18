const API_BASE = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')

const TOKEN_KEY = 'rdsroyal_admin_token'
const USER_KEY = 'rdsroyal_admin_user'

export function getApiBase() {
  return API_BASE
}

export function resolveAssetUrl(url) {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url
  }
  return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function getStoredAdminUser() {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveAdminSession(token, user) {
  try {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, JSON.stringify(user))
  } catch {
    // ignore
  }
}

export function clearAdminSession() {
  try {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  } catch {
    // ignore
  }
}

export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(Number(amount) || 0))
}

export function formatDateTime(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

async function apiRequest(path, options = {}) {
  const token = getStoredToken()
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401) {
      clearAdminSession()
    }
    const msg = data?.detail || data?.message || `Request failed (${res.status})`
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg))
  }
  return data
}

export const adminApi = {
  // Auth (Live FastAPI backend only)
  login: (identifier, password) =>
    apiRequest('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),

  logout: () => apiRequest('/api/v1/auth/logout', { method: 'POST' }).catch(() => ({})),

  getMe: () => apiRequest('/api/v1/auth/me'),

  // Dashboard
  getDashboard: () => apiRequest('/api/v1/admin/dashboard'),

  // Categories & Products
  getCategories: () => apiRequest('/api/v1/categories'),
  createCategory: (payload) =>
    apiRequest('/api/v1/categories', { method: 'POST', body: JSON.stringify(payload) }),
  getAdminProducts: (includeInactive = true) =>
    apiRequest(`/api/v1/admin/products?include_inactive=${includeInactive}`),
  createProduct: (payload) =>
    apiRequest('/api/v1/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: (id, payload) =>
    apiRequest(`/api/v1/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteProduct: (id, hard = false) =>
    apiRequest(`/api/v1/admin/products/${id}?hard=${hard}`, { method: 'DELETE' }),
  updateProductCustomization: (id, payload) =>
    apiRequest(`/api/v1/products/${id}/customization`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  uploadImage: (filename, data_base64, folder = 'products') =>
    apiRequest('/api/v1/admin/upload', {
      method: 'POST',
      body: JSON.stringify({ filename, data_base64, folder }),
    }),

  // Reviews
  getProductReviews: (productId) => apiRequest(`/api/v1/reviews/product/${productId}`),
  getAdminReviews: (statusFilter = '') =>
    apiRequest(`/api/v1/admin/reviews${statusFilter ? `?status_filter=${statusFilter}` : ''}`),
  moderateReview: (reviewId, status, moderation_note = '') =>
    apiRequest(`/api/v1/admin/reviews/${reviewId}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ status, moderation_note }),
    }),
  deleteReview: (reviewId) => apiRequest(`/api/v1/reviews/${reviewId}`, { method: 'DELETE' }),

  // Users, Wallets, Coins & Audits
  getUsers: () => apiRequest('/api/v1/admin/users'),
  getUserDetail: (userId) => apiRequest(`/api/v1/admin/users/${userId}`),
  updateUser: (userId, payload) =>
    apiRequest(`/api/v1/admin/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteUser: (userId) => apiRequest(`/api/v1/admin/users/${userId}`, { method: 'DELETE' }),
  adjustUserWallet: (userId, payload) =>
    apiRequest(`/api/v1/admin/users/${userId}/wallet-adjust`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adjustUserCoins: (userId, payload) =>
    apiRequest(`/api/v1/admin/users/${userId}/coins-adjust`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAudits: (params = {}) => {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
    })
    const queryStr = qs.toString()
    return apiRequest(`/api/v1/admin/audits${queryStr ? `?${queryStr}` : ''}`)
  },

  // Orders & Tracking
  getOrders: (statusFilter = '') =>
    apiRequest(`/api/v1/admin/orders${statusFilter ? `?status_filter=${statusFilter}` : ''}`),
  trackOrder: (orderId) => apiRequest(`/api/v1/admin/orders/${orderId}/track`),
  updateOrderStatus: (orderId, status) =>
    apiRequest(`/api/v1/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  assignOrderPartner: (orderId, delivery_partner_id) =>
    apiRequest(`/api/v1/admin/orders/${orderId}/assign-partner`, {
      method: 'PATCH',
      body: JSON.stringify({ delivery_partner_id }),
    }),

  // Payments & Transactions
  getPayments: () => apiRequest('/api/v1/admin/payments'),
  updatePaymentStatus: (paymentId, payload) =>
    apiRequest(`/api/v1/admin/payments/${paymentId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getTransactions: (params = {}) => {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
    })
    const queryStr = qs.toString()
    return apiRequest(`/api/v1/admin/transactions${queryStr ? `?${queryStr}` : ''}`)
  },

  // Designs
  getDesigns: () => apiRequest('/api/v1/admin/designs'),
  updateDesignStatus: (designId, status) =>
    apiRequest(`/api/v1/designs/${designId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Delivery Partners
  getPartners: () => apiRequest('/api/v1/admin/partners'),
  createPartner: (payload) =>
    apiRequest('/api/v1/admin/partners', { method: 'POST', body: JSON.stringify(payload) }),
  updatePartner: (partnerId, payload) =>
    apiRequest(`/api/v1/admin/partners/${partnerId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deletePartner: (partnerId) =>
    apiRequest(`/api/v1/admin/partners/${partnerId}`, { method: 'DELETE' }),
}
