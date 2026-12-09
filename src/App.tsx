import { lazy, Suspense } from 'react';
import { MotionConfig } from 'motion/react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@/context/ToastContext';
import { CartProvider } from '@/context/CartContext';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { Home } from '@/pages/Home';

const CheckoutPage = lazy(() =>
  import('@/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const OrderConfirmationPage = lazy(() =>
  import('@/pages/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage }))
);
const PaymentFailedPage = lazy(() =>
  import('@/pages/PaymentFailedPage').then((m) => ({ default: m.PaymentFailedPage }))
);
const TrackOrderPage = lazy(() =>
  import('@/pages/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage }))
);
const AccountPage = lazy(() =>
  import('@/pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const ContactPage = lazy(() =>
  import('@/pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const PolicyPage = lazy(() =>
  import('@/pages/PolicyPage').then((m) => ({ default: m.PolicyPage }))
);
const AdminPage = lazy(() =>
  import('@/pages/admin/AdminPage').then((m) => ({ default: m.AdminPage }))
);

function RouteFallback() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-[var(--color-background)] text-[var(--color-metallic)]">
      <span className="font-heading text-xs tracking-[0.2em]">LOADING...</span>
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <BrowserRouter>
          <CartProvider>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/order-confirmation" element={<OrderConfirmationPage />} />
                <Route path="/payment-failed" element={<PaymentFailedPage />} />
                <Route path="/track-order" element={<TrackOrderPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/faq" element={<PolicyPage forcedKey="faq" />} />
                <Route path="/policies/:slug" element={<PolicyPage />} />
                <Route path="/admin/*" element={<AdminPage />} />
                <Route path="*" element={<Home />} />
              </Routes>
            </Suspense>
            <ToastContainer />
          </CartProvider>
        </BrowserRouter>
      </ToastProvider>
    </MotionConfig>
  );
}

export default App;
