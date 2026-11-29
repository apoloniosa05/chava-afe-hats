import { motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage, ToastType } from '@/context/ToastContext';
import { cn } from '@/lib/utils';

interface ToastProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}

const iconMap: Record<ToastType, typeof Info> = {
  success: CheckCircle2,
  info: Info,
  warning: AlertCircle,
  error: AlertCircle,
};

export function Toast({ toast, onDismiss }: ToastProps) {
  const Icon = iconMap[toast.type];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.97 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      role="status"
      className={cn(
        'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[2px] border bg-[var(--color-surface)] p-4 shadow-[0_14px_38px_rgba(0,0,0,0.75)]',
        toast.type === 'error' || toast.type === 'warning'
          ? 'border-[var(--color-primary)]'
          : 'border-[var(--color-border)]'
      )}
    >
      <Icon
        className={cn(
          'mt-0.5 h-4 w-4 shrink-0',
          toast.type === 'error' || toast.type === 'warning' || toast.type === 'success'
            ? 'text-[var(--color-primary)]'
            : 'text-[var(--color-metallic)]'
        )}
        strokeWidth={1.85}
      />

      <div className="min-w-0 flex-1">
        <p className="font-heading text-xs font-semibold tracking-[0.14em] text-[var(--color-text-primary)]">
          {toast.title}
        </p>
        {toast.description && (
          <p className="mt-1 font-body text-xs leading-relaxed text-[var(--color-text-secondary)]">
            {toast.description}
          </p>
        )}
        {toast.action && (
          <button
            type="button"
            onClick={() => {
              toast.action?.onClick();
              onDismiss(toast.id);
            }}
            className="mt-2 font-heading text-[11px] font-semibold tracking-[0.16em] text-[var(--color-primary)] transition-colors hover:text-[var(--color-primary-hover)] cursor-pointer"
          >
            {toast.action.label}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Cerrar notificación"
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] cursor-pointer"
      >
        <X className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>
    </motion.div>
  );
}
