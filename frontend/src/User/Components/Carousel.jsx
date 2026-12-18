import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'
import { useStore } from '../Context/storeCtx'

const photo = (id) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`

const EDITORIAL_SLIDES = [
  {
    id: 'ed-apparel',
    image: photo('photo-1445205170230-053b83016050'),
    title: 'Royal Apparel Edit',
    subtitle: 'Tailored everyday & winter outerwear',
    badge: 'UP TO 40% OFF',
    category: 'apparel',
    accent: 'from-blue-600/90 to-indigo-950/90',
  },
  {
    id: 'ed-watch',
    image: photo('photo-1523275335684-37898b6baf30'),
    title: 'Signature Watches',
    subtitle: 'Sapphire & titanium timepieces',
    badge: 'COD AVAILABLE',
    category: 'watch',
    accent: 'from-slate-800/85 to-slate-950/95',
  },
  {
    id: 'ed-smartwatch',
    image: photo('photo-1546868871-7041f2a55e12'),
    title: 'AMOLED Smartwatches',
    subtitle: 'Titanium body & 14-day battery',
    badge: '31% OFF',
    category: 'watch',
    accent: 'from-cyan-700/85 to-slate-950/90',
  },
  {
    id: 'ed-mobiles',
    image: photo('photo-1511707171634-5f897ff02aa9'),
    title: '5G Mobiles & Tech',
    subtitle: 'Flagship smartphones & SSD essentials',
    badge: 'EXTRA 10% ROYAL10',
    category: 'mobiles',
    accent: 'from-indigo-700/85 to-slate-950/90',
  },
  {
    id: 'ed-stationery',
    image: photo('photo-1544816155-12df9643f363'),
    title: 'Executive Stationery',
    subtitle: '120GSM leather journals & brass pens',
    badge: 'BESPOKE ENGRAVING',
    category: 'stationery',
    accent: 'from-sky-700/85 to-slate-950/90',
  },
  {
    id: 'ed-desk',
    image: photo('photo-1456735190827-d1262f71b8a3'),
    title: 'Royal Desk Organizers',
    subtitle: 'Anodized aluminum caddies & pen sets',
    badge: '40% OFF',
    category: 'stationery',
    accent: 'from-slate-700/85 to-indigo-950/90',
  },
  {
    id: 'ed-hamper',
    image: photo('photo-1549465220-1a8b9238cd48'),
    title: 'Luxury Gift Hampers',
    subtitle: 'Corporate & festive custom boxes',
    badge: 'CUSTOM RIBBON',
    category: 'gifts',
    accent: 'from-purple-700/85 to-slate-950/90',
  },
  {
    id: 'ed-candles',
    image: photo('photo-1513885535751-8b9238bd345a'),
    title: 'Artisan Keepsake Boxes',
    subtitle: 'Sandalwood candles & message cards',
    badge: 'GIFT READY',
    category: 'gifts',
    accent: 'from-rose-600/85 to-purple-950/90',
  },
  {
    id: 'ed-jewellery',
    image: photo('photo-1515562141207-7a88fb7ce338'),
    title: 'Fine Jewellery',
    subtitle: '18K gold-plated & sterling classics',
    badge: 'NEW CATEGORY',
    category: 'jewellery',
    accent: 'from-amber-600/85 to-stone-950/90',
  },
]

const SCROLL_SPEED_PX_PER_SEC = 28

const Carousel = () => {
  const navigate = useNavigate()
  const { products } = useStore()
  const [hovered, setHovered] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  const viewportRef = useRef(null)
  const progressBarRef = useRef(null)
  const scrollPosRef = useRef(0)
  const activeIndexRef = useRef(0)
  const interactingRef = useRef(false)
  const resumeTimerRef = useRef(null)
  const dragStateRef = useRef({ active: false, startX: 0, startScroll: 0, moved: false })

  const allSlides = useMemo(() => {
    const liveExtras = (products || [])
      .filter((p) => p.image)
      .slice(0, 3)
      .map((p) => ({
        id: `live-${p.id}`,
        productId: p.id,
        image: p.image,
        title: p.title,
        subtitle: `${p.discountPercent || 0}% OFF • Cash on Delivery`,
        badge: p.discountPercent ? `${p.discountPercent}% OFF` : 'FEATURED',
        category: p.category,
        accent: 'from-slate-800/90 to-indigo-950/95',
        isProductCutout: true,
      }))

    return [...EDITORIAL_SLIDES, ...liveExtras]
  }, [products])

  const pauseBriefly = useCallback((ms = 1400) => {
    interactingRef.current = true
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
    resumeTimerRef.current = setTimeout(() => {
      interactingRef.current = false
    }, ms)
  }, [])

  const syncIndicators = useCallback(
    (scrollLeft, halfWidth) => {
      if (halfWidth <= 0 || allSlides.length === 0) return
      const wrapped = ((scrollLeft % halfWidth) + halfWidth) % halfWidth
      const slideSpan = halfWidth / allSlides.length
      const currentIdx = Math.floor(wrapped / slideSpan) % allSlides.length
      const slideProgress = (wrapped % slideSpan) / slideSpan

      if (currentIdx !== activeIndexRef.current) {
        activeIndexRef.current = currentIdx
        setActiveIndex(currentIdx)
      }
      if (progressBarRef.current) {
        progressBarRef.current.style.width = `${Math.round(slideProgress * 100)}%`
      }
    },
    [allSlides.length]
  )

  useEffect(() => {
    let rafId = 0
    let lastTime = performance.now()

    const tick = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      const viewport = viewportRef.current
      if (viewport && allSlides.length > 0) {
        const halfWidth = viewport.scrollWidth / 2
        if (halfWidth > 0) {
          if (!hovered && !interactingRef.current && !dragStateRef.current.active) {
            scrollPosRef.current += SCROLL_SPEED_PX_PER_SEC * dt
            if (scrollPosRef.current >= halfWidth) {
              scrollPosRef.current -= halfWidth
            }
            viewport.scrollLeft = scrollPosRef.current
          } else {
            scrollPosRef.current = viewport.scrollLeft
          }

          syncIndicators(scrollPosRef.current, halfWidth)
        }
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
    }
  }, [allSlides.length, hovered, syncIndicators])

  const handleViewportScroll = () => {
    const viewport = viewportRef.current
    if (!viewport || allSlides.length === 0) return
    const halfWidth = viewport.scrollWidth / 2
    if (halfWidth <= 0) return

    if (viewport.scrollLeft >= halfWidth) {
      viewport.scrollLeft -= halfWidth
    } else if (viewport.scrollLeft <= 0 && dragStateRef.current.active) {
      viewport.scrollLeft += halfWidth
    }

    scrollPosRef.current = viewport.scrollLeft
    syncIndicators(viewport.scrollLeft, halfWidth)
  }

  const scrollBySlide = (direction) => {
    const viewport = viewportRef.current
    if (!viewport || allSlides.length === 0) return
    const halfWidth = viewport.scrollWidth / 2
    if (halfWidth <= 0) return

    const slideSpan = halfWidth / allSlides.length
    pauseBriefly(1800)

    if (direction < 0 && viewport.scrollLeft < slideSpan) {
      viewport.scrollLeft += halfWidth
      scrollPosRef.current = viewport.scrollLeft
    }

    viewport.scrollBy({
      left: direction * slideSpan,
      behavior: 'smooth',
    })
  }

  const handleDotClick = (idx) => {
    const viewport = viewportRef.current
    if (!viewport || allSlides.length === 0) return
    const halfWidth = viewport.scrollWidth / 2
    if (halfWidth <= 0) return

    const slideSpan = halfWidth / allSlides.length
    pauseBriefly(1800)
    viewport.scrollTo({ left: idx * slideSpan, behavior: 'smooth' })
  }

  const handlePointerDown = (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    const viewport = viewportRef.current
    if (!viewport) return

    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScroll: viewport.scrollLeft,
      moved: false,
    }
    pauseBriefly(1600)
  }

  const handlePointerMove = (e) => {
    const drag = dragStateRef.current
    if (!drag.active || e.pointerType !== 'mouse') return
    const viewport = viewportRef.current
    if (!viewport) return

    const dx = e.clientX - drag.startX
    if (Math.abs(dx) > 6) {
      drag.moved = true
    }

    const halfWidth = viewport.scrollWidth / 2
    let nextScroll = drag.startScroll - dx
    if (halfWidth > 0) {
      if (nextScroll < 0) nextScroll += halfWidth
      if (nextScroll >= halfWidth) nextScroll -= halfWidth
    }
    viewport.scrollLeft = nextScroll
    scrollPosRef.current = nextScroll
  }

  const handlePointerUp = () => {
    if (!dragStateRef.current.active) return
    dragStateRef.current.active = false
    pauseBriefly(1200)
    setTimeout(() => {
      dragStateRef.current.moved = false
    }, 50)
  }

  const handleCardClick = (slide) => {
    if (dragStateRef.current.moved) return
    if (slide.productId) {
      navigate(`/products/${slide.productId}`)
    } else {
      navigate(`/products?category=${encodeURIComponent(slide.category)}`)
    }
  }

  return (
    <section
      aria-label="Featured Collections Carousel"
      className="relative group/carousel"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false)
        handlePointerUp()
      }}
    >
      <div className="relative rounded-2xl overflow-hidden">
        {/* Soft edge fades */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-6 sm:w-12 bg-gradient-to-r from-white/85 to-transparent z-10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-6 sm:w-12 bg-gradient-to-l from-white/85 to-transparent z-10"
        />

        {/* Left / Right Arrow Buttons */}
        <button
          type="button"
          onClick={() => scrollBySlide(-1)}
          aria-label="Previous slide"
          className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/90 hover:bg-white text-slate-800 border border-slate-200/90 shadow-md flex items-center justify-center transition opacity-90 sm:opacity-0 sm:group-hover/carousel:opacity-100 focus-visible:opacity-100 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
        <button
          type="button"
          onClick={() => scrollBySlide(1)}
          aria-label="Next slide"
          className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/90 hover:bg-white text-slate-800 border border-slate-200/90 shadow-md flex items-center justify-center transition opacity-90 sm:opacity-0 sm:group-hover/carousel:opacity-100 focus-visible:opacity-100 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        {/* Scrollable Track: supports finger swipe, mouse drag, wheel & arrows */}
        <div
          ref={viewportRef}
          onScroll={handleViewportScroll}
          onTouchStart={() => {
            interactingRef.current = true
            if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
          }}
          onTouchEnd={() => pauseBriefly(1400)}
          onTouchCancel={() => pauseBriefly(1400)}
          onWheel={(e) => {
            if (Math.abs(e.deltaX) > 0) pauseBriefly(1400)
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="flex overflow-x-auto no-scrollbar touch-pan-x select-none cursor-grab active:cursor-grabbing"
        >
          {[...allSlides, ...allSlides].map((slide, idx) => (
            <div
              key={`${slide.id}-${idx}`}
              className="shrink-0 w-[238px] sm:w-[306px] lg:w-[330px] px-1.5 sm:px-2"
            >
              <button
                type="button"
                onClick={() => handleCardClick(slide)}
                className={`relative block w-full h-40 sm:h-52 rounded-xl sm:rounded-2xl overflow-hidden shadow-md hover:shadow-xl sm:hover:-translate-y-0.5 transition-all duration-300 group/card text-left cursor-pointer ${
                  slide.isProductCutout ? 'bg-white border border-slate-200' : 'bg-slate-900'
                }`}
              >
                <img
                  src={slide.image}
                  alt={slide.title}
                  loading="lazy"
                  draggable={false}
                  className={`w-full h-full transition-transform duration-500 group-hover/card:scale-105 ${
                    slide.isProductCutout
                      ? 'object-contain p-4 pb-14 sm:p-5 sm:pb-16 bg-slate-50'
                      : 'object-cover'
                  }`}
                />

                <div
                  className={`absolute inset-0 bg-gradient-to-t ${slide.accent} ${
                    slide.isProductCutout
                      ? 'via-slate-900/35 to-transparent opacity-90'
                      : 'opacity-75 group-hover/card:opacity-90'
                  } transition-opacity`}
                />

                {/* Badge */}
                <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 text-slate-900 text-[9px] sm:text-[10px] font-extrabold tracking-wider shadow-sm">
                    <Sparkles className="w-2.5 h-2.5 text-indigo-600" />
                    <span>{slide.badge}</span>
                  </span>
                </div>

                {/* Content */}
                <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 text-white">
                  <h3 className="text-xs sm:text-base font-extrabold tracking-tight leading-snug line-clamp-1">
                    {slide.title}
                  </h3>

                  <div className="mt-0.5 sm:mt-1 flex items-center justify-between gap-2">
                    <p className="text-[10px] sm:text-[11px] text-white/85 line-clamp-1">
                      {slide.subtitle}
                    </p>

                    <span className="shrink-0 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white/20 group-hover/card:bg-white group-hover/card:text-slate-900 flex items-center justify-center transition">
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Scroll Dots */}
      <div className="mt-3 flex items-center justify-center">
        <div
          role="tablist"
          aria-label="Carousel scroll progress"
          className="flex items-center gap-1.5 flex-wrap justify-center"
        >
          {allSlides.map((slide, idx) => {
            const isActive = idx === activeIndex
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Go to ${slide.title}`}
                onClick={() => handleDotClick(idx)}
                className={`relative h-1.5 sm:h-2 rounded-full transition-all duration-300 overflow-hidden cursor-pointer ${
                  isActive
                    ? 'w-7 sm:w-8 bg-slate-200'
                    : 'w-1.5 sm:w-2 bg-slate-300 hover:bg-slate-400'
                }`}
              >
                {isActive && (
                  <span
                    ref={progressBarRef}
                    className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600"
                    style={{ width: '0%' }}
                  />
                )}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default Carousel
