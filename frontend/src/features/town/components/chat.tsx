import { MoreHorizontal, Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Message } from '@/features/room/api/chat';
import { ReportDialog } from '@/features/room/components/report-dialog';
import { isTyping } from '../engine/typing';
import { useChat, type ChatView } from '../hooks/use-chat';
import { button, plate } from './plate';

/** The server refuses longer ones: they have to fit over a head. */
export const LONGEST = 200;
/** How many stay in sight while nobody writes. */
const GLANCE = 4;
const writeId = 'alley-write';

type ChatProps = {
    alleyId: string;
    /** Your own user id. */
    me: string;
    /** Several people reported you. */
    locked: boolean;
};

/** The chat over the alley. Enter opens it, Enter sends, and then you walk on. */
export function Chat({ alleyId, me, locked }: ChatProps) {
    const t = useTranslations('town.chat');
    const chat = useChat(alleyId);
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);

    useEffect(() => {
        const press = (event: KeyboardEvent) => {
            if (event.key !== 'Enter' || event.repeat || isTyping(event))
                return;
            // There it presses the button.
            if ((event.target as Element).closest?.('a, button')) return;
            event.preventDefault();
            setOpen(true);
        };
        window.addEventListener('keydown', press);
        return () => window.removeEventListener('keydown', press);
    }, []);

    return (
        <section
            aria-label={t('title')}
            className="absolute bottom-21 left-4.5 z-10 flex w-80 max-w-[calc(100%-2.25rem)] flex-col items-start gap-2.5"
            onKeyDown={(event) => {
                if (event.key === 'Escape' && !event.defaultPrevented) close();
            }}
        >
            {(open || chat.messages.length > 0) && (
                <Messages
                    alleyId={alleyId}
                    me={me}
                    chat={chat}
                    glance={!open}
                    className={open ? 'h-60' : 'pointer-events-none max-h-40'}
                />
            )}
            {open ? (
                <Write
                    autoFocus
                    locked={locked}
                    onSend={(text) => {
                        chat.sending.send(text, null);
                        close();
                    }}
                    onClose={close}
                />
            ) : (
                <button
                    type="button"
                    className={`${button} bg-[#fff4e6] text-[15px]`}
                    onClick={() => setOpen(true)}
                >
                    <b className="mr-2">Enter</b>
                    {t('open')}
                </button>
            )}
        </section>
    );
}

type MessagesProps = {
    alleyId: string;
    me: string;
    chat: ChatView;
    /** Only the latest, and nothing to press. */
    glance?: boolean;
    className?: string;
};

