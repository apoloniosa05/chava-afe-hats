import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  LogOut,
  Package,
  Percent,
  Settings,
  ShoppingBag,
  Truck,
  Users,
} from 'lucide-react';
import { AdminGate } from '@/pages/admin/AdminGate';
import { DashboardTab } from '@/pages/admin/DashboardTab';
import { ProductsTab } from '@/pages/admin/ProductsTab';
import { OrdersTab } from '@/pages/admin/OrdersTab';
import { CustomersTab } from '@/pages/admin/CustomersTab';
import { DiscountsTab } from '@/pages/admin/DiscountsTab';
import { ShippingTab } from '@/pages/admin/ShippingTab';
import { SettingsTab } from '@/pages/admin/SettingsTab';

type AdminTab =
  | 'dashboard'
  | 'orders'
  | 'products'
  | 'customers'
  | 'discounts'
  | 'shipping'
  | 'settings';

export function AdminPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  return (
    <AdminGate>
      {(authState, _refresh, signOut) => {
        const navItems: Array<{ id: AdminTab; label: string; icon: typeof BarChart3 }> = [
          { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
          { id: 'orders', label: 'Orders', icon: ShoppingBag },
          { id: 'products', label: 'Products', icon: Package },
          { id: 'customers', label: 'Customers', icon: Users },
          { id: 'discounts', label: 'Discounts', icon: Percent },
          { id: 'shipping', label: 'Shipping', icon: Truck },
          ...(authState.admin.role !== 'fulfillment'
            ? [{ id: 'settings' as const, label: 'Settings & Tax', icon: Settings }]
            : []),
        ];

        return (
          <div className="min-h-svh bg-[var(--color-background)] text-[var(--color-text-primary)]">
            {/* Top Bar */}
            <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-background-secondary)]/95 px-4 py-3 backdrop-blur-md sm:px-6 print:hidden">
              <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Link to="/" className="font-display text-2xl tracking-tight">
                    CHAVA × AFE <span className="text-[var(--color-primary)]">ADMIN</span>
                  </Link>
                  <span className="rounded-[2px] border border-[var(--color-border)] px-2 py-0.5 font-heading text-[10px] tracking-[0.14em] text-[var(--color-metallic)]">
                    STRIPE: {authState.stripeMode.toUpperCase()}
                  </span>
                  <span
                    className={`rounded-[2px] border px-2 py-0.5 font-heading text-[10px] tracking-[0.14em] ${
                      authState.commerceLiveEnabled
                        ? 'border-emerald-500/50 text-emerald-300'
                        : 'border-[var(--color-primary)]/50 text-[var(--color-primary-hover)]'
                    }`}
                  >
                    {authState.commerceLiveEnabled ? 'LIVE SALES' : 'PRE-LAUNCH'}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className="hidden text-[var(--color-text-secondary)] sm:inline">
                    {authState.admin.email} ({authState.admin.role})
                  </span>
                  <button
                    type="button"
                    onClick={signOut}
                    className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--color-border)] px-3 py-1.5 font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)] hover:border-[var(--color-primary)] hover:text-white cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>SIGN OUT</span>
                  </button>
                </div>
              </div>
            </header>

            <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
              {/* Navigation */}
              <aside className="lg:col-span-2 print:hidden">
                <nav className="flex flex-wrap gap-1.5 lg:flex-col">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`inline-flex items-center gap-2.5 rounded-[2px] border px-3 py-2.5 text-left font-heading text-xs tracking-[0.14em] transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-metallic)] hover:border-white hover:text-white'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </aside>

              {/* Main Content */}
              <main className="lg:col-span-10">
                {activeTab === 'dashboard' && <DashboardTab />}
                {activeTab === 'orders' && <OrdersTab role={authState.admin.role} />}
                {activeTab === 'products' && <ProductsTab />}
                {activeTab === 'customers' && <CustomersTab />}
                {activeTab === 'discounts' && <DiscountsTab />}
                {activeTab === 'shipping' && <ShippingTab />}
                {activeTab === 'settings' && (
                  <SettingsTab hasMfaEnrolled={authState.hasMfaEnrolled} />
                )}
              </main>
            </div>
          </div>
        );
      }}
    </AdminGate>
  );
}
