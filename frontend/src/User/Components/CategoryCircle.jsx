import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BadgePercent,
  Gem,
  Gift,
  LayoutGrid,
  PenTool,
  Shirt,
  Smartphone,
  Watch,
} from 'lucide-react'

const circles = [
  {
    name: 'All',
    slug: 'all',
    Icon: LayoutGrid,
    ring: 'from-[#d91c5c] via-[#f43f5e] to-[#be123c]',
    iconColor: 'text-rose-600',
  },
  {
    name: 'Apparel',
    slug: 'apparel',
    Icon: Shirt,
    ring: 'from-[#0d4f96] via-[#2563eb] to-[#1e3a8a]',
    iconColor: 'text-blue-700',
  },
  {
    name: 'Watch',
    slug: 'watch',
    Icon: Watch,
    ring: 'from-[#ef4444] via-[#f97316] to-[#dc2626]',
    iconColor: 'text-orange-600',
  },
  {
    name: 'Mobiles',
    slug: 'mobiles',
    Icon: Smartphone,
    ring: 'from-[#14528f] via-[#0284c7] to-[#1e40af]',
    iconColor: 'text-sky-700',
  },
  {
    name: 'Stationery',
    slug: 'stationery',
    Icon: PenTool,
    ring: 'from-[#1b4a86] via-[#4f46e5] to-[#1e293b]',
    iconColor: 'text-indigo-700',
  },
  {
    name: 'Gifts',
    slug: 'gifts',
    Icon: Gift,
    ring: 'from-[#ec4899] via-[#e11d48] to-[#f59e0b]',
    iconColor: 'text-pink-600',
  },
  {
    name: 'Jewellery',
    slug: 'jewellery',
    Icon: Gem,
    ring: 'from-[#f59e0b] via-[#eab308] to-[#ea580c]',
    iconColor: 'text-amber-600',
  },
  {
    name: 'Offers',
    slug: 'offers',
    Icon: BadgePercent,
    ring: 'from-[#14b8a6] via-[#10b981] to-[#059669]',
    iconColor: 'text-emerald-600',
  },
]

const CATEGORY_SCROLL_SPEED = 22

const CategoryCircle = ({ activeCategory = 'all', onSelectCategory }) => {
  const navigate = useNavigate()
  const scrollRef = useRef(null)
  const scrollPosRef = useRef(0)
  const interactingRef = useRef(false)
  const resumeTimerRef = useRef(null)
  const [hovered, setHovered] = useState(false)

  const pauseBriefly = useCallback((ms = 1500) => {
    interactingRef.current = true
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
    resumeTimerRef.current = setTimeout(() => {
      interactingRef.current = false
    }, ms)
  }, [])

  useEffect(() => {
    let rafId = 0
    let lastTime = performance.now()

    const tick = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      const el = scrollRef.current
      if (el && el.scrollWidth > el.clientWidth + 4) {
        const halfWidth = el.scrollWidth / 2
        if (halfWidth > 0) {
          if (!hovered && !interactingRef.current) {
            scrollPosRef.current += CATEGORY_SCROLL_SPEED * dt
            if (scrollPosRef.current >= halfWidth) {
              scrollPosRef.current -= halfWidth
            }
            el.scrollLeft = scrollPosRef.current
          } else {
            scrollPosRef.current = el.scrollLeft
          }
        }
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
    }
  }, [hovered])

  const handleScroll = () => {
    const el = scrollRef.current
    if (!el || el.scrollWidth <= el.clientWidth + 4) return
    const halfWidth = el.scrollWidth / 2
    if (halfWidth > 0 && el.scrollLeft >= halfWidth) {
      el.scrollLeft -= halfWidth
    }
    scrollPosRef.current = el.scrollLeft
  }

  const handleSelect = (slug) => {
    if (onSelectCategory) {
      onSelectCategory(slug)
    } else {
      navigate(slug === 'all' ? '/products' : `/products?category=${slug}`)
    }
  }

  const renderItem = (c, keyPrefix, extraClass = '') => {
    const isActive = activeCategory === c.slug
    const IconComponent = c.Icon
    return (
      <button
        key={`${keyPrefix}-${c.slug}`}
        type="button"
        onClick={() => handleSelect(c.slug)}
        className={`group shrink-0 w-1/4 md:w-auto flex flex-col items-center gap-1.5 sm:gap-2 px-1 py-1 cursor-pointer focus:outline-none ${extraClass}`}
      >
        <span
          className={`relative w-13 h-13 sm:w-16 sm:h-16 md:w-[70px] md:h-[70px] p-[2.5px] sm:p-[3px] rounded-full bg-gradient-to-tr ${c.ring} shadow-sm sm:shadow-md transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-lg ${
            isActive ? 'ring-3 sm:ring-4 ring-indigo-500/25 scale-105 shadow-lg' : ''
          }`}
        >
          <span className="w-full h-full rounded-full bg-white flex items-center justify-center shadow-inner">
            <IconComponent
              strokeWidth={1.85}
              className={`w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 ${c.iconColor} group-hover:scale-110 transition-transform duration-300`}
            />
          </span>
        </span>
        <span
          className={`text-[11px] sm:text-xs md:text-sm font-semibold truncate max-w-full transition ${
            isActive ? 'text-indigo-700 font-bold' : 'text-slate-700 group-hover:text-slate-950'
          }`}
        >
          {c.name}
        </span>
      </button>
    )
  }

  return (
    <section
      aria-label="Quick category circles"
      className="py-3 sm:py-5"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        onTouchStart={() => {
          interactingRef.current = true
          if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
        }}
        onTouchEnd={() => pauseBriefly(1500)}
        onTouchCancel={() => pauseBriefly(1500)}
        onWheel={() => pauseBriefly(1500)}
        className="flex flex-nowrap items-center justify-start md:justify-center md:gap-5 lg:gap-8 overflow-x-auto md:overflow-visible no-scrollbar touch-pan-x"
      >
        {circles.map((c) => renderItem(c, 'primary'))}
        {circles.map((c) => renderItem(c, 'loop', 'md:hidden'))}
      </div>
    </section>
  )
}

export default CategoryCircle
