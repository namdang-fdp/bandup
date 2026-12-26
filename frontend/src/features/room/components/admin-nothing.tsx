import { Card } from '@/components/ui/card';

export const Nothing = ({ children }: { children: string }) => (
    <Card className="items-center gap-4 px-6 py-12 text-center">
        <p className="text-lg font-bold">{children}</p>
    </Card>
);
