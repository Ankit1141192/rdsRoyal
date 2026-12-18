// Business logic: Coupons, Discounts, Delivery/COD Eligibility, Tax & Checkout Pricing

export const FREE_SHIPPING_THRESHOLD = 999
export const STANDARD_SHIPPING_FEE = 79
export const COD_HANDLING_FEE = 0
export const WELCOME_WALLET_BONUS = 500

// No hardcoded default coupons — live coupons are loaded from GET /api/v1/coupons
export const AVAILABLE_COUPONS = []

export function validateAndComputeCoupon(code, subtotal, couponsList = AVAILABLE_COUPONS) {
  const normalized = (code || '').trim().toUpperCase()
  if (!normalized) {
    return { valid: false, discount: 0, freeShipping: false, message: 'Enter a coupon code.' }
  }

  const coupon = (couponsList || []).find((c) => c.code === normalized)
  if (!coupon) {
    return {
      valid: false,
      discount: 0,
      freeShipping: false,
      message: `Coupon "${normalized}" is invalid or expired.`,
    }
  }

  if (subtotal < coupon.minOrder) {
    const gap = Math.ceil(coupon.minOrder - subtotal)
    return {
      valid: false,
      discount: 0,
      freeShipping: false,
      message: `Add ₹${gap.toLocaleString('en-IN')} more to unlock ${coupon.code}.`,
    }
  }

  if (coupon.type === 'freeship') {
    return {
      valid: true,
      coupon,
      discount: 0,
      freeShipping: true,
      message: `${coupon.code} applied! Express shipping is now FREE.`,
    }
  }

  let discount = 0
  if (coupon.type === 'percent') {
    const raw = Math.round((subtotal * coupon.value) / 100)
    discount = coupon.maxDiscount > 0 ? Math.min(raw, coupon.maxDiscount) : raw
  } else if (coupon.type === 'flat') {
    discount = Math.min(coupon.value, subtotal)
  }

  return {
    valid: true,
    coupon,
    discount,
    freeShipping: false,
    message: `${coupon.code} applied! You save ₹${discount.toLocaleString('en-IN')}.`,
  }
}

export function calculateCartPricing(
  cartItems,
  couponCode = '',
  useWalletBalance = 0,
  paymentMethod = 'COD',
  couponsList = AVAILABLE_COUPONS
) {
  const itemCount = cartItems.reduce((sum, item) => sum + (item.qty || 1), 0)
  const mrpTotal = cartItems.reduce((sum, item) => sum + (item.mrp || item.price) * (item.qty || 1), 0)
  const subtotal = cartItems.reduce((sum, item) => sum + item.price * (item.qty || 1), 0)
  const productDiscount = Math.max(0, mrpTotal - subtotal)

  const couponResult = couponCode ? validateAndComputeCoupon(couponCode, subtotal, couponsList) : null
  const couponDiscount = couponResult?.valid ? couponResult.discount : 0
  const freeShippingByCoupon = Boolean(couponResult?.valid && couponResult.freeShipping)

  const afterCoupon = Math.max(0, subtotal - couponDiscount)
  const shippingFee =
    subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD || freeShippingByCoupon
      ? 0
      : STANDARD_SHIPPING_FEE

  const codFee = paymentMethod === 'COD' ? COD_HANDLING_FEE : 0
  const grossPayable = afterCoupon + shippingFee + codFee
  const walletUsed = Math.min(Math.max(0, useWalletBalance), grossPayable)
  const netPayable = Math.max(0, grossPayable - walletUsed)

  const includedGst = Math.round(afterCoupon - afterCoupon / 1.12)
  const totalSavings = productDiscount + couponDiscount + (shippingFee === 0 && subtotal > 0 ? STANDARD_SHIPPING_FEE : 0)
  const freeShippingProgress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100))
  const amountToFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal)
  const loyaltyReward = Math.round(afterCoupon * 0.02)

  return {
    itemCount,
    mrpTotal,
    subtotal,
    productDiscount,
    couponResult,
    couponDiscount,
    shippingFee,
    codFee,
    walletUsed,
    netPayable,
    includedGst,
    totalSavings,
    freeShippingProgress,
    amountToFreeShipping,
    loyaltyReward,
  }
}

export function checkPincodeServiceability(pincode) {
  const clean = String(pincode || '').replace(/\D/g, '')
  if (clean.length !== 6) {
    return { valid: false, message: 'Enter a valid 6-digit Indian pincode.' }
  }
  const isKanpur = clean.startsWith('208')
  const isUP = clean.startsWith('20') || clean.startsWith('22') || clean.startsWith('21')
  return {
    valid: true,
    pincode: clean,
    codAvailable: true,
    deliveryDays: isKanpur ? 'Next-day Express Delivery (Kanpur Hub)' : isUP ? '2–3 Business Days' : '3–5 Business Days',
    cityHint: isKanpur ? 'Kanpur, Uttar Pradesh' : isUP ? 'Uttar Pradesh' : 'Pan-India Express',
  }
}

export const ORDER_TIMELINE_STEPS = [
  { key: 'PLACED', label: 'Order Placed', subtitle: 'Confirmed & queued for dispatch' },
  { key: 'PACKED', label: 'Packed at Kanpur Hub', subtitle: 'Quality checked & royal gift-sealed' },
  { key: 'SHIPPED', label: 'In Transit', subtitle: 'Handed over to Royal Express courier' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', subtitle: 'Executive is on the way (COD Ready)' },
  { key: 'DELIVERED', label: 'Delivered', subtitle: 'Package handed over safely' },
]
