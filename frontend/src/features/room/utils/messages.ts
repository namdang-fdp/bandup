import type { InfiniteData } from '@tanstack/react-query';
import type { Message } from '../api/chat';

export type MessagePages = InfiniteData<Message[], string | undefined>;

/** Puts a message where it belongs: over its older self, or first. Ids grow with time. */
export function withMessage(
    pages: MessagePages | undefined,
    message: Message,
): MessagePages | undefined {
    if (!pages) return pages;
    const known = pages.pages.some((page) =>
        page.some(({ id }) => id === message.id),
    );
    if (known)
        return {
            ...pages,
            pages: pages.pages.map((page) =>
                page.map((old) => (old.id === message.id ? message : old)),
            ),
        };
    const oldest = pages.pages.at(-1)?.at(-1);
    // An edit of something not loaded yet comes with its page.
    if (oldest && message.id < oldest.id) return pages;
    const [first = [], ...rest] = pages.pages;
    return {
        ...pages,
        pages: [
            [...first, message].sort((a, b) => (a.id < b.id ? 1 : -1)),
            ...rest,
        ],
    };
}

export const withoutMessage = (
    pages: MessagePages | undefined,
    messageId: string,
): MessagePages | undefined =>
    pages && {
        ...pages,
        pages: pages.pages.map((page) =>
            page.filter(({ id }) => id !== messageId),
        ),
    };

const link = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g;

/** Splits text at its links. Everything else stays text, whatever it looks like. */
export const withLinks = (text: string) =>
    text
        .split(link)
        .map((part, i) => ({ text: part, link: i % 2 === 1 }))
        .filter(({ text }) => text);

/** The code in whatever was pasted: a link, or the code with other letters around it. */
export function toCode(typed: string) {
    const code = typed.trim().replace(/^.*\/join\//, '');
    return code
        .replace(/[^a-z0-9]/gi, '')
        .toUpperCase()
        .slice(0, 8);
}
