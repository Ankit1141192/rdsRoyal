import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Gem,
  Gift,
  LayoutGrid,
  PenTool,
  Shirt,
  Smartphone,
  Watch,
} from 'lucide-react'
import { STORE_CATEGORIES } from '../Services/Api'

const CATEGORY_ICONS = {
  all: LayoutGrid,
  apparel: Shirt,
  watch: Watch,
  mobiles: Smartphone,
  stationery: PenTool,
  gifts: Gift,
  jewellery: Gem,
}

const barCategories = STORE_CATEGORIES.filter((c) => c.slug !== 'offers')

const Category = ({ activeCategory, onSelectCategory }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const current = (
    activeCategory ||
    searchParams.get('category') ||
    (location.pathname === '/' ? 'all' : '')
  ).toLowerCase()

  const handleClick = (slug) => {
    if (onSelectCategory) {
      onSelectCategory(slug)
    } else {
      navigate(slug === 'all' ? '/products' : `/products?category=${slug}`)
    }
  }

  return (
    <nav aria-label="Product categories" className="bg-slate-950 text-white border-b border-slate-800/90">
      <ul className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-start sm:justify-center gap-2 sm:gap-4 lg:gap-7 overflow-x-auto no-scrollbar py-2 text-xs sm:text-sm font-medium whitespace-nowrap">
        {barCategories.map((item) => {
          const isActive = current === item.slug
          const Icon = CATEGORY_ICONS[item.slug] || LayoutGrid
          return (
            <li key={item.slug}>
              <button
                type="button"
                onClick={() => handleClick(item.slug)}
                className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  isActive
                    ? 'bg-white/10 text-amber-300 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-amber-300' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
                {item.slug === 'jewellery' && (
                  <span className="ml-0.5 text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950">
                    NEW
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export default Category
