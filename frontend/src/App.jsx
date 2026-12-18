import { useEffect } from 'react'
import { BrowserRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { StoreProvider } from './User/Context/StoreContext'

import Header from './User/Components/Header'
import Navbar from './User/Components/Navbar'
import Footer from './User/Components/Footer'
import AuthModal from './User/Components/AuthModal'
import CartDrawer from './User/Components/CartDrawer'
import ToastContainer from './User/Components/ToastContainer'

import HomePage from './User/Pages/HomePage'
import Product from './User/Pages/Product'
import ProductDetails from './User/Pages/ProductDetails'
import Cart from './User/Pages/Cart'
import Paymennt from './User/Pages/Paymennt'
import Login from './User/Pages/Login'
import CustomDesign from './User/Pages/CustomDesign'
import About from './User/Pages/About'
import Contact from './User/Pages/Contact'
import PrivacyPolicy from './User/Pages/PrivacyPolicy'
import Terms from './User/Pages/Terms'
import CancellationPolicy from './User/Pages/CancellationPolicy'
import ShippingPolicy from './User/Pages/ShippingPolicy'
import TrackOrder from './User/Pages/TrackOrder'
import NotFound from './User/Pages/NotFound'

import AccountLayout from './User/Pages/AccountLayout'
import Dashboard from './User/Pages/Dashboard'
import Profile from './User/Pages/Profile'
import Oder from './User/Pages/Oder'
import OrderDetail from './User/Pages/OrderDetail'
import Wishlist from './User/Pages/Wishlist'
import Wallet from './User/Pages/Wallet'
import Settings from './User/Pages/Settings'

function ScrollToTop() {
  const { pathname, search } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, search])
  return null
}

function MainLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <ScrollToTop />
      <Header />
      <Navbar />
      <div className="flex-1">
        <Outlet />
      </div>
      <Footer />
      <AuthModal />
      <CartDrawer />
      <ToastContainer />
    </div>
  )
}

const App = () => {
  return (
    <BrowserRouter>
      <StoreProvider>
        <Routes>
          <Route path="/" element={<MainLayout />}>
            <Route index element={<HomePage />} />
            <Route path="products" element={<Product />} />
            <Route path="products/:id" element={<ProductDetails />} />
            <Route path="cart" element={<Cart />} />
            <Route path="checkout" element={<Paymennt />} />
            <Route path="payment" element={<Paymennt />} />
            <Route path="wishlist" element={<Wishlist />} />
            <Route path="track-order" element={<TrackOrder />} />
            <Route path="custom-design" element={<CustomDesign />} />
            <Route path="login" element={<Login />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="privacy-policy" element={<PrivacyPolicy />} />
            <Route path="terms" element={<Terms />} />
            <Route path="cancellation-policy" element={<CancellationPolicy />} />
            <Route path="shipping-policy" element={<ShippingPolicy />} />

            <Route path="account" element={<AccountLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="profile" element={<Profile />} />
              <Route path="orders" element={<Oder />} />
              <Route path="orders/:orderId" element={<OrderDetail />} />
              <Route path="track" element={<TrackOrder />} />
              <Route path="wishlist" element={<Wishlist />} />
              <Route path="wallet" element={<Wallet />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </StoreProvider>
    </BrowserRouter>
  )
}

export default App
