import { useEffect, useState } from 'react';
import { adminFetch } from '@/services/admin';
import { formatCents } from '@/lib/formatCurrency';
import { useLanguage } from '@/context/LanguageContext';
import { ADMIN_TRANSLATIONS } from '@/i18n/adminTranslations';

interface AdminCustomer {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  total_orders: number;
  total_spent_cents: number;
  created_at: string;
  customer_addresses: Array<{
    street_address: string;
    city: string;
    state: string;
    zip_code: string;
  }>;
}

export function CustomersTab() {
  const { language } = useLanguage();
  const at = ADMIN_TRANSLATIONS[language];
  const locale = language === 'es' ? 'es-MX' : 'en-US';
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    const qs = new URLSearchParams({ resource: 'customers' });
    if (search.trim()) qs.set('q', search.trim());
    if (selectedId) qs.set('customerId', selectedId);

    adminFetch<{ customers: AdminCustomer[]; orders: Array<Record<string, unknown>> }>(
      `/api/admin/manage?${qs.toString()}`
    )
      .then((res) => {
        setCustomers(res.customers);
        if (selectedId) setCustomerOrders(res.orders);
      })
      .catch(() => {});
  }, [search, selectedId]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-3xl text-[var(--color-text-primary)]">{at.customers.heading}</h2>
        <p className="text-xs text-[var(--color-text-secondary)]">
          {at.customers.subtitle}
        </p>
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={at.customers.searchPlaceholder}
        className="h-10 w-full max-w-md rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 text-sm"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-7">
          {customers.length === 0 ? (
            <p className="text-sm text-[var(--color-text-secondary)]">{at.customers.empty}</p>
          ) : (
            customers.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`w-full rounded-[2px] border p-4 text-left cursor-pointer ${
                  selectedId === c.id
                    ? 'border-[var(--color-primary)] bg-[var(--color-surface-elevated)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-metallic)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-[var(--color-text-primary)]">
                    {c.first_name} {c.last_name}
                  </span>
                  <span className="font-semibold text-sm">{formatCents(c.total_spent_cents)}</span>
                </div>
                <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                  {c.email} · {c.phone || at.customers.noPhone} · {at.customers.orderCount(c.total_orders)}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 lg:col-span-5">
          {!selectedId ? (
            <p className="text-xs text-[var(--color-text-secondary)]">
              {at.customers.selectPrompt}
            </p>
          ) : (
            <div className="space-y-4">
              <h3 className="font-heading text-xs font-semibold tracking-[0.16em] text-[var(--color-metallic)]">
                {at.customers.purchaseHistory}
              </h3>
              {customerOrders.length === 0 ? (
                <p className="text-xs text-[var(--color-text-secondary)]">{at.customers.noOrdersFound}</p>
              ) : (
                <ul className="divide-y divide-[var(--color-border)] text-xs">
                  {customerOrders.map((o) => {
                    const statusKey = String(o.order_status);
                    const statusLabel = at.common.statusLabels[statusKey] ?? statusKey.toUpperCase();
                    return (
                      <li key={String(o.id)} className="flex justify-between py-2.5">
                        <div>
                          <p className="font-semibold text-[var(--color-text-primary)]">
                            {String(o.order_number)}
                          </p>
                          <p className="text-[var(--color-text-secondary)]">
                            {new Date(String(o.created_at)).toLocaleDateString(locale)} · {statusLabel}
                          </p>
                        </div>
                        <span className="font-semibold">
                          {formatCents(Number(o.total_cents ?? 0))}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
