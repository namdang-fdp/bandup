import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, CornerUpLeft, Send, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
    Fragment,
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useAccount } from '@/lib/auth/use-account';
import { live } from '@/lib/live/live';
import { markRead, type Message } from '../api/chat';
import { roomKeys } from '../hooks/keys';
import { useMessages, useSendMessage } from '../hooks/use-chat';
import { usePeople } from '../hooks/use-rooms';
import { useTyping } from '../stores/room-session';
import { ChatMessage, OutgoingMessage } from './chat-message';
import { ReportDialog } from './report-dialog';

const writeId = 'chat-write';
const longest = 1000;
const typingLasts = 4_000;
const typingEvery = 2_500;
const together = 5 * 60_000;

/** What the room says to each other. */
export function ChatPanel({
    roomId,
    host,
    visible,
}: {
    roomId: string;
    host: boolean;
    /** Whether the learner has the chat in front of them. */
    visible: boolean;
}) {
    const t = useTranslations('room.chat');
    const query = useMessages(roomId);
    const { outgoing, send, again, drop } = useSendMessage(roomId);
    const [replyTo, reply] = useState<Message | null>(null);
    const [draft, write] = useState('');
    const [reporting, report] = useState<Message | null>(null);
    const input = useRef<HTMLTextAreaElement>(null);
    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <ListState query={query} rows={1}>
                {({ pages }) => (
                    <Log
                        roomId={roomId}
                        messages={pages.flat().reverse()}
                        pages={pages.length}
                        visible={visible}
                        more={query.hasNextPage}
                        loading={query.isFetchingNextPage}
                        onMore={() => void query.fetchNextPage()}
                        waiting={outgoing.length}
                        render={(message, follows) => (
                            <ChatMessage
                                roomId={roomId}
                                message={message}
                                follows={follows}
                                host={host}
                                onReply={() => {
                                    reply(message);
                                    input.current?.focus();
                                }}
                                onReport={() => report(message)}
                            />
                        )}
                    >
                        {outgoing.map((message) => (
                            <OutgoingMessage
                                key={message.clientId}
                                message={message}
                                onAgain={() => again(message)}
                                onDrop={() => drop(message.clientId)}
                            />
                        ))}
                    </Log>
                )}
            </ListState>
            <Typing roomId={roomId} />
            {reporting && (
                <ReportDialog
                    roomId={roomId}
                    target={{
                        name: reporting.displayName ?? t('nobody'),
                        messageId: reporting.id,
                    }}
                    returnTo={writeId}
                    onClose={() => report(null)}
                />
            )}
            <form
                className="grid gap-2 border-t p-3"
                onSubmit={(event) => {
                    event.preventDefault();
                    const text = draft.trim();
                    if (!text) return;
                    send(text, replyTo);
                    write('');
                    reply(null);
                    input.current?.focus();
                }}
            >
                {replyTo && (
                    <div className="bg-muted flex items-center gap-2 rounded-2xl py-1 pr-1 pl-3 text-sm">
                        <CornerUpLeft aria-hidden className="size-4 shrink-0" />
                        <p className="min-w-0 flex-1 truncate">
                            <b>{replyTo.displayName}</b> {replyTo.content}
                        </p>
                        <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-8"
                            aria-label={t('noReply')}
                            onClick={() => {
                                reply(null);
                                input.current?.focus();
                            }}
                        >
                            <X aria-hidden />
                        </Button>
                    </div>
                )}
                <div className="flex items-end gap-2">
                    <Textarea
                        id={writeId}
                        ref={input}
                        rows={1}
                        value={draft}
                        maxLength={longest}
                        aria-label={t('write')}
                        placeholder={t('write')}
                        className="field-sizing-content max-h-36 min-h-11 resize-none"
                        onChange={({ target }) => {
                            write(target.value);
                            if (target.value.trim()) tellTyping(roomId);
                        }}
                        onKeyDown={(event) => {
                            // Vietnamese keyboards compose letters, and Enter may finish one.
                            if (
                                event.key !== 'Enter' ||
                                event.shiftKey ||
                                event.nativeEvent.isComposing ||
                                matchMedia('(pointer: coarse)').matches
                            )
                                return;
                            event.preventDefault();
                            event.currentTarget.form?.requestSubmit();
                        }}
                    />
                    <Button
                        type="submit"
                        size="icon"
                        aria-label={t('send')}
                        disabled={!draft.trim()}
                    >
                        <Send aria-hidden />
                    </Button>
                </div>
            </form>
        </div>
    );
}

let told = 0;
function tellTyping(roomId: string) {
    if (Date.now() - told < typingEvery) return;
    told = Date.now();
    live.send({ type: 'typing', topic: `room:${roomId}` });
}

