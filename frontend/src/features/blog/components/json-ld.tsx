/**
 * Facts about a page for search engines. The second place besides SafeHtml that writes HTML by hand:
 * React would escape the quotes, and then nobody could read it. No "<" is left, so nothing in the
 * data can end the script.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
                __html: JSON.stringify({
                    '@context': 'https://schema.org',
                    ...data,
                }).replace(/</g, '\\u003c'),
            }}
        />
    );
}
