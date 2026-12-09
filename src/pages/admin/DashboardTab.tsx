import { useEffect, useState } from 'react';
import { AlertTriangle, DollarSign, Package, ShoppingCart, TrendingUp } from 'lucide-react';
import { adminFetch } from '@/services/admin';
import { formatCents } from '@/lib/formatCurrency';

interface DashboardData {
  metrics: {
    dailySalesCents: number;
    weeklySalesCents: number;
    monthlySalesCents: number;
    annualSalesCents: number;
    grossRevenueCents: number;
    totalRefundsCents: number;
    totalOrders: number;
    paidOrderCount: number;
    pendingOrders: number;
    shippedOrders: number;
    totalUnitsSold: number;
    averageOrderValueCents: number;
    totalShippingChargedCents: number;
    totalActualShippingCents: number;
    estimatedProfitCents: number | null;
    outOfStockCount: number;
    lowStockCount: number;
  };
  dailySeries: Array<{ date: string; cents: number }>;
  topProducts: Array<{ sku: string; name: string; units: number; revenueCents: number }>;
  outOfStockProducts: Array<{ id: string; sku: string; name: string }>;
  lowStockItems: Array<{
    productId: string;
    sku: string;
    name: string;
    available: number;
    threshold: number;
  }>;
}

export function DashboardTab() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminFetch<DashboardData>('/api/admin/manage?resource=dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard.'));
  }, []);

  if (error) {
    return <p className="text-sm text-[var(--color-primary-hover)]">{error}</p>;
  }
  if (!data) {
    return <p className="text-sm text-[var(--color-text-secondary)]">Loading metrics...</p>;
  }

  const m = data.metrics;
  const maxDailyCents = Math.max(100, ...data.dailySeries.map((d) => d.cents));

  const kpis = [
    { label: 'Daily Sales', value: formatCents(m.dailySalesCents), icon: DollarSign },
    { label: 'Weekly Sales', value: formatCents(m.weeklySalesCents), icon: TrendingUp },
    { label: 'Monthly Sales', value: formatCents(m.monthlySalesCents), icon: TrendingUp },
    { label: 'Annual Sales', value: formatCents(m.annualSalesCents), icon: DollarSign },
    { label: 'Gross Revenue', value: formatCents(m.grossRevenueCents), icon: DollarSign },
    { label: 'Refunds', value: formatCents(m.totalRefundsCents), icon: AlertTriangle },
    { label: 'Total Orders', value: String(m.totalOrders), icon: ShoppingCart },
    { label: 'Pending Fulfillment', value: String(m.pendingOrders), icon: Package },
    { label: 'Shipped Orders', value: String(m.shippedOrders), icon: Package },
    { label: 'Caps Sold', value: String(m.totalUnitsSold), icon: Package },
    { label: 'Avg Order Value', value: formatCents(m.averageOrderValueCents), icon: DollarSign },
    {
      label: 'Shipping Charged / Actual',
      value: `${formatCents(m.totalShippingChargedCents)} / ${formatCents(m.totalActualShippingCents)}`,
      icon: Package,
    },
    {
      label: 'Estimated Profit',
      value:
        m.estimatedProfitCents !== null
          ? formatCents(m.estimatedProfitCents)
          : 'Needs unit cost & actual shipping',
      icon: TrendingUp,
    },
    { label: 'Out of Stock / Low Stock', value: `${m.outOfStockCount} / ${m.lowStockCount}`, icon: AlertTriangle },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-3xl text-[var(--color-text-primary)]">OVERVIEW.</h2>
        <p className="text-xs text-[var(--color-text-secondary)]">
          Live revenue, fulfillment, and inventory metrics from PostgreSQL.
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
            >
              <div className="flex items-center justify-between text-[var(--color-text-secondary)]">
                <span className="font-heading text-[11px] tracking-[0.14em]">{kpi.label}</span>
                <Icon className="h-4 w-4 text-[var(--color-primary)]" />
              </div>
              <p className="mt-2 font-body text-lg font-semibold text-[var(--color-text-primary)]">
                {kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* 30-Day Revenue Chart */}
      <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-heading text-xs font-semibold tracking-[0.18em] text-[var(--color-metallic)]">
            LAST 30 DAYS NET REVENUE (USD)
          </h3>
          <span className="text-xs text-[var(--color-text-secondary)]">
            Peak day: {formatCents(maxDailyCents)}
          </span>
        </div>

        <div className="flex h-40 items-end gap-1 border-b border-[var(--color-border)] pb-2">
          {data.dailySeries.map((day) => {
            const heightPct = day.cents > 0 ? Math.max(4, Math.round((day.cents / maxDailyCents) * 100)) : 2;
            return (
              <div
                key={day.date}
                title={`${day.date}: ${formatCents(day.cents)}`}
                className="group relative flex-1 flex flex-col justify-end h-full"
              >
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full rounded-t-[1px] transition-colors ${
                    day.cents > 0 ? 'bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]' : 'bg-[var(--color-border)]/40'
                  }`}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Selling + Stock Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <h3 className="mb-4 font-heading text-xs font-semibold tracking-[0.18em] text-[var(--color-metallic)]">
            TOP SELLING CAPS
          </h3>
          {data.topProducts.length === 0 ? (
            <p className="text-xs text-[var(--color-text-secondary)]">No paid sales recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--color-border)] text-sm">
              {data.topProducts.map((p) => (
                <li key={p.sku} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-[var(--color-text-primary)]">{p.name}</p>
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      {p.sku} · {p.units} units
                    </p>
                  </div>
                  <span className="font-semibold">{formatCents(p.revenueCents)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <h3 className="mb-4 font-heading text-xs font-semibold tracking-[0.18em] text-[var(--color-metallic)]">
            INVENTORY ALERTS
          </h3>
          {data.outOfStockProducts.length === 0 && data.lowStockItems.length === 0 ? (
            <p className="text-xs text-[var(--color-text-secondary)]">All SKUs are above low-stock thresholds.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {data.outOfStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2"
                >
                  <span>
                    {p.name} ({p.sku})
                  </span>
                  <span className="font-heading text-red-400">OUT OF STOCK</span>
                </div>
              ))}
              {data.lowStockItems.map((i, idx) => (
                <div
                  key={`${i.productId}-${idx}`}
                  className="flex items-center justify-between rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2"
                >
                  <span>
                    {i.name} ({i.sku})
                  </span>
                  <span className="font-heading text-[var(--color-primary-hover)]">
                    {i.available} LEFT (THRESHOLD {i.threshold})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
