import { Link } from 'react-router-dom'
import { Gift, Mail, MapPin, Palette, Tag } from 'lucide-react'

const Header = () => {
  return (
    <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 text-slate-100 text-xs sm:text-[13px] font-medium border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <Link
            to="/custom-design"
            className="inline-flex items-center gap-1.5 text-amber-200 hover:text-amber-100 transition font-semibold"
          >
            <Palette className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>Custom Design</span>
          </Link>

          <span className="hidden sm:inline-block h-3.5 w-px bg-white/15" aria-hidden="true" />

          <Link
            to="/products?category=gifts"
            className="hidden sm:inline-flex items-center gap-1.5 text-slate-200 hover:text-white transition"
          >
            <Gift className="w-3.5 h-3.5 text-rose-300 shrink-0" />
            <span>Corporate Gifting</span>
          </Link>

          <span className="hidden md:inline-block h-3.5 w-px bg-white/15" aria-hidden="true" />

          <Link
            to="/products?category=offers"
            className="hidden md:inline-flex items-center gap-1.5 text-slate-200 hover:text-white transition"
          >
            <Tag className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>
              Use code{' '}
              <span className="font-bold text-amber-300 underline decoration-amber-300/70 underline-offset-2">
                ROYAL10
              </span>{' '}
              for 10% OFF
            </span>
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-4 sm:gap-5 ml-auto">
          <a
            href="mailto:info@rdsroyal.in"
            className="inline-flex items-center gap-1.5 text-slate-200 hover:text-amber-200 transition"
          >
            <Mail className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span>info@rdsroyal.in</span>
          </a>

          <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-300">
            <MapPin className="w-3.5 h-3.5 text-rose-300 shrink-0" />
            <span>Kanpur, Uttar Pradesh</span>
          </span>
        </div>
      </div>
    </div>
  )
}

export default Header
