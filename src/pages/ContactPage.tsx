import { useEffect, useState, type FormEvent } from 'react';
import { Mail, Send } from 'lucide-react';
import { StorefrontLayout } from '@/components/layout/StorefrontLayout';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/context/LanguageContext';
import { submitContactMessage } from '@/services/checkout';

export function ContactPage() {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = t.contact.pageTitle;
  }, [t.contact.pageTitle]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setSubmitting(true);
    try {
      const reply = await submitContactMessage({ name, email, orderNumber, subject, message });
      setStatus({ type: 'ok', text: reply });
      setName('');
      setEmail('');
      setOrderNumber('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to send your message.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <StorefrontLayout>
      <section className="py-12 sm:py-16 lg:py-20">
        <Container className="max-w-2xl">
          <div className="mb-8 border-b border-[var(--color-border)] pb-6">
            <span className="font-heading text-xs font-semibold tracking-[0.2em] text-[var(--color-primary)]">
              {t.contact.eyebrow}
            </span>
            <h1 className="mt-1 font-display text-4xl tracking-tight text-[var(--color-text-primary)] sm:text-5xl">
              {t.contact.title}
            </h1>
            <p className="mt-2 font-body text-sm text-[var(--color-text-secondary)]">
              {t.contact.subtitle}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-name" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                  {t.contact.name}
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="contact-email" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                  {t.contact.email}
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-order" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                  {t.contact.orderNumber}
                </label>
                <input
                  id="contact-order"
                  type="text"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
                  placeholder="CAH-2026-XXXXXXXX"
                  className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="contact-subject" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                  {t.contact.subject}
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] px-3.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-message" className="block font-heading text-[11px] tracking-[0.14em] text-[var(--color-metallic)]">
                {t.contact.message}
              </label>
              <textarea
                id="contact-message"
                rows={5}
                required
                minLength={10}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1.5 w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-sm"
              />
            </div>

            {status && (
              <div
                className={`flex items-center gap-2 rounded-[2px] border p-3 text-xs ${
                  status.type === 'ok'
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-text-primary)]'
                    : 'border-red-500/60 bg-red-500/10 text-red-200'
                }`}
              >
                <Mail className="h-4 w-4 shrink-0" />
                <span>{status.text}</span>
              </div>
            )}

            <Button type="submit" variant="primary" size="md" disabled={submitting}>
              <Send className="h-4 w-4" />
              <span>{submitting ? t.contact.sending : t.contact.send}</span>
            </Button>
          </form>
        </Container>
      </section>
    </StorefrontLayout>
  );
}
