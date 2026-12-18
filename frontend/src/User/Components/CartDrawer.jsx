import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Minus, Plus, ShoppingBag, Tag, X } from 'lucide-react'
import { useStore } from '../Context/storeCtx'
import { formatINR } from '../Services/Api'

export default function CartDrawer() {
  const navigate = useNavigate()
  const {
    cart,
    cartPricing,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQty,
    removeFromCart,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    coupons,
  } = useStore()
  const [couponInput, setCouponInput] = useState('')

  if (!cartDrawerOpen) return null

  const handleApplyCoupon = async (e) => {
    e.preventDefault()
    if (!couponInput.trim()) return
    const res = await applyCoupon(couponInput)
    if (res?.valid) setCouponInput('')
  }

  return (
    <div className="fixed inset-0 z-[75] flex justify-end bg-slate-950/50 backdrop-blur-[2px]">
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-slate-200"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Cart"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Your Royal Cart ({cartPricing.itemCount})
            </h2>
            <p className="text-xs text-slate-500">Cash on Delivery &amp; Express Dispatch available</p>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close cart"
            className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        {cart.length > 0 && (
          <div className="px-5 py-3 bg-indigo-50/70 border-b border-indigo-100">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-900 mb-1.5">
              {cartPricing.amountToFreeShipping > 0 ? (
                <span>
                  Add {formatINR(cartPricing.amountToFreeShipping)} more for{' '}
                  <strong className="text-emerald-700">FREE Express Delivery</strong>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Unlocked FREE Express Delivery!</span>
                </span>
              )}
              <span>{cartPricing.freeShippingProgress}%</span>
            </div>
            <div className="w-full h-1.5 bg-indigo-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-600 to-emerald-500 transition-all duration-300"
                style={{ width: `${cartPricing.freeShippingProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <p className="text-base font-bold text-slate-900">Your cart is empty</p>
              <p className="text-xs text-slate-500 mt-1 mb-5">
                Explore apparel, watches, mobiles, stationery &amp; gifts.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false)
                  navigate('/products')
                }}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-700 transition"
              >
                Browse Catalog
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={`${item.id}-${item.variant}`}
                className="flex gap-3.5 p-3 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition"
              >
                <div className="w-20 h-20 rounded-lg bg-slate-50 border border-slate-100 p-1.5 flex-shrink-0 flex items-center justify-center">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 line-clamp-2 leading-snug">
                      {item.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id, item.variant)}
                      aria-label="Remove item"
                      className="text-slate-400 hover:text-rose-600 p-1 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Variant: <span className="font-medium text-slate-700">{item.variant}</span>
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.variant, -1)}
                        aria-label="Decrease quantity"
                        className="w-7 h-7 flex items-center justify-center text-slate-700 hover:bg-slate-200 rounded-l-lg cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center text-xs font-bold tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.variant, 1)}
                        aria-label="Increase quantity"
                        className="w-7 h-7 flex items-center justify-center text-slate-700 hover:bg-slate-200 rounded-r-lg cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatINR(item.price * item.qty)}
                      </p>
                      {item.mrp > item.price && (
                        <p className="text-[11px] text-slate-400 line-through tabular-nums">
                          {formatINR(item.mrp * item.qty)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Coupon + Summary Footer */}
        {cart.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 p-5 space-y-3">
            {appliedCoupon ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                  <Tag className="w-3.5 h-3.5" />
                  <span>{appliedCoupon} applied (−{formatINR(cartPricing.couponDiscount)})</span>
                </span>
                <button
                  type="button"
                  onClick={removeCoupon}
                  className="text-rose-600 font-semibold hover:underline"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div>
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Coupon code (e.g. ROYAL10)"
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-700 transition"
                  >
                    Apply
                  </button>
                </form>
                {coupons.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {coupons.slice(0, 3).map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => applyCoupon(c.code)}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white border border-dashed border-indigo-300 text-indigo-700 hover:bg-indigo-50"
                      >
                        {c.code}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatINR(cartPricing.subtotal)}
                </span>
              </div>
              {cartPricing.couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon Savings</span>
                  <span className="font-semibold tabular-nums">
                    −{formatINR(cartPricing.couponDiscount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Delivery (COD Eligible)</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {cartPricing.shippingFee === 0 ? 'FREE' : formatINR(cartPricing.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold text-slate-900">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(cartPricing.netPayable)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false)
                  navigate('/cart')
                }}
                className="py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold hover:bg-slate-100 transition"
              >
                View Full Cart
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false)
                  navigate('/checkout')
                }}
                className="py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white text-xs font-bold shadow-md transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Checkout (COD)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
