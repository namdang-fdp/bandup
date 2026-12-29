import Link from 'next/link';
import type { PackageItem, SentPackage } from '../api/packages';
import { Findings } from './findings';
import { NewVersion } from './new-version';
import { StateBadge } from './state-badge';

/** Where the sender goes on with what they sent. */
const homes: Record<string, string> = {
    TEST: '/my/tests',
    DECK: '/decks',
    POST: '/my/posts',
};

/** A draft of a package that asked to be published was given back or withdrawn. */
const stateOf = ({ state, content }: PackageItem, submit: boolean) => {
    if (state !== 'CREATED') return state;
    if (!content) return 'DELETED';
    return submit && content.state === 'DRAFT' ? 'RETURNED' : content.state;
};

/** What the sender has to mend first, then what was only noticed, then the rest. */
const rank = (item: PackageItem, submit: boolean) => {
    const state = stateOf(item, submit);
    if (state === 'REJECTED') return 0;
    if (state === 'RETURNED') return 1;
    return item.findings.length ? 2 : 3;
};

/** The items of a package, for its sender. */
export function SentItems({ sent }: { sent: SentPackage }) {
    const { type, submit, items } = sent;
    return (
        <ul className="divide-y">
            {items
                .toSorted((a, b) => rank(a, submit) - rank(b, submit))
                .map((item) => (
                    <Item
                        key={item.id}
                        item={item}
                        state={stateOf(item, submit)}
                        home={homes[type]}
                    />
                ))}
        </ul>
    );
}

function Item({
    item: { ref, content, findings },
    state,
    home,
}: {
    item: PackageItem;
    state: string;
    home?: string;
}) {
    return (
        <li className="grid gap-2 py-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <div className="min-w-0 flex-1 basis-48">
                    {!content ? (
                        // Nothing else names what was refused.
                        <p className="text-muted-foreground font-mono text-sm break-all">
                            {ref}
                        </p>
                    ) : home ? (
                        <Link
                            href={`${home}/${content.contentId}`}
                            className="hover:text-brand-text focus-visible:ring-ring/50 rounded-md font-bold break-words outline-none focus-visible:ring-[3px]"
                        >
                            {content.title}
                        </Link>
                    ) : (
                        <p className="font-bold break-words">{content.title}</p>
                    )}
                </div>
                <StateBadge state={state} />
            </div>
            {content?.newVersion && (
                <NewVersion
                    title={content.title}
                    version={content.newVersion}
                    href={home && `${home}/${content.newVersion.contentId}`}
                />
            )}
            <Findings findings={findings} />
        </li>
    );
}
