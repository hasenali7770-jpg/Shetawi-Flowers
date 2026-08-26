import React, { useState } from 'react';
import { Route, Routes, BrowserRouter as Router } from 'react-router-dom';
import { ThemeProvider } from 'next-themes';
import ScrollToTop from './components/ScrollToTop';
import SiteHeader from './components/SiteHeader';
import SiteFooter from './components/SiteFooter';
import ShoppingCart from './components/ShoppingCart';
import IntroAnimation from './components/IntroAnimation';
import { CartProvider } from './hooks/useCart';
import { InventoryProvider } from './hooks/useInventory';
import { LanguageProvider } from './contexts/LanguageContext';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import { Toaster } from './components/ui/toaster';
import HomePage from './pages/HomePage';
import StorePage from './pages/StorePage';
import AboutPage from './pages/AboutPage';
import ProductDetailPage from './pages/ProductDetailPage';
import SuccessPage from './pages/SuccessPage';
import BouquetBuilderPage from './pages/BouquetBuilderPage';
import LoginPage from './pages/LoginPage';
import CheckoutPage from './pages/CheckoutPage';
import PaymentSuccessPage from './pages/PaymentSuccessPage';
import PaymentFailedPage from './pages/PaymentFailedPage';
import InvoicePage from './pages/InvoicePage';
import MyOrdersPage from './pages/MyOrdersPage';
import OrderDetailPage from './pages/OrderDetailPage';
import AdminPaymentsPage from './pages/admin/AdminPaymentsPage';
import AdminPaymentSettingsPage from './pages/admin/AdminPaymentSettingsPage';
import AdminOrdersPage from './pages/admin/AdminOrdersPage';
import AdminReportingPage from './pages/admin/AdminReportingPage';
import AdminInventoryPage from './pages/admin/AdminInventoryPage';
import AdminRoute from './components/AdminRoute';

function App() {
  const [isCartOpen, setIsCartOpen] = useState(false);

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem storageKey="shetawi-theme">
      <LanguageProvider>
        <AuthProvider>
        <Router>
          <InventoryProvider>
          <CartProvider>
            <ScrollToTop />
            <IntroAnimation />
            <div className="flex min-h-[100dvh] flex-col">
              <SiteHeader onOpenCart={() => setIsCartOpen(true)} />
              <main className="flex-grow">
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/store" element={<StorePage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/product/:id" element={<ProductDetailPage />} />
                  <Route path="/success" element={<SuccessPage />} />
                  <Route path="/bouquet" element={<BouquetBuilderPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/checkout" element={<ProtectedRoute redirectTo="/login?redirect=/checkout"><CheckoutPage /></ProtectedRoute>} />
                  <Route path="/payment/success" element={<PaymentSuccessPage />} />
                  <Route path="/payment/failed" element={<PaymentFailedPage />} />
                  <Route path="/payment/result" element={<PaymentSuccessPage />} />
                  <Route path="/invoice/:id" element={<ProtectedRoute><InvoicePage /></ProtectedRoute>} />
                  <Route path="/orders" element={<ProtectedRoute><MyOrdersPage /></ProtectedRoute>} />
                  <Route path="/orders/:id" element={<ProtectedRoute><OrderDetailPage /></ProtectedRoute>} />
                  <Route path="/admin/payments" element={<AdminRoute><AdminPaymentsPage /></AdminRoute>} />
                  <Route path="/admin/payments/transactions" element={<AdminRoute><AdminPaymentsPage initialTab="transactions" /></AdminRoute>} />
                  <Route path="/admin/payments/reports" element={<AdminRoute><AdminPaymentsPage initialTab="reports" /></AdminRoute>} />
                  <Route path="/admin/payments/settings" element={<AdminRoute><AdminPaymentSettingsPage /></AdminRoute>} />
                  <Route path="/admin/orders" element={<AdminRoute><AdminOrdersPage /></AdminRoute>} />
                  <Route path="/admin/reporting" element={<AdminRoute><AdminReportingPage /></AdminRoute>} />
                  <Route path="/admin/inventory" element={<AdminRoute><AdminInventoryPage /></AdminRoute>} />
                </Routes>
              </main>
              <SiteFooter />
            </div>
            <ShoppingCart isCartOpen={isCartOpen} setIsCartOpen={setIsCartOpen} />
            <Toaster />
          </CartProvider>
          </InventoryProvider>
        </Router>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
