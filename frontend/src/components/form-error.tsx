import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function FormError({ children }: { children: ReactNode }) {
    if (!children) return null;
    return (
        <Alert
            variant="destructive"
            className="bg-destructive-soft animate-in fade-in slide-in-from-top-1 border-transparent"
        >
            <CircleAlert />
            <AlertDescription>{children}</AlertDescription>
        </Alert>
    );
}
