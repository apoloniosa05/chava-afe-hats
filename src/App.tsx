import { MotionConfig } from 'motion/react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@/context/ToastContext';
import { CartProvider } from '@/context/CartContext';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { Home } from '@/pages/Home';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <CartProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </BrowserRouter>
          <ToastContainer />
        </CartProvider>
      </ToastProvider>
    </MotionConfig>
  );
}

export default App;
