import { useState } from 'react'
import { useStore } from '../Context/storeCtx'

export default function Contact() {
  const { addToast } = useStore()
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })

  const handleSubmit = (e) => {
    e.preventDefault()
    addToast('Message sent to RdsRoyal Kanpur Support (info@rdsroyal.in)!', 'success')
    setForm({ name: '', email: '', subject: '', message: '' })
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-5 gap-8">
      <div className="md:col-span-2 bg-slate-900 text-white rounded-3xl p-8 flex flex-col justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-amber-300">Support Desk</p>
          <h1 className="text-2xl font-extrabold mt-1">Contact RdsRoyal</h1>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed">
            Questions about an order, Cash on Delivery, or bulk corporate gifting? Reach our Kanpur team directly.
          </p>
        </div>
        <div className="space-y-3 text-xs text-slate-200 mt-8">
          <p>✉️ info@rdsroyal.in</p>
          <p>📍 Civil Lines, Kanpur, Uttar Pradesh 208001</p>
          <p>🕒 Mon – Sat: 10:00 AM – 7:00 PM IST</p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="md:col-span-3 bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-4"
      >
        <h2 className="text-xl font-extrabold text-slate-900">Send a Message</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            required
            placeholder="Your Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email Address"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>
        <input
          type="text"
          required
          placeholder="Subject / Order ID"
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <textarea
          rows={4}
          required
          placeholder="How can we help?"
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
        />
        <button
          type="submit"
          className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer"
        >
          Send Message
        </button>
      </form>
    </div>
  )
}
