import { useState } from 'react'
import { useStore } from '../Context/storeCtx'

export default function Profile() {
  const { user, updateUserProfile, addresses, addAddress, deleteAddress } = useStore()
  const [form, setForm] = useState({
    name: user.name || '',
    phone: user.phone || '',
    city: user.city || 'Kanpur, Uttar Pradesh',
  })

  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    fullName: user.name || '',
    phone: user.phone || '',
    line1: '',
    city: 'Kanpur',
    state: 'Uttar Pradesh',
    pincode: '208001',
    isDefault: false,
  })

  const handleProfileSave = (e) => {
    e.preventDefault()
    updateUserProfile(form)
  }

  const handleAddAddress = async (e) => {
    e.preventDefault()
    if (!newAddr.line1.trim()) return
    const saved = await addAddress(newAddr)
    if (saved) setNewAddr({ ...newAddr, line1: '' })
  }

  return (
    <div className="space-y-6">
      {/* Personal Details */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
        <h1 className="text-xl font-extrabold text-slate-900 mb-4">Personal Information</h1>
        <form onSubmit={handleProfileSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Email (Account ID)</label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Primary City</label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
            >
              Save Profile Changes
            </button>
          </div>
        </form>
      </section>

      {/* Saved Addresses */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-xl font-extrabold text-slate-900 mb-4">Saved Delivery Addresses</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold uppercase">
                    {addr.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteAddress(addr.id)}
                    className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
                <p className="font-bold text-sm text-slate-900 mt-2">{addr.fullName}</p>
                <p className="text-xs text-slate-600 mt-0.5">{addr.line1}</p>
                <p className="text-xs text-slate-600">
                  {addr.city}, {addr.state} — {addr.pincode}
                </p>
                <p className="text-xs font-semibold text-slate-700 mt-1">{addr.phone}</p>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddAddress}
          className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <p className="sm:col-span-3 text-xs font-bold uppercase text-slate-700">
            Add New Address
          </p>
          <select
            value={newAddr.label}
            onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="Home">Home</option>
            <option value="Office">Office</option>
            <option value="Gift Recipient">Gift Recipient</option>
          </select>
          <input
            type="text"
            required
            placeholder="Recipient Name"
            value={newAddr.fullName}
            onChange={(e) => setNewAddr({ ...newAddr, fullName: e.target.value })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          />
          <input
            type="tel"
            required
            placeholder="Phone"
            value={newAddr.phone}
            onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          />
          <input
            type="text"
            required
            placeholder="Street / House No / Landmark"
            value={newAddr.line1}
            onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })}
            className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          />
          <input
            type="text"
            required
            maxLength={6}
            placeholder="Pincode"
            value={newAddr.pincode}
            onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value })}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          />
          <div className="sm:col-span-3 flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              + Add Address
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
