import React from 'react';
import { Loader2, CheckCircle2, XCircle, Clock, ArrowDownLeft, AlertCircle, Ban } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

const STATUS_STYLES = {
  new: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  confirmed: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  preparing: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  designing_bouquet: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
  ready: 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300',
  out_for_delivery: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
  delivered: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
};

// Payment status → icon + color. Matches the task's badge spec:
// Pending (grey + spinner), Processing (blue + loading), Paid (green + check),
// Failed (red + X), Cancelled (grey + X), Refunded (orange + arrow).
const PAYMENT_META = {
  pending: { cls: 'bg-secondary text-muted-foreground', Icon: Clock, spin: false },
  processing: { cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300', Icon: Loader2, spin: true },
  paid: { cls: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300', Icon: CheckCircle2, spin: false },
  failed: { cls: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300', Icon: XCircle, spin: false },
  cancelled: { cls: 'bg-secondary text-muted-foreground', Icon: Ban, spin: false },
  refunded: { cls: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300', Icon: ArrowDownLeft, spin: false },
  partially_refunded: { cls: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300', Icon: ArrowDownLeft, spin: false },
  expired: { cls: 'bg-secondary text-muted-foreground', Icon: AlertCircle, spin: false },
};

export function StatusBadge({ status }) {
  const { t } = useLanguage();
  const cls = STATUS_STYLES[status] || 'bg-muted text-muted-foreground';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${cls}`}>
      {t.orders.status[status] || status}
    </span>
  );
}

export function PaymentStatusBadge({ status }) {
  const { t } = useLanguage();
  const meta = PAYMENT_META[status] || { cls: 'bg-muted text-muted-foreground', Icon: Clock, spin: false };
  const { Icon, cls, spin } = meta;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${cls}`}>
      <Icon className={`h-3.5 w-3.5 ${spin ? 'animate-spin' : ''}`} strokeWidth={2} />
      {t.orders.paymentStatus[status] || status}
    </span>
  );
}

export default StatusBadge;