/** The messages, oldest first. It stays at the end until the learner scrolls up to read. */
function Log({
    roomId,
    messages,
    pages,
    visible,
    more,
    loading,
    onMore,
    waiting,
    render,
    children,
}: {
    roomId: string;
    messages: Message[];
    pages: number;
    visible: boolean;
    more: boolean;
    loading: boolean;
    onMore: () => void;
    waiting: number;
    render: (message: Message, follows: boolean) => React.ReactNode;
    children: React.ReactNode;
}) {
    const t = useTranslations('room.chat');
    const locale = useLocale();
    const queries = useQueryClient();
    const box = useRef<HTMLDivElement>(null);
    const height = useRef(0);
    const [atEnd, setAtEnd] = useState(true);
    const newest = messages.at(-1);

    // Older messages push the others down; the eye should not notice.
    useLayoutEffect(() => {
        const element = box.current;
        if (!element) return;
        element.scrollTop += element.scrollHeight - height.current;
    }, [pages]);
    useLayoutEffect(() => {
        const element = box.current;
        if (!element) return;
        if (atEnd || waiting) element.scrollTop = element.scrollHeight;
        height.current = element.scrollHeight;
    }, [messages.length, waiting, visible, atEnd]);

    const seen = useRef<string>(undefined);
    const read = useEffectEvent(() => {
        if (!newest || !visible || !atEnd || seen.current === newest.id) return;
        if (document.visibilityState === 'hidden') return;
        seen.current = newest.id;
        // It only moves a number, so a failure waits for the next message.
        markRead(roomId, newest.id).then(
            // The button of the chat counts what is new.
            () => queries.invalidateQueries({ queryKey: roomKeys.lists }),
            () => (seen.current = undefined),
        );
    });
    useEffect(() => read(), [newest?.id, visible, atEnd]);
    useEffect(() => {
        const look = () => read();
        document.addEventListener('visibilitychange', look);
        return () => document.removeEventListener('visibilitychange', look);
    }, []);

    const dayOf = (message: Message) =>
        new Date(message.createdAt).toLocaleDateString(locale, {
            weekday: 'long',
            day: 'numeric',
            month: 'numeric',
        });
    return (
        <div className="relative min-h-0 flex-1">
            <div
                ref={box}
                role="log"
                aria-label={t('title')}
                tabIndex={0}
                className="focus-visible:ring-ring/50 h-full overflow-y-auto overscroll-contain px-4 py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
                onScroll={({ currentTarget: element }) => {
                    setAtEnd(
                        element.scrollHeight -
                            element.scrollTop -
                            element.clientHeight <
                            48,
                    );
                    if (element.scrollTop < 80 && more && !loading) onMore();
                }}
            >
                {more ? (
                    <Button
                        size="sm"
                        variant="ghost"
                        className="mx-auto flex"
                        disabled={loading}
                        onClick={onMore}
                    >
                        {t('older')}
                    </Button>
                ) : (
                    <p className="text-muted-foreground pb-2 text-center text-sm">
                        {t(messages.length ? 'beginning' : 'empty')}
                    </p>
                )}
                <ol className="grid">
                    {messages.map((message, i) => {
                        const before = messages[i - 1];
                        const day = dayOf(message);
                        const newDay = !before || dayOf(before) !== day;
                        const follows =
                            !newDay &&
                            before.userId === message.userId &&
                            Date.parse(message.createdAt) -
                                Date.parse(before.createdAt) <
                                together;
                        return (
                            <Fragment key={message.id}>
                                {newDay && (
                                    <li className="text-muted-foreground py-3 text-center text-xs font-bold first-letter:uppercase">
                                        {day}
                                    </li>
                                )}
                                {render(message, follows)}
                            </Fragment>
                        );
                    })}
                    {children}
                </ol>
            </div>
            {!atEnd && (
                <Button
                    size="sm"
                    variant="secondary"
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 shadow-sm"
                    onClick={() => {
                        const element = box.current!;
                        element.scrollTop = element.scrollHeight;
                    }}
                >
                    <ArrowDown aria-hidden />
                    {t('newest')}
                </Button>
            )}
        </div>
    );
}

function Typing({ roomId }: { roomId: string }) {
    const t = useTranslations('room.chat');
    const { session } = useAccount();
    const typing = useTyping();
    const { data: people } = usePeople(roomId);
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const last = Math.max(0, ...Object.values(typing));
        if (Date.now() - last > typingLasts) return;
        const timer = setInterval(() => setNow(Date.now()), 500);
        const stop = setTimeout(() => clearInterval(timer), typingLasts + 1000);
        return () => {
            clearInterval(timer);
            clearTimeout(stop);
        };
    }, [typing]);
    const names = (people ?? [])
        .filter(
            ({ userId }) =>
                userId !== session.id &&
                now - (typing[userId] ?? 0) < typingLasts,
        )
        .map(({ displayName }) => displayName);
    return (
        <p className="text-muted-foreground h-6 truncate px-5 text-sm">
            {names.length > 0 &&
                (names.length < 3
                    ? t('typing', { names: names.join(', ') })
                    : t('manyTyping'))}
        </p>
    );
}
