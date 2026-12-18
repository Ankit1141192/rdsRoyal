import { useState } from 'react'
import { CheckCircle2, MessageSquare, Palette, Trash2, XCircle } from 'lucide-react'
import { adminApi, formatDateTime, resolveAssetUrl } from '../services/adminApi'

export default function DesignsReviewsTab({ designs, reviews, onRefresh, onToast }) {
  const [subTab, setSubTab] = useState('designs')
  const [designFilter, setDesignFilter] = useState('ALL')
  const [reviewFilter, setReviewFilter] = useState('ALL')

  const handleDesignStatus = async (designId, status) => {
    try {
      await adminApi.updateDesignStatus(designId, status)
      onToast(`Design #${designId} marked ${status}`, 'success')
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Design status update failed', 'error')
    }
  }

  const handleReviewStatus = async (reviewId, status) => {
    try {
      await adminApi.moderateReview(reviewId, status, `Moderated by Admin (${status})`)
      onToast(`Review #${reviewId} marked ${status}`, 'success')
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Moderation failed', 'error')
    }
  }

  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm('Delete this review permanently?')) return
    try {
      await adminApi.deleteReview(reviewId)
      onToast('Review deleted', 'success')
      onRefresh()
    } catch (err) {
      onToast(err.message || 'Delete failed', 'error')
    }
  }

  const filteredDesigns = (designs || []).filter(
    (d) => designFilter === 'ALL' || d.status === designFilter
  )
  const filteredReviews = (reviews || []).filter(
    (r) => reviewFilter === 'ALL' || r.status === reviewFilter
  )

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSubTab('designs')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              subTab === 'designs'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>Design Check ({designs?.length || 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('reviews')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              subTab === 'reviews'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Reviews &amp; Ratings ({reviews?.length || 0})</span>
          </button>
        </div>

        {subTab === 'designs' ? (
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'SUBMITTED', 'MOCKUP_READY', 'APPROVED', 'REJECTED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setDesignFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                  designFilter === st
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setReviewFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                  reviewFilter === st
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {subTab === 'designs' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDesigns.length === 0 ? (
            <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              No uploaded custom designs in this queue.
            </div>
          ) : (
            filteredDesigns.map((d) => (
              <div
                key={d.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-4">
                  <div className="w-20 h-20 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                    {d.preview_url ? (
                      <img
                        src={resolveAssetUrl(d.preview_url)}
                        alt={d.file_name || 'Design upload'}
                        className="w-full h-full object-contain p-1"
                      />
                    ) : (
                      <Palette className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 truncate">
                        {d.product_name || d.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-bold shrink-0">
                        {d.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 mt-1">
                      <strong>{d.name}</strong> ({d.email}) • Qty: <strong>{d.quantity}</strong>
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      File: {d.file_name || 'None'} {d.file_size_kb ? `(${d.file_size_kb} KB)` : ''}
                    </p>
                    {(d.city_address || d.pincode) && (
                      <p className="text-[11px] text-slate-500">
                        Delivery: {d.city_address} {d.pincode}
                      </p>
                    )}
                    {d.notes && (
                      <p className="text-xs text-slate-600 mt-2 bg-slate-50 rounded-xl p-2.5 border border-slate-200/80">
                        {d.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <span className="text-[11px] text-slate-400">{formatDateTime(d.created_at)}</span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDesignStatus(d.id, 'MOCKUP_READY')}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[11px] font-bold cursor-pointer"
                    >
                      Mockup Ready
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDesignStatus(d.id, 'APPROVED')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDesignStatus(d.id, 'REJECTED')}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <XCircle className="w-3 h-3" />
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredReviews.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              No reviews match your filter.
            </div>
          ) : (
            filteredReviews.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      {r.product_name || `Product #${r.product_id}`}
                    </span>
                    <span className="text-xs font-bold text-amber-600">{'★'.repeat(r.rating)}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        r.status === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : r.status === 'REJECTED'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1">{r.comment}</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    By {r.author || 'Customer'} • {formatDateTime(r.created_at)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleReviewStatus(r.id, 'APPROVED')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewStatus(r.id, 'REJECTED')}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteReview(r.id)}
                    className="p-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
