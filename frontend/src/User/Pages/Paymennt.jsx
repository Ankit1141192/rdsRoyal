import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../Context/storeCtx'
import { formatINR } from '../Services/Api'
import { calculateCartPricing } from '../Services/businessLogic'

export default function Paymennt() {
  const navigate = useNavigate()
  const {
    user,
    cart,
    addresses,
    addAddress,
    wallet,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    coupons,
    placeOrder,
    openAuthModal,
  } = useStore()

  const [selectedAddressId, setSelectedAddressId] = useState(() => addresses[0]?.id || '')
  const [showNewAddress, setShowNewAddress] = useState(false)
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    fullName: user?.name || '',
    phone: user?.phone || '',
    line1: '',
    city: 'Kanpur',
    state: 'Uttar Pradesh',
    pincode: '208001',
    isDefault: true,
  })

  const [paymentMethod, setPaymentMethod] = useState('COD') // 'COD' | 'UPI' | 'CARD' | 'WALLET'
  const [useWallet, setUseWallet] = useState(false)
  const [upiId, setUpiId] = useState('')
  const [orderNotes, setOrderNotes] = useState('')
  const [couponInput, setCouponInput] = useState('')
  const [error, setError] = useState('')

  const activeAddress = useMemo(
    () => addresses.find((a) => a.id === selectedAddressId) || addresses[0] || null,
    [addresses, selectedAddressId]
  )

  const pricing = useMemo(() => {
    const walletCredit = useWallet || paymentMethod === 'WALLET' ? wallet.balance : 0
    return calculateCartPricing(cart, appliedCoupon, walletCredit, paymentMethod, coupons)
  }, [cart, appliedCoupon, useWallet, paymentMethod, wallet.balance, coupons])

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 shadow-sm">
          <p className="text-4xl mb-3">🔐</p>
          <h1 className="text-2xl font-extrabold text-slate-900">Sign in to Checkout</h1>
          <p className="text-sm text-slate-600 mt-2 mb-6">
            Sign in to select your delivery address and place Cash on Delivery orders.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('Sign in to complete your order.')}
            className="px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-indigo-700 transition cursor-pointer"
          >
            Sign In to Continue
          </button>
        </div>
      </div>
    )
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 shadow-sm">
          <p className="text-4xl mb-3">🛍️</p>
          <h1 className="text-2xl font-extrabold text-slate-900">Nothing to Checkout</h1>
          <p className="text-sm text-slate-600 mt-2 mb-6">
            Your cart is empty. Browse products to place a Cash on Delivery order.
          </p>
          <Link
            to="/products"
            className="inline-block px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold"
          >
            Shop Now
          </Link>
        </div>
      </div>
    )
  }

  const handleSaveAddress = async (e) => {
    e.preventDefault()
    if (!addrForm.line1.trim() || !addrForm.pincode.trim()) return
    const saved = await addAddress(addrForm)
    if (saved) {
      setSelectedAddressId(saved.id)
      setShowNewAddress(false)
      setAddrForm({ ...addrForm, line1: '' })
    }
  }

  const handlePlaceOrder = async () => {
    setError('')
    if (!activeAddress) {
      setError('Please add or select a delivery address.')
      return
    }
    if (paymentMethod === 'UPI' && !upiId.includes('@')) {
      setError('Enter a valid UPI ID (e.g. name@okaxis).')
      return
    }
    if (paymentMethod === 'WALLET' && pricing.netPayable > 0) {
      setError('Wallet balance is lower than total payable. Enable Cash on Delivery for the remaining amount or add money to Wallet.')
      return
    }

    const order = await placeOrder({
      address: activeAddress,
      paymentMethod,
      useWallet: useWallet || paymentMethod === 'WALLET',
      upiId,
      notes: orderNotes,
    })

    if (order) {
      navigate(`/account/orders/${order.id}?confirmed=1`)
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
          Secure RdsRoyal Checkout
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
          Delivery &amp; Payment (Cash on Delivery Ready)
        </h1>
      </div>

      {error && (
        <div className="mb-6 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Steps */}
        <div className="lg:col-span-8 space-y-6">
          {/* Step 1: Delivery Address */}
          <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-slate-900">1. Delivery Address</h2>
              <button
                type="button"
                onClick={() => setShowNewAddress((v) => !v)}
                className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
              >
                {showNewAddress ? 'Cancel' : '+ Add New Address'}
              </button>
            </div>

            {showNewAddress && (
              <form
                onSubmit={handleSaveAddress}
                className="mb-5 p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={addrForm.fullName}
                  onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="tel"
                  required
                  placeholder="Phone Number"
                  value={addrForm.phone}
                  onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="House No, Street, Landmark"
                  value={addrForm.line1}
                  onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
                  className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={addrForm.city}
                  onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="6-digit Pincode"
                  value={addrForm.pincode}
                  onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                  >
                    Save Address
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {addresses.map((addr) => {
                const selected = activeAddress?.id === addr.id
                return (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => setSelectedAddressId(addr.id)}
                    className={`text-left p-4 rounded-2xl border-2 transition cursor-pointer ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50/40'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-slate-900 text-white">
                        {addr.label}
                      </span>
                      {selected && <span className="text-xs font-bold text-indigo-700">✓ Selected</span>}
                    </div>
                    <p className="text-sm font-bold text-slate-900 mt-2">{addr.fullName}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{addr.line1}</p>
                    <p className="text-xs text-slate-600">
                      {addr.city}, {addr.state} — {addr.pincode}
                    </p>
                    <p className="text-xs font-semibold text-slate-700 mt-1.5">{addr.phone}</p>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Step 2: Payment Method (COD First-Class!) */}
          <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">2. Payment Method</h2>

            {/* Wallet toggle */}
            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
              <div>
                <p className="text-sm font-bold text-emerald-950">
                  Use RdsRoyal Wallet Balance ({formatINR(wallet.balance)})
                </p>
                <p className="text-xs text-emerald-800">
                  Combine your Royal Wallet bonus with Cash on Delivery or UPI.
                </p>
              </div>
              <input
                type="checkbox"
                checked={useWallet}
                onChange={(e) => setUseWallet(e.target.checked)}
                className="w-5 h-5 accent-emerald-600"
              />
            </label>

            <div className="space-y-3">
              {/* Cash on Delivery */}
              <button
                type="button"
                onClick={() => setPaymentMethod('COD')}
                className={`w-full text-left p-4 rounded-2xl border-2 transition cursor-pointer ${
                  paymentMethod === 'COD'
                    ? 'border-emerald-600 bg-emerald-50/50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">💵</span>
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">
                        Cash on Delivery (COD)
                      </p>
                      <p className="text-xs text-slate-600">
                        Pay by Cash or UPI QR to the courier at your doorstep. ₹0 COD fee!
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                    RECOMMENDED
                  </span>
                </div>
              </button>

              {/* UPI */}
              <div
                onClick={() => setPaymentMethod('UPI')}
                className={`p-4 rounded-2xl border-2 transition cursor-pointer ${
                  paymentMethod === 'UPI'
                    ? 'border-indigo-600 bg-indigo-50/40'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">📱</span>
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">Instant UPI (GPay / PhonePe / Paytm)</p>
                      <p className="text-xs text-slate-600">Zero fee instant payment confirmation</p>
                    </div>
                  </div>
                </div>
                {paymentMethod === 'UPI' && (
                  <div className="mt-3 pt-3 border-t border-indigo-100">
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="Enter UPI ID (e.g. name@okaxis)"
                      className="w-full sm:w-72 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                    />
                  </div>
                )}
              </div>

              {/* Card */}
              <button
                type="button"
                onClick={() => setPaymentMethod('CARD')}
                className={`w-full text-left p-4 rounded-2xl border-2 transition cursor-pointer ${
                  paymentMethod === 'CARD'
                    ? 'border-indigo-600 bg-indigo-50/40'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">💳</span>
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">Credit / Debit Card</p>
                    <p className="text-xs text-slate-600">Visa, Mastercard, RuPay supported</p>
                  </div>
                </div>
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Delivery Instructions / Custom Gift Note (Optional)
              </label>
              <input
                type="text"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="e.g. Call before arriving / Include Happy Birthday ribbon card"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </section>
        </div>

        {/* Right Summary */}
        <aside className="lg:col-span-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5 sticky top-28">
            <h2 className="text-lg font-extrabold text-slate-900">
              Checkout Summary ({pricing.itemCount} items)
            </h2>

            <div className="max-h-48 overflow-y-auto space-y-2.5 pr-1">
              {cart.map((item) => (
                <div key={`${item.id}-${item.variant}`} className="flex items-center gap-3 text-xs">
                  <img
                    src={item.image}
                    alt=""
                    className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-100 object-contain p-1"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{item.title}</p>
                    <p className="text-slate-500">
                      {item.variant} × {item.qty}
                    </p>
                  </div>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatINR(item.price * item.qty)}
                  </span>
                </div>
              ))}
            </div>

            {/* Coupon */}
            {appliedCoupon ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                <span className="font-bold text-emerald-800">
                  🏷️ {appliedCoupon} (−{formatINR(pricing.couponDiscount)})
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
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Enter coupon code"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (couponInput.trim()) applyCoupon(couponInput)
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {coupons.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {coupons.slice(0, 4).map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => applyCoupon(c.code)}
                        className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 cursor-pointer"
                      >
                        {c.code}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2 text-xs text-slate-600 pt-3 border-t border-slate-100">
              <div className="flex justify-between">
                <span>Subtotal (MRP {formatINR(pricing.mrpTotal)})</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatINR(pricing.subtotal)}
                </span>
              </div>
              {pricing.couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon Discount</span>
                  <span className="font-bold tabular-nums">−{formatINR(pricing.couponDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="font-semibold text-slate-900">
                  {pricing.shippingFee === 0 ? 'FREE' : formatINR(pricing.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>COD Handling Fee</span>
                <span className="font-semibold text-emerald-700">FREE</span>
              </div>
              {pricing.walletUsed > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Wallet Credit Used</span>
                  <span className="font-bold tabular-nums">−{formatINR(pricing.walletUsed)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-400">
                <span>Included GST (12%)</span>
                <span className="tabular-nums">{formatINR(pricing.includedGst)}</span>
              </div>
              <div className="flex justify-between pt-3 border-t border-slate-200 text-base font-extrabold text-slate-900">
                <span>{paymentMethod === 'COD' ? 'Pay on Delivery' : 'Net Payable'}</span>
                <span className="tabular-nums">{formatINR(pricing.netPayable)}</span>
              </div>
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-900">
              🪙 You will earn <strong>{formatINR(pricing.loyaltyReward)}</strong> Royal Cashback on this order!
            </div>

            <button
              type="button"
              onClick={handlePlaceOrder}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-sm shadow-lg transition cursor-pointer"
            >
              {paymentMethod === 'COD'
                ? `Place COD Order (${formatINR(pricing.netPayable)})`
                : `Pay ${formatINR(pricing.netPayable)} & Confirm Order`}
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
