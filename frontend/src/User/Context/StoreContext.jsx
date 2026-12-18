import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StoreContext } from './storeCtx'
import {
  apiRequest,
  createProductReviewApi,
  fetchAllProducts,
  fetchProductReviewsApi,
  fetchPublicCoupons,
  getAuthToken,
  normalizeBackendProduct,
  resolveBackendAssetUrl,
  setAuthToken,
} from '../Services/Api'
import { calculateCartPricing } from '../Services/businessLogic'

function normalizeUser(raw) {
  if (!raw) return null
  return {
    id: raw.id || raw.user_id,
    name: raw.name || '',
    username: raw.username || '',
    email: raw.email || '',
    phone: raw.mobile || raw.phone || '',
    mobile: raw.mobile || raw.phone || '',
    city: raw.city || '',
    avatarInitials: raw.avatar_initials || raw.avatarInitials || 'RR',
    role: raw.role || 'user',
    referralCode: raw.referral_code || '',
    joinedAt: raw.created_at || null,
    settings: raw.settings || {
      orderUpdatesSms: true,
      emailPromotions: true,
      codPreferred: true,
      compactView: false,
    },
  }
}

function normalizeAddress(raw) {
  return {
    id: raw.id || raw.address_id,
    label: raw.label || 'Home',
    fullName: raw.full_name || raw.fullName || '',
    phone: raw.phone || '',
    line1: raw.line1 || '',
    city: raw.city || '',
    state: raw.state || '',
    pincode: raw.pincode || '',
    isDefault: Boolean(raw.is_default ?? raw.isDefault),
  }
}

function normalizeCartItem(raw) {
  return {
    id: Number(raw.product_id),
    cartItemId: raw.cart_item_id || raw.id,
    variantId: raw.variant_id ?? null,
    customizationId: raw.customization_id ?? null,
    title: raw.title || '',
    price: Number(raw.price || 0),
    mrp: Number(raw.mrp || raw.price || 0),
    discountPercent: raw.mrp > raw.price ? Math.round(((raw.mrp - raw.price) / raw.mrp) * 100) : 0,
    image: resolveBackendAssetUrl(raw.image),
    brand: raw.brand || 'RdsRoyal',
    variant: raw.variant || 'Standard',
    qty: Number(raw.quantity || 1),
    stock: Number(raw.available_stock ?? 20),
  }
}

function normalizeOrder(raw) {
  const pricing = raw.pricing || {}
  return {
    id: raw.order_number || String(raw.id),
    numericId: raw.id,
    orderNumber: raw.order_number || String(raw.id),
    createdAt: raw.created_at,
    estimatedDelivery: raw.estimated_delivery || '',
    status: raw.status || 'PLACED',
    paymentMethod: raw.payment_method || 'COD',
    paymentStatus: raw.payment_status || '',
    address: raw.address
      ? {
          fullName: raw.address.full_name || raw.address.fullName || '',
          phone: raw.address.phone || '',
          line1: raw.address.line1 || '',
          city: raw.address.city || '',
          state: raw.address.state || '',
          pincode: raw.address.pincode || '',
          label: raw.address.label || '',
        }
      : null,
    notes: raw.notes || '',
    couponCode: raw.coupon_code || null,
    deliveryPartner: raw.delivery_partner || null,
    pricing: {
      subtotal: Number(pricing.subtotal || 0),
      productDiscount: Number(pricing.product_discount || 0),
      couponDiscount: Number(pricing.coupon_discount || 0),
      shippingFee: Number(pricing.shipping_fee || 0),
      codFee: Number(pricing.cod_fee || 0),
      walletUsed: Number(pricing.wallet_used || 0),
      includedGst: Number(pricing.included_gst || 0),
      totalAmount: Number(pricing.total_amount ?? raw.total_amount ?? 0),
      netPayable: Number(pricing.net_payable ?? raw.net_payable ?? 0),
      loyaltyReward: Number(pricing.loyalty_reward || 0),
    },
    items: Array.isArray(raw.items)
      ? raw.items.map((it) => ({
          id: it.product_id ?? it.id,
          title: it.title || '',
          variant: it.variant || 'Standard',
          image: resolveBackendAssetUrl(it.image),
          qty: Number(it.quantity || 1),
          price: Number(it.price || 0),
          mrp: Number(it.mrp || it.price || 0),
        }))
      : [],
  }
}

