import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useStore } from '../Context/storeCtx'

const badgeStyles = {
  success: 'bg-emerald-950/95 text-emerald-50 border-emerald-500/40',
  error: 'bg-rose-950/95 text-rose-50 border-rose-500/40',
  info: 'bg-slate-900/95 text-slate-50 border-slate-700',
}

const badgeIcons = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
}

export default function ToastContainer() {
  const { toasts, dismissToast } = useStore()

  if (!toasts.length) return null

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[90] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const Icon = badgeIcons[toast.type] || Info
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl border shadow-xl backdrop-blur-md text-sm font-medium transition-all ${badgeStyles[toast.type] || badgeStyles.info}`}
          >
            <span className="flex items-center gap-2.5 leading-snug">
              <Icon className="w-4 h-4 shrink-0" />
              <span>{toast.message}</span>
            </span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Close notification"
              className="opacity-70 hover:opacity-100 p-1 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
