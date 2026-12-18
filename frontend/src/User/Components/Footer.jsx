import { Link } from 'react-router-dom'
import { Gift, HelpCircle, Palette, Truck } from 'lucide-react'
import upiIcon from '../../assets/upi.svg'
import visaIcon from '../../assets/visa-svgrepo-com.svg'
import mastercardIcon from '../../assets/mastercard-svgrepo-com.svg'
import rupayIcon from '../../assets/rupay.svg'
import netbankingIcon from '../../assets/netbanking.svg'
import codIcon from '../../assets/cod.svg'

const COLUMNS = [
  {
    title: 'About',
    links: [
      ['Contact Us', '/contact'],
      ['About Us', '/about'],
      ['My Account', '/account'],
      ['Wishlist', '/wishlist'],
    ],
  },
  {
    title: 'Shop',
    links: [
      ['Apparel', '/products?category=apparel'],
      ['Watches', '/products?category=watch'],
      ['Mobiles', '/products?category=mobiles'],
      ['Stationery', '/products?category=stationery'],
      ['Gifts', '/products?category=gifts'],
      ['Jewellery', '/products?category=jewellery'],
    ],
  },
  {
    title: 'Help',
    links: [
      ['Track Order', '/track-order'],
      ['Shipping', '/shipping-policy'],
      ['Cancellation & Refund', '/cancellation-policy'],
      ['Returns', '/cancellation-policy#returns'],
    ],
  },
  {
    title: 'Consumer Policy',
    links: [
      ['Terms of Use', '/terms'],
      ['Privacy', '/privacy-policy'],
      ['Return Policy', '/cancellation-policy#returns'],
    ],
  },
]

const SERVICES = [
  { icon: Palette, label: 'Custom Design', to: '/custom-design' },
  { icon: Gift, label: 'Corporate Gifting', to: '/contact' },
  { icon: Truck, label: 'Track Order', to: '/track-order' },
  { icon: HelpCircle, label: 'Help Center', to: '/contact' },
]

const PAYMENTS = [
  { name: 'UPI', icon: upiIcon },
  { name: 'VISA', icon: visaIcon },
  { name: 'Mastercard', icon: mastercardIcon },
  { name: 'RuPay', icon: rupayIcon },
  { name: 'NetBanking', icon: netbankingIcon },
  { name: 'COD', icon: codIcon },
]

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400'
const linkClass = `hover:underline ${focusRing}`
const headingClass = 'mb-3 text-xs font-normal uppercase text-slate-400'
const container = 'max-w-7xl mx-auto px-4 sm:px-6'

const Footer = () => (
  <footer className="mt-16 bg-[#172337] text-xs leading-5 text-white">
    <div className={`${container} py-10 grid gap-8 lg:grid-cols-12`}>
      <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-6">
        {COLUMNS.map(({ title, links }) => (
          <nav key={title} aria-label={title}>
            <h3 className={headingClass}>{title}</h3>
            <ul className="space-y-1.5 font-semibold">
              {links.map(([label, to]) => (
                <li key={label}>
                  <Link to={to} className={linkClass}>{label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="lg:col-span-5 grid sm:grid-cols-2 gap-6 border-t border-slate-600 pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
        <div>
          <h3 className={headingClass}>Mail Us:</h3>
          <address className="not-italic">
            RdsRoyal Retail &amp; Custom Gifting Pvt. Ltd.,
            <br />
            <a href="mailto:info@rdsroyal.in" className={linkClass}>info@rdsroyal.in</a>
            <br />
            Mon to Sat, 10:00 AM to 7:00 PM
          </address>
        </div>
        <div>
          <h3 className={headingClass}>Registered Office Address:</h3>
          <address className="not-italic">
            RdsRoyal Retail &amp; Custom Gifting Pvt. Ltd.,
            <br />
            Civil Lines, Kanpur, 208001,
            <br />
            Uttar Pradesh, India
          </address>
        </div>
      </div>
    </div>

    <div className="border-t border-slate-600">
      <div className={`${container} py-5 flex flex-wrap items-center justify-center lg:justify-between gap-4`}>
        {SERVICES.map(({ icon: Icon, label, to }) => (
          <Link key={label} to={to} className={`flex items-center gap-2 ${linkClass}`}>
            <Icon className="w-4 h-4 text-yellow-400" aria-hidden="true" />
            {label}
          </Link>
        ))}
        <p>© {new Date().getFullYear()} RdsRoyal.in</p>
        <ul className="flex flex-wrap items-center justify-center gap-2" aria-label="Payment options">
          {PAYMENTS.map(({ name, icon }) => (
            <li key={name} className="flex items-center" title={name}>
              <img
                src={icon}
                alt={name}
                className="h-9 w-9 -my-1 object-contain"
                loading="lazy"
              />
            </li>
          ))}
        </ul>
      </div>
      <p className="pb-4 text-center text-[11px] text-slate-400">
        Developed by Eformx Digital Solutions Pvt Ltd
      </p>
    </div>
  </footer>
)

export default Footer