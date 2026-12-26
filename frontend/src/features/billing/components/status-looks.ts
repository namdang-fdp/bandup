import type { Order } from '../api/billing';

export const statusLooks: Record<Order['status'], string> = {
    PENDING: 'bg-warning-soft text-warning',
    PAID: 'bg-success-soft text-success',
    CANCELLED: 'bg-muted text-muted-foreground',
    EXPIRED: 'bg-warning-soft text-warning',
    FAILED: 'bg-destructive-soft text-destructive',
    REFUNDED: 'bg-info-soft text-info',
};
