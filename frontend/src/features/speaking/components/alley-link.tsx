import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useFeatures } from '@/lib/control/use-pulse';

type AlleyLinkProps = Pick<ComponentProps<typeof Button>, 'size'> & {
    children: ReactNode;
};

/** The way to the alley, once it is known to be open to this person. */
export const AlleyLink = ({ size, children }: AlleyLinkProps) =>
    useFeatures()?.includes('ALLEY') ? (
        <Button asChild variant="outline" size={size}>
            <Link href="/alley">{children}</Link>
        </Button>
    ) : null;
