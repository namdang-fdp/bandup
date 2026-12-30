/** Without what the server refuses: NUL, and half of an emoji that was cut in two. */
export const storable = (text: string) =>
    text
        .replaceAll('\0', '')
        .replace(
            /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g,
            '$1\uFFFD',
        );
