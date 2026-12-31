import type { Messages, NestedKeyOf } from 'next-intl';
import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { pick } from './pick';
import { TextProvider } from './text-provider';

type Path = NestedKeyOf<Messages>;
export type TextName = Path | `${Path}.*`;

/**
 * Sends the named texts to the browser, for the client components inside. Server components need
 * none of this. `tests/unit/i18n/routes.test.ts` tells which names a route lacks.
 */
export async function Texts({
    names,
    children,
}: {
    names: readonly TextName[];
    children: ReactNode;
}) {
    return (
        <TextProvider messages={pick(await getMessages(), names)}>
            {children}
        </TextProvider>
    );
}
