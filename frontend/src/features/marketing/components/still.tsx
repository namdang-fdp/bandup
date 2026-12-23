/** A picture of the hill, taken by `scripts/hill-stills.ts`. The words next to it say what matters, so it has no alt text. */
export function Still({
    name,
    first = false,
}: {
    name: string;
    first?: boolean;
}) {
    return (
        <picture className="still">
            <source
                media="(max-width: 899px) and (orientation: portrait)"
                srcSet={`/landing/${name}-tall.webp`}
            />
            {/* Two crops for two layouts, already the right size: nothing for next/image to do. */}
            {}
            <img
                src={`/landing/${name}-wide.webp`}
                alt=""
                fetchPriority={first ? 'high' : 'low'}
                loading={first ? 'eager' : 'lazy'}
            />
        </picture>
    );
}
