import { useState } from 'react'
import { useStore } from '../Context/storeCtx'

export default function Settings() {
  const { user, updateUserSettings, updateUserProfile, addToast } = useStore()
  const settings = user.settings || {}
  const [newPassword, setNewPassword] = useState('')

  const toggle = (key) => {
    updateUserSettings({ [key]: !settings[key] })
  }

  const handlePasswordChange = (e) => {
    e.preventDefault()
    if (newPassword.length < 5) {
      addToast('Password must be at least 5 characters.', 'error')
      return
    }
    updateUserProfile({ password: newPassword })
    setNewPassword('')
  }

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h1 className="text-xl font-extrabold text-slate-900">Account &amp; Store Preferences</h1>

        {[
          {
            key: 'codPreferred',
            title: 'Prefer Cash on Delivery at Checkout',
            desc: 'Pre-select COD as default payment option when placing orders.',
          },
          {
            key: 'orderUpdatesSms',
            title: 'WhatsApp / SMS Order Alerts',
            desc: 'Receive live Kanpur hub dispatch and out-for-delivery notifications.',
          },
          {
            key: 'emailPromotions',
            title: 'Royal Coupon & Festive Drop Emails',
            desc: 'Get notified when VIP25 or seasonal offers go live.',
          },
        ].map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200"
          >
            <div>
              <p className="text-sm font-bold text-slate-900">{item.title}</p>
              <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
            </div>
            <button
              type="button"
              onClick={() => toggle(item.key)}
              className={`w-12 h-7 rounded-full p-1 transition cursor-pointer ${
                settings[item.key] ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings[item.key] ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        ))}
      </section>

      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-lg font-extrabold text-slate-900 mb-3">Update Password</h2>
        <form onSubmit={handlePasswordChange} className="flex flex-col sm:flex-row gap-3 max-w-md">
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 5 chars)"
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
          >
            Update Password
          </button>
        </form>
      </section>
    </div>
  )
}