export function StoreProvider({ children }) {
  const [products, setProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')
  const [coupons, setCoupons] = useState([])

  const [user, setUser] = useState(null)
  const [cart, setCart] = useState([])
  const [wishlist, setWishlist] = useState([])
  const [orders, setOrders] = useState([])
  const [addresses, setAddresses] = useState([])
  const [wallet, setWallet] = useState({ balance: 0, coinBalance: 0, transactions: [], coinTransactions: [] })
  const [appliedCoupon, setAppliedCoupon] = useState('')
  const [reviews, setReviews] = useState({})

  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authModalReason, setAuthModalReason] = useState('')
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false)
  const [toasts, setToasts] = useState([])

  const pendingActionRef = useRef(null)

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    setToasts((prev) => [...prev.slice(-3), { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3400)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const resetUserCollections = useCallback(() => {
    setCart([])
    setWishlist([])
    setOrders([])
    setAddresses([])
    setWallet({ balance: 0, coinBalance: 0, transactions: [], coinTransactions: [] })
    setAppliedCoupon('')
  }, [])

  const syncCartFromApi = useCallback(async () => {
    const res = await apiRequest('/api/v1/cart')
    const data = res?.data || {}
    setCart(Array.isArray(data.items) ? data.items.map(normalizeCartItem) : [])
    setAppliedCoupon(data.applied_coupon_code || '')
  }, [])

  const syncWalletFromApi = useCallback(async () => {
    const res = await apiRequest('/api/v1/wallet')
    const data = res?.data || {}
    setWallet({
      balance: Number(data.balance || 0),
      coinBalance: Number(data.coin_balance || 0),
      transactions: Array.isArray(data.transactions) ? data.transactions : [],
      coinTransactions: Array.isArray(data.coin_transactions) ? data.coin_transactions : [],
    })
  }, [])

  const syncAllUserData = useCallback(async () => {
    if (!getAuthToken()) return
    const [cartRes, wishRes, ordersRes, addrRes, walletRes] = await Promise.all([
      apiRequest('/api/v1/cart').catch(() => ({ data: {} })),
      apiRequest('/api/v1/users/wishlist').catch(() => ({ data: [] })),
      apiRequest('/api/v1/orders').catch(() => ({ data: [] })),
      apiRequest('/api/v1/users/addresses').catch(() => ({ data: [] })),
      apiRequest('/api/v1/wallet').catch(() => ({ data: {} })),
    ])

    const cartData = cartRes?.data || {}
    setCart(Array.isArray(cartData.items) ? cartData.items.map(normalizeCartItem) : [])
    setAppliedCoupon(cartData.applied_coupon_code || '')

    const wishItems = Array.isArray(wishRes?.data) ? wishRes.data : []
    setWishlist(wishItems.map(normalizeBackendProduct))

    const orderItems = Array.isArray(ordersRes?.data) ? ordersRes.data : []
    setOrders(orderItems.map(normalizeOrder))

    const addrItems = Array.isArray(addrRes?.data) ? addrRes.data : []
    setAddresses(addrItems.map(normalizeAddress))

    const walletData = walletRes?.data || {}
    setWallet({
      balance: Number(walletData.balance || 0),
      coinBalance: Number(walletData.coin_balance || 0),
      transactions: Array.isArray(walletData.transactions) ? walletData.transactions : [],
      coinTransactions: Array.isArray(walletData.coin_transactions) ? walletData.coin_transactions : [],
    })
  }, [])

  // Load live catalog & coupons from backend (no default/FakeStore fallback)
  useEffect(() => {
    let mounted = true
    Promise.all([fetchAllProducts(true), fetchPublicCoupons().catch(() => [])])
      .then(([list, couponList]) => {
        if (!mounted) return
        setProducts(list)
        setCoupons(couponList)
        setProductsError('')
      })
      .catch((err) => {
        if (!mounted) return
        setProducts([])
        setProductsError(err.message || 'Unable to connect to store API.')
      })
      .finally(() => {
        if (mounted) setProductsLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  // Restore authenticated session from JWT token if present
  useEffect(() => {
    if (!getAuthToken()) return
    apiRequest('/api/v1/auth/me')
      .then(async (res) => {
        const activeUser = normalizeUser(res?.data)
        setUser(activeUser)
        await syncAllUserData()
      })
      .catch(() => {
        setAuthToken('')
        setUser(null)
        resetUserCollections()
      })
  }, [syncAllUserData, resetUserCollections])

  const openAuthModal = useCallback((reason = '', onSuccess = null) => {
    pendingActionRef.current = onSuccess
    setAuthModalReason(reason)
    setAuthModalOpen(true)
  }, [])

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false)
    setAuthModalReason('')
  }, [])

  const runPendingAction = useCallback((signedInUser) => {
    const fn = pendingActionRef.current
    pendingActionRef.current = null
    if (typeof fn === 'function') {
      setTimeout(() => fn(signedInUser), 40)
    }
  }, [])

  const signIn = useCallback(
    async ({ email, password }) => {
      try {
        const res = await apiRequest('/api/v1/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier: (email || '').trim(), password }),
        })
        const token = res?.data?.access_token
        const activeUser = normalizeUser(res?.data?.user)
        if (!token || !activeUser) {
          return { ok: false, error: 'Invalid authentication response from server.' }
        }
        setAuthToken(token)
        setUser(activeUser)
        await syncAllUserData()
        setAuthModalOpen(false)
        addToast(`Welcome back, ${activeUser.name}!`, 'success')
        runPendingAction(activeUser)
        return { ok: true, user: activeUser }
      } catch (err) {
        return { ok: false, error: err.message || 'Sign in failed.' }
      }
    },
    [addToast, syncAllUserData, runPendingAction]
  )

  const signUp = useCallback(
    async ({ name, email, phone, password }) => {
      try {
        const res = await apiRequest('/api/v1/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: (name || '').trim(),
            email: (email || '').trim(),
            mobile: (phone || '').trim() || undefined,
            password,
          }),
        })
        const token = res?.data?.access_token
        const activeUser = normalizeUser(res?.data?.user)
        if (!token || !activeUser) {
          return { ok: false, error: 'Invalid registration response from server.' }
        }
        setAuthToken(token)
        setUser(activeUser)
        await syncAllUserData()
        setAuthModalOpen(false)
        addToast(res?.message || 'Account created successfully!', 'success')
        runPendingAction(activeUser)
        return { ok: true, user: activeUser }
      } catch (err) {
        return { ok: false, error: err.message || 'Registration failed.' }
      }
    },
    [addToast, syncAllUserData, runPendingAction]
  )

  const signOut = useCallback(async () => {
    if (getAuthToken()) {
      await apiRequest('/api/v1/auth/logout', { method: 'POST' }).catch(() => {})
    }
    setAuthToken('')
    setUser(null)
    resetUserCollections()
    setCartDrawerOpen(false)
    addToast('You have been signed out.', 'info')
  }, [addToast, resetUserCollections])

  const updateUserProfile = useCallback(
    async (updates) => {
      if (!user) return
      try {
        const payload = {
          ...(updates.name !== undefined ? { name: updates.name } : {}),
          ...(updates.phone !== undefined || updates.mobile !== undefined
            ? { mobile: updates.mobile ?? updates.phone }
            : {}),
          ...(updates.city !== undefined ? { city: updates.city } : {}),
        }
        const res = await apiRequest('/api/v1/users/profile', {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
        setUser(normalizeUser(res?.data))
        addToast('Profile updated successfully.', 'success')
      } catch (err) {
        addToast(err.message || 'Could not update profile.', 'error')
      }
    },
    [user, addToast]
  )

  const updateUserSettings = useCallback(
    async (newSettings) => {
      if (!user) return
      try {
        const res = await apiRequest('/api/v1/users/settings', {
          method: 'PUT',
          body: JSON.stringify(newSettings),
        })
        setUser((prev) => (prev ? { ...prev, settings: res?.data || { ...prev.settings, ...newSettings } } : prev))
        addToast('Preferences saved.', 'success')
      } catch (err) {
        addToast(err.message || 'Could not save preferences.', 'error')
      }
    },
    [user, addToast]
  )

  const requireAuth = useCallback(
    (reason, action) => {
      if (user) {
        action(user)
        return true
      }
      openAuthModal(reason, action)
      return false
    },
    [user, openAuthModal]
  )

  const addToCart = useCallback(
    (product, qty = 1, variant = null, openDrawer = false) => {
      return requireAuth('Sign in to add items to your RdsRoyal cart.', async () => {
        try {
          const opt = Array.isArray(product.variantOptions)
            ? product.variantOptions.find((v) => v.label === variant) || product.variantOptions[0]
            : null
          const res = await apiRequest('/api/v1/cart/items', {
            method: 'POST',
            body: JSON.stringify({
              product_id: Number(product.id),
              variant_id: opt?.id ?? null,
              quantity: qty,
            }),
          })
          const data = res?.data || {}
          setCart(Array.isArray(data.items) ? data.items.map(normalizeCartItem) : [])
          setAppliedCoupon(data.applied_coupon_code || '')
          addToast(`Added "${product.title.slice(0, 28)}" to cart`, 'success')
          if (openDrawer) setCartDrawerOpen(true)
        } catch (err) {
          addToast(err.message || 'Could not add item to cart.', 'error')
        }
      })
    },
    [requireAuth, addToast]
  )

  const updateCartQty = useCallback(
    async (id, variant, delta) => {
      const target = cart.find((item) => item.id === id && item.variant === variant)
      if (!target || !target.cartItemId) return
      const nextQty = target.qty + delta
      try {
        if (nextQty <= 0) {
          const res = await apiRequest(`/api/v1/cart/items/${target.cartItemId}`, { method: 'DELETE' })
          const data = res?.data || {}
          setCart(Array.isArray(data.items) ? data.items.map(normalizeCartItem) : [])
          setAppliedCoupon(data.applied_coupon_code || '')
        } else {
          const res = await apiRequest(`/api/v1/cart/items/${target.cartItemId}`, {
            method: 'PUT',
            body: JSON.stringify({ quantity: nextQty }),
          })
          const data = res?.data || {}
          setCart(Array.isArray(data.items) ? data.items.map(normalizeCartItem) : [])
          setAppliedCoupon(data.applied_coupon_code || '')
        }
      } catch (err) {
        addToast(err.message || 'Could not update cart quantity.', 'error')
      }
    },
    [cart, addToast]
  )

  const removeFromCart = useCallback(
    async (id, variant) => {
      const target = cart.find((item) => item.id === id && item.variant === variant)
      if (!target || !target.cartItemId) return
      try {
        const res = await apiRequest(`/api/v1/cart/items/${target.cartItemId}`, { method: 'DELETE' })
        const data = res?.data || {}
        setCart(Array.isArray(data.items) ? data.items.map(normalizeCartItem) : [])
        setAppliedCoupon(data.applied_coupon_code || '')
        addToast('Removed item from cart.', 'info')
      } catch (err) {
        addToast(err.message || 'Could not remove item.', 'error')
      }
    },
    [cart, addToast]
  )

  const clearCart = useCallback(async () => {
    try {
      await apiRequest('/api/v1/cart', { method: 'DELETE' })
      setCart([])
      setAppliedCoupon('')
    } catch (err) {
      addToast(err.message || 'Could not clear cart.', 'error')
    }
  }, [addToast])

  const toggleWishlist = useCallback(
    (product) => {
      return requireAuth('Sign in to save favorites to your wishlist.', async () => {
        try {
          await apiRequest(`/api/v1/users/wishlist/${Number(product.id)}`, { method: 'POST' })
          const wishRes = await apiRequest('/api/v1/users/wishlist')
          const items = Array.isArray(wishRes?.data) ? wishRes.data : []
          const normalized = items.map(normalizeBackendProduct)
          setWishlist(normalized)
          const nowLiked = normalized.some((i) => i.id === Number(product.id))
          addToast(
            nowLiked ? `Saved "${product.title.slice(0, 26)}" to favorites` : 'Removed from favorites.',
            nowLiked ? 'success' : 'info'
          )
        } catch (err) {
          addToast(err.message || 'Could not update wishlist.', 'error')
        }
      })
    },
    [requireAuth, addToast]
  )

  const isInWishlist = useCallback(
    (productId) => wishlist.some((i) => i.id === Number(productId)),
    [wishlist]
  )

  const applyCoupon = useCallback(
    async (code) => {
      if (!user) {
        addToast('Sign in to apply a coupon.', 'error')
        return { valid: false, message: 'Sign in required' }
      }
      try {
        const res = await apiRequest('/api/v1/cart/apply-coupon', {
          method: 'POST',
          body: JSON.stringify({ code: (code || '').trim().toUpperCase() }),
        })
        const data = res?.data || {}
        setCart(Array.isArray(data.items) ? data.items.map(normalizeCartItem) : [])
        setAppliedCoupon(data.applied_coupon_code || '')
        const msg = res?.message || 'Coupon applied!'
        addToast(msg, 'success')
        return { valid: true, message: msg }
      } catch (err) {
        const msg = err.message || 'Invalid coupon code.'
        addToast(msg, 'error')
        return { valid: false, message: msg }
      }
    },
    [user, addToast]
  )

  const removeCoupon = useCallback(async () => {
    try {
      const res = await apiRequest('/api/v1/cart/coupon', { method: 'DELETE' })
      const data = res?.data || {}
      setCart(Array.isArray(data.items) ? data.items.map(normalizeCartItem) : [])
      setAppliedCoupon('')
      addToast('Coupon removed.', 'info')
    } catch (err) {
      addToast(err.message || 'Could not remove coupon.', 'error')
    }
  }, [addToast])

  const addAddress = useCallback(
    async (addr) => {
      try {
        const res = await apiRequest('/api/v1/users/addresses', {
          method: 'POST',
          body: JSON.stringify({
            label: addr.label || 'Home',
            full_name: addr.fullName || addr.full_name || '',
            phone: addr.phone || '',
            line1: addr.line1 || '',
            city: addr.city || '',
            state: addr.state || '',
            pincode: addr.pincode || '',
            is_default: Boolean(addr.isDefault ?? addr.is_default),
          }),
        })
        const saved = normalizeAddress(res?.data || {})
        const listRes = await apiRequest('/api/v1/users/addresses')
        setAddresses(Array.isArray(listRes?.data) ? listRes.data.map(normalizeAddress) : [saved])
        addToast('Delivery address saved.', 'success')
        return saved
      } catch (err) {
        addToast(err.message || 'Could not save address.', 'error')
        return null
      }
    },
    [addToast]
  )

  const deleteAddress = useCallback(
    async (id) => {
      try {
        await apiRequest(`/api/v1/users/addresses/${id}`, { method: 'DELETE' })
        setAddresses((prev) => prev.filter((a) => a.id !== id))
        addToast('Address removed.', 'info')
      } catch (err) {
        addToast(err.message || 'Could not remove address.', 'error')
      }
    },
    [addToast]
  )

  const addMoneyToWallet = useCallback(
    async (amount, label = 'Wallet Top-up') => {
      const num = Math.max(0, Math.round(Number(amount) || 0))
      if (!num || !user) return
      try {
        await apiRequest('/api/v1/wallet/topup', {
          method: 'POST',
          body: JSON.stringify({ amount: num, label }),
        })
        await syncWalletFromApi()
        addToast(`₹${num.toLocaleString('en-IN')} added to your Royal Wallet!`, 'success')
      } catch (err) {
        addToast(err.message || 'Wallet top-up failed.', 'error')
      }
    },
    [user, addToast, syncWalletFromApi]
  )

  const placeOrder = useCallback(
    async ({ address, paymentMethod, useWallet = false, upiId = '', notes = '' }) => {
      if (!user || cart.length === 0) return null
      try {
        const res = await apiRequest('/api/v1/orders/checkout', {
          method: 'POST',
          body: JSON.stringify({
            address_id: address?.id || null,
            payment_method: paymentMethod,
            use_wallet: Boolean(useWallet),
            coupon_code: appliedCoupon || null,
            upi_id: paymentMethod === 'UPI' ? upiId : null,
            notes: notes || '',
          }),
        })
        const created = normalizeOrder(res?.data || {})
        setOrders((prev) => [created, ...prev])
        await Promise.all([syncCartFromApi(), syncWalletFromApi()])
        addToast(`Order ${created.id} confirmed!`, 'success')
        return created
      } catch (err) {
        addToast(err.message || 'Checkout failed.', 'error')
        return null
      }
    },
    [user, cart.length, appliedCoupon, addToast, syncCartFromApi, syncWalletFromApi]
  )

  const advanceOrderStatus = useCallback(
    async (orderId) => {
      try {
        const res = await apiRequest(`/api/v1/orders/${encodeURIComponent(orderId)}/advance`, {
          method: 'PATCH',
        })
        const updated = normalizeOrder(res?.data || {})
        setOrders((prev) => prev.map((o) => (o.id === orderId || o.orderNumber === orderId ? updated : o)))
        addToast(`Tracking updated for ${orderId}.`, 'info')
        return updated
      } catch (err) {
        addToast(err.message || 'Could not update order status.', 'error')
        return null
      }
    },
    [addToast]
  )

  const cancelOrder = useCallback(
    async (orderId) => {
      try {
        const res = await apiRequest(`/api/v1/orders/${encodeURIComponent(orderId)}/cancel`, {
          method: 'POST',
        })
        const updated = normalizeOrder(res?.data || {})
        setOrders((prev) => prev.map((o) => (o.id === orderId || o.orderNumber === orderId ? updated : o)))
        await syncWalletFromApi()
        addToast(res?.message || `Order ${orderId} cancelled.`, 'info')
      } catch (err) {
        addToast(err.message || 'Could not cancel order.', 'error')
      }
    },
    [addToast, syncWalletFromApi]
  )

  const loadProductReviews = useCallback(async (productId) => {
    try {
      const list = await fetchProductReviewsApi(productId)
      const mapped = list.map((r) => ({
        id: r.id,
        author: r.author || r.user_name || 'Verified Shopper',
        rating: Number(r.rating || 5),
        comment: r.comment || '',
        date: r.created_at
          ? new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
          : '',
      }))
      setReviews((prev) => ({ ...prev, [productId]: mapped }))
    } catch {
      // ignore review fetch failures silently
    }
  }, [])

  const addProductReview = useCallback(
    async (productId, { rating, comment }) => {
      if (!user) {
        openAuthModal('Sign in to post a product review.')
        return
      }
      try {
        await createProductReviewApi(productId, { rating, comment })
        await loadProductReviews(productId)
        addToast('Thank you! Your review has been submitted.', 'success')
      } catch (err) {
        addToast(err.message || 'Could not submit review.', 'error')
      }
    },
    [user, openAuthModal, loadProductReviews, addToast]
  )

  const cartPricing = useMemo(
    () => calculateCartPricing(cart, appliedCoupon, 0, 'COD', coupons),
    [cart, appliedCoupon, coupons]
  )

  const value = {
    products,
    productsLoading,
    productsError,
    coupons,
    user,
    cart,
    cartPricing,
    wishlist,
    orders,
    addresses,
    wallet,
    appliedCoupon,
    reviews,
    authModalOpen,
    authModalReason,
    cartDrawerOpen,
    setCartDrawerOpen,
    toasts,
    addToast,
    dismissToast,
    openAuthModal,
    closeAuthModal,
    signIn,
    signUp,
    signOut,
    updateUserProfile,
    updateUserSettings,
    requireAuth,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    toggleWishlist,
    isInWishlist,
    applyCoupon,
    removeCoupon,
    addAddress,
    deleteAddress,
    addMoneyToWallet,
    placeOrder,
    advanceOrderStatus,
    cancelOrder,
    loadProductReviews,
    addProductReview,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
