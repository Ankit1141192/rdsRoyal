import { useState } from 'react'
import { Edit3, History, MapPin, Phone, Plus, Star, Trash2, Truck, X } from 'lucide-react'
import { adminApi, formatDateTime } from '../services/adminApi'

const EMPTY_PARTNER = {
  id: null,
  name: '',
  phone: '',
  email: '',
  vehicle_type: 'Bike Express',
  vehicle_number: '',
  hub_city: 'Kanpur Hub, UP',
  status: 'ACTIVE',
}

export function PartnersTab({ partners, onRefresh, onToast }) {
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_PARTNER)
  const [saving, setSaving] = useState(false)

  const total = partners.length
  const activeCount = partners.filter((p) => p.status === 'ACTIVE').length
  const onDeliveryCount = partners.filter((p) => p.status === 'ON_DELIVERY').length
  const totalCompleted = partners.reduce((s, p) => s + Number(p.completed_deliveries || 0), 0)

  const openCreate = () => {
    setForm(EMPTY_PARTNER)
    setModalOpen(true)
  }

  const openEdit = (p) => {
    setForm({
      id: p.id,
      name: p.name || '',
      phone: p.phone || '',
      email: p.email || '',
      vehicle_type: p.vehicle_type || 'Bike Express',
      vehicle_number: p.vehicle_number || '',
      hub_city: p.hub_city || 'Kanpur Hub, UP',
      status: p.status || 'ACTIVE',
    })
    setModalOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        name: form.name,
        phone: form.phone,
        email: form.email || null,
        vehicle_type: form.vehicle_type,
        vehicle_number: form.vehicle_number || null,
        hub_city: form.hub_city,
        status: form.status,
      }
      if (form.id) {
        await adminApi.updatePartner(form.id, payload)
        onToast('Delivery partner updated', 'success')
      } else {
        await adminApi.createPartner(payload)
        onToast('Delivery partner added', 'success')
      }
      setModalOpen(false)
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Save failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (p) => {
    if (!window.confirm(`Remove delivery partner "${p.name}"?`)) return
    try {
      await adminApi.deletePartner(p.id)
      onToast('Delivery partner deleted', 'success')
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Delete failed', 'error')
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-bold text-slate-500">Total Delivery Partners</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{total}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-bold text-slate-500">Available / Active</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">{activeCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-bold text-slate-500">Currently On Delivery</p>
          <p className="text-2xl font-extrabold text-indigo-700 mt-1 tabular-nums">{onDeliveryCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-bold text-slate-500">Total Completed Drops</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {totalCompleted.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">Delivery Fleet Directory</h3>
          <p className="text-xs text-slate-500">
            Riders &amp; courier partners available for order assignment
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Partner</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {partners.map((p) => (
          <div
            key={p.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-start justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
                  <Truck className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">{p.name}</h4>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      p.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700'
                        : p.status === 'ON_DELIVERY'
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {p.status.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-600 flex items-center gap-1.5 pt-1">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>{p.phone}</span>
                {p.email && <span className="text-slate-400">• {p.email}</span>}
              </p>
              <p className="text-xs text-slate-600 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-rose-500" />
                <span>
                  {p.hub_city} • {p.vehicle_type} ({p.vehicle_number || '—'})
                </span>
              </p>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-700 pt-1">
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                  {Number(p.rating || 4.8).toFixed(1)}
                </span>
                <span>{p.completed_deliveries} deliveries</span>
                <span className="text-indigo-700">{p.active_orders_count || 0} active orders</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => openEdit(p)}
                className="p-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(p)}
                className="p-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {form.id ? 'Edit Delivery Partner' : 'Add Delivery Partner'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Partner Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="ON_DELIVERY">ON_DELIVERY</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Vehicle Type</label>
                  <input
                    type="text"
                    value={form.vehicle_type}
                    onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Vehicle Number</label>
                  <input
                    type="text"
                    value={form.vehicle_number}
                    onChange={(e) => setForm({ ...form, vehicle_number: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Hub City</label>
                <input
                  type="text"
                  value={form.hub_city}
                  onChange={(e) => setForm({ ...form, hub_city: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Partner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export function AuditsTab({ audits }) {
  const [entityFilter, setEntityFilter] = useState('all')

  const filtered = (audits || []).filter(
    (a) => entityFilter === 'all' || a.entity_type === entityFilter
  )

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">Platform Audit Trail</h3>
          <p className="text-xs text-slate-500">
            Every login, user edit/delete, wallet adjustment, order status, and manual payment override
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['all', 'user', 'wallet', 'order', 'payment', 'product', 'delivery_partner', 'review'].map(
            (et) => (
              <button
                key={et}
                type="button"
                onClick={() => setEntityFilter(et)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold capitalize cursor-pointer ${
                  entityFilter === et
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {et.replace(/_/g, ' ')}
              </button>
            )
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No audit entries yet.</div>
        ) : (
          filtered.map((a) => (
            <div key={a.id} className="p-4 flex items-start justify-between gap-4 text-xs hover:bg-slate-50/70">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-slate-900">{a.action}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                      {a.entity_type}
                    </span>
                    {a.entity_id && (
                      <span className="text-[11px] text-slate-400">#{a.entity_id}</span>
                    )}
                  </div>
                  <p className="text-slate-700 mt-0.5">{a.summary}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Actor: {a.actor_name} ({a.actor_role})
                  </p>
                </div>
              </div>
              <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                {formatDateTime(a.created_at)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