/** What was said, the newest at the end. */
export function Messages({
    alleyId,
    me,
    chat,
    glance = false,
    className = '',
}: MessagesProps) {
    const t = useTranslations('town.chat');
    const [reported, report] = useState<Message>();
    const box = useRef<HTMLDivElement>(null);
    const atEnd = useRef(true);
    const { messages, sending, older, remove } = chat;
    const { outgoing, again, drop } = sending;
    const last = messages.at(-1)?.id;
    useLayoutEffect(() => {
        if (box.current && (glance || atEnd.current))
            box.current.scrollTop = box.current.scrollHeight;
    }, [last, outgoing.length, glance]);
    const name = (message: Message) => message.displayName ?? t('nobody');

    return (
        <div
            ref={box}
            role="log"
            aria-label={t('title')}
            tabIndex={glance ? undefined : 0}
            className={`${plate} w-full overflow-y-auto overscroll-contain bg-[#fff4e6]/95 px-3 py-2 text-[15px] leading-snug font-medium outline-[#ba4374] focus-visible:outline-3 ${className}`}
            onScroll={({ currentTarget: at }) => {
                atEnd.current =
                    at.scrollHeight - at.scrollTop - at.clientHeight < 40;
            }}
        >
            {!glance &&
                (older ? (
                    <button
                        type="button"
                        className="min-h-9 cursor-pointer underline underline-offset-4"
                        onClick={older}
                    >
                        {t('older')}
                    </button>
                ) : (
                    <p className="pb-1 text-[13px]">
                        {!messages.length && `${t('empty')} `}
                        {t('kept')}
                    </p>
                ))}
            <ul className="grid gap-1">
                {(glance ? messages.slice(-GLANCE) : messages).map(
                    (message) => (
                        <li key={message.id} className="flex items-start gap-1">
                            <p
                                className={`min-w-0 flex-1 break-words ${glance ? 'line-clamp-2' : ''}`}
                            >
                                <b>{name(message)}</b> {message.content}
                            </p>
                            {!glance && (
                                <DropdownMenu>
                                    <DropdownMenuTrigger
                                        aria-label={t('actions', {
                                            name: name(message),
                                        })}
                                        className="-my-1 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md outline-[#ba4374] hover:bg-[#f9d3de] focus-visible:outline-3"
                                    >
                                        <MoreHorizontal
                                            aria-hidden
                                            className="size-4"
                                        />
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        {message.userId === me ? (
                                            <DropdownMenuItem
                                                onSelect={() => remove(message)}
                                            >
                                                {t('delete')}
                                            </DropdownMenuItem>
                                        ) : (
                                            <DropdownMenuItem
                                                onSelect={() => report(message)}
                                            >
                                                {t('report')}
                                            </DropdownMenuItem>
                                        )}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            )}
                        </li>
                    ),
                )}
                {outgoing.map((message) => (
                    <li key={message.clientId} className="break-words">
                        <span className={message.failed ? '' : 'opacity-60'}>
                            {message.content}
                        </span>
                        {message.failed && (
                            <span className="pointer-events-auto flex flex-wrap items-center gap-3 text-[13px]">
                                {t('failed')}
                                <button
                                    type="button"
                                    className="min-h-8 cursor-pointer underline underline-offset-4"
                                    onClick={() => again(message)}
                                >
                                    {t('again')}
                                </button>
                                <button
                                    type="button"
                                    className="min-h-8 cursor-pointer underline underline-offset-4"
                                    onClick={() => drop(message.clientId)}
                                >
                                    {t('drop')}
                                </button>
                            </span>
                        )}
                    </li>
                ))}
            </ul>
            {reported && (
                <ReportDialog
                    roomId={alleyId}
                    target={{ name: name(reported), messageId: reported.id }}
                    returnTo={writeId}
                    onClose={() => report(undefined)}
                />
            )}
        </div>
    );
}

type WriteProps = {
    locked: boolean;
    autoFocus?: boolean;
    onSend: (text: string) => void;
    /** Where the chat can be closed: with nothing to send, Enter does it. */
    onClose?: () => void;
};

export function Write({ locked, autoFocus, onSend, onClose }: WriteProps) {
    const t = useTranslations('town.chat');
    const [text, write] = useState('');
    if (locked)
        return (
            <p
                className={`${plate} bg-[#fbd452] px-3 pt-2 pb-1.5 text-[15px] leading-normal font-medium`}
            >
                {t('locked')}
            </p>
        );
    return (
        <form
            className="flex w-full gap-2"
            onSubmit={(event) => {
                event.preventDefault();
                if (!text.trim()) return onClose?.();
                onSend(text.trim());
                write('');
            }}
        >
            <input
                id={writeId}
                autoFocus={autoFocus}
                autoComplete="off"
                value={text}
                maxLength={LONGEST}
                aria-label={t('write')}
                placeholder={t('write')}
                className={`${plate} min-h-11 min-w-0 flex-1 bg-white px-3 text-base leading-normal font-medium outline-[#ba4374] placeholder:text-[#351d2d]/70 focus-visible:outline-3`}
                onChange={({ target }) => write(target.value)}
                onKeyDown={(event) => {
                    // Vietnamese keyboards compose letters, and Enter may finish one.
                    if (event.key === 'Enter' && event.nativeEvent.isComposing)
                        event.preventDefault();
                }}
            />
            <button
                type="submit"
                aria-label={t('send')}
                className={`${button} bg-[#fbd452]`}
            >
                <Send aria-hidden className="size-4.5" />
            </button>
        </form>
    );
}
