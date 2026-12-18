import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../Context/storeCtx'
import { formatINR } from '../Services/Api'

export default function Cart() {
  const navigate = useNavigate()
  const {
    user,
    cart,
    cartPricing,
    updateCartQty,
    removeFromCart,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    coupons,
    openAuthModal,
  } = useStore()
  const [couponInput, setCouponInput] = useState('')

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 shadow-sm">
          <p className="text-4xl mb-3">🔐</p>
          <h1 className="text-2xl font-extrabold text-slate-900">Sign in to view your Cart</h1>
          <p className="text-sm text-slate-600 mt-2 mb-6">
            Your RdsRoyal cart, saved coupons &amp; Cash on Delivery checkout are synced to your account.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('Sign in to access your shopping cart.')}
            className="px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-indigo-700 transition cursor-pointer"
          >
            Sign In Now
          </button>
        </div>
      </div>
    )
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 shadow-sm">
          <p className="text-4xl mb-3">🛒</p>
          <h1 className="text-2xl font-extrabold text-slate-900">Your cart is empty</h1>
          <p className="text-sm text-slate-600 mt-2 mb-6">
            Add apparel, watches, mobiles, stationery, or gift boxes to get started.
          </p>
          <Link
            to="/products"
            className="inline-block px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-indigo-700 transition"
          >
            Explore Products
          </Link>
        </div>
      </div>
    )
  }

  const handleApply = async (e) => {
    e.preventDefault()
    if (!couponInput.trim()) return
    const res = await applyCoupon(couponInput)
    if (res?.valid) setCouponInput('')
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-6">
        Shopping Cart ({cartPricing.itemCount} items)
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Cart Items */}
        <div className="lg:col-span-8 space-y-4">
          {cart.map((item) => (
            <div
              key={`${item.id}-${item.variant}`}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center"
            >
              <Link
                to={`/products/${item.id}`}
                className="w-24 h-24 rounded-xl bg-slate-50 border border-slate-100 p-2 flex items-center justify-center shrink-0"
              >
                <img src={item.image} alt={item.title} className="max-h-full max-w-full object-contain" />
              </Link>

              <div className="flex-1 min-w-0">
                <Link
                  to={`/products/${item.id}`}
                  className="text-base font-bold text-slate-900 hover:text-indigo-700 line-clamp-2"
                >
                  {item.title}
                </Link>
                <p className="text-xs text-slate-500 mt-1">
                  Option: <span className="font-semibold text-slate-700">{item.variant}</span> •{' '}
                  <span className="text-emerald-700 font-semibold">Cash on Delivery Eligible</span>
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <div className="inline-flex items-center border border-slate-300 rounded-xl bg-slate-50">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, item.variant, -1)}
                      className="w-8 h-8 font-bold text-slate-700 hover:bg-slate-200 rounded-l-xl cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-xs font-bold tabular-nums">{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, item.variant, 1)}
                      className="w-8 h-8 font-bold text-slate-700 hover:bg-slate-200 rounded-r-xl cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.id, item.variant)}
                    className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>

              <div className="text-right self-end sm:self-center">
                <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                  {formatINR(item.price * item.qty)}
                </p>
                {item.mrp > item.price && (
                  <p className="text-xs text-slate-400 line-through tabular-nums">
                    {formatINR(item.mrp * item.qty)}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Right Summary */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5 sticky top-28">
            <h2 className="text-lg font-extrabold text-slate-900">Order Summary</h2>

            {appliedCoupon ? (
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                <span className="font-bold text-emerald-800">
                  ✓ {appliedCoupon} (−{formatINR(cartPricing.couponDiscount)})
                </span>
                <button
                  type="button"
                  onClick={removeCoupon}
                  className="text-rose-600 font-bold hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div>
                <form onSubmit={handleApply} className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Enter coupon code"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold uppercase"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-indigo-700 transition cursor-pointer"
                  >
                    Apply
                  </button>
                </form>
                {coupons.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    {coupons.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => applyCoupon(c.code)}
                        className="w-full text-left px-3 py-2 rounded-xl border border-dashed border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50 text-[11px] flex items-center justify-between cursor-pointer"
                      >
                        <span>
                          <strong className="text-indigo-800">{c.code}</strong> — {c.title}
                        </span>
                        <span className="font-bold text-indigo-600">Apply</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2 text-sm text-slate-600 pt-2 border-t border-slate-100">
              <div className="flex justify-between">
                <span>MRP Total</span>
                <span className="tabular-nums">{formatINR(cartPricing.mrpTotal)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Product Discount</span>
                <span className="font-semibold tabular-nums">−{formatINR(cartPricing.productDiscount)}</span>
              </div>
              {cartPricing.couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon ({appliedCoupon})</span>
                  <span className="font-semibold tabular-nums">−{formatINR(cartPricing.couponDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Express Shipping</span>
                <span className="font-semibold text-slate-900">
                  {cartPricing.shippingFee === 0 ? 'FREE' : formatINR(cartPricing.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-slate-200 text-base font-extrabold text-slate-900">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(cartPricing.netPayable)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold text-sm shadow-lg transition cursor-pointer"
            >
              Proceed to Checkout (COD / Online) →
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
