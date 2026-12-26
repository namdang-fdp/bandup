'use client';

// The only file that loads Tiptap. Pages that show articles must never import it.
import { mergeAttributes, Node, type JSONContent } from '@tiptap/core';
import { Blockquote } from '@tiptap/extension-blockquote';
import { ListItem } from '@tiptap/extension-list';
import {
    Table,
    TableCell,
    TableHeader,
    TableRow,
} from '@tiptap/extension-table';
import {
    EditorContent,
    NodeViewContent,
    NodeViewWrapper,
    ReactNodeViewRenderer,
    useEditor,
    useEditorState,
    type Editor,
    type NodeViewProps,
} from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import {
    Bold,
    Heading2,
    Heading3,
    Heading4,
    ImagePlus,
    Italic,
    Link2,
    List,
    ListOrdered,
    LoaderCircle,
    MessageSquareWarning,
    Minus,
    Redo2,
    Table2,
    TextQuote,
    Trash2,
    Undo2,
    type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    createContext,
    useContext,
    useId,
    useImperativeHandle,
    useRef,
    useState,
    type Ref,
    type SyntheticEvent,
} from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { Picture } from '../api/posts';
import { safeHref } from '../utils/doc';

const flow = '(paragraph | bulletList | orderedList)+';
const tones = ['NOTE', 'TIP', 'WARNING'] as const;
const Pictures = createContext<Picture[]>([]);

const Callout = Node.create({
    name: 'callout',
    group: 'block',
    content: flow,
    defining: true,
    addAttributes: () => ({ tone: { default: 'NOTE' } }),
    parseHTML: () => [{ tag: 'aside[data-tone]' }],
    renderHTML: ({ node, HTMLAttributes }) => [
        'aside',
        mergeAttributes(HTMLAttributes, { 'data-tone': node.attrs.tone }),
        0,
    ],
    addNodeView: () => ReactNodeViewRenderer(CalloutBox),
});

/** Points to a picture of this article. An address from somewhere else has no place here. */
const PostImage = Node.create({
    name: 'image',
    group: 'block',
    atom: true,
    draggable: true,
    addAttributes: () => ({
        imageId: { default: null },
        alt: { default: '' },
        caption: { default: '' },
    }),
    parseHTML: () => [{ tag: 'figure[data-image-id]' }],
    renderHTML: ({ node }) => [
        'figure',
        { 'data-image-id': node.attrs.imageId },
    ],
    addNodeView: () => ReactNodeViewRenderer(ImageBox),
});

const extensions = [
    StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        blockquote: false,
        listItem: false,
        code: false,
        codeBlock: false,
        strike: false,
        underline: false,
        link: {
            openOnClick: false,
            defaultProtocol: 'https',
            isAllowedUri: (url) => safeHref(url) !== null,
        },
    }),
    Blockquote.extend({ content: flow }),
    ListItem.extend({
        content: 'paragraph (paragraph | bulletList | orderedList)*',
    }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader.extend({ content: flow }),
    TableCell.extend({ content: flow }),
    Callout,
    PostImage,
];

export type RichEditorHandle = {
    json: () => JSONContent;
    set: (doc: JSONContent) => void;
};

/** Writes the text of an article. What comes out still has to pass `fromEditor`. */
export default function RichEditor({
    start,
    pictures,
    label,
    onChange,
    onPicture,
    handle,
}: {
    start: JSONContent;
    pictures: Picture[];
    label: string;
    onChange: () => void;
    /** Uploads a file; null when that failed, which was already shown. */
    onPicture: (file: File) => Promise<Picture | null>;
    /** Not `ref`: next/dynamic keeps that one for itself. */
    handle: Ref<RichEditorHandle>;
}) {
    const [uploading, count] = useState(0);
    // Later ones are ignored: the text lives in the editor.
    const [content] = useState(start);
    const editor = useEditor({
        extensions,
        content,
        immediatelyRender: false,
        shouldRerenderOnTransaction: false,
        editorProps: {
            attributes: {
                'aria-label': label,
                'aria-multiline': 'true',
                role: 'textbox',
                class: 'min-h-96 px-4 py-4 outline-none md:px-5',
            },
        },
        onUpdate: onChange,
    });
    async function insert(files: File[]) {
        for (const file of files) {
            count((n) => n + 1);
            const picture = await onPicture(file);
            count((n) => n - 1);
            if (picture)
                editor
                    ?.chain()
                    .focus()
                    .insertContent({
                        type: 'image',
                        attrs: { imageId: picture.id },
                    })
                    .run();
        }
    }
    /** Takes pictures out of what was pasted or dropped, before the editor sees it. */
    function take(event: SyntheticEvent, data: DataTransfer) {
        const files = [...data.files].filter(({ type }) =>
            type.startsWith('image/'),
        );
        if (!files.length) return;
        event.preventDefault();
        event.stopPropagation();
        void insert(files);
    }
    useImperativeHandle(handle, () => ({
        json: () => editor?.getJSON() ?? content,
        set: (doc) => {
            editor?.commands.setContent(doc, { emitUpdate: false });
        },
    }));
    return (
        <Pictures.Provider value={pictures}>
            <div className="grid gap-3">
                {editor && (
                    <Toolbar
                        editor={editor}
                        uploading={uploading > 0}
                        onFiles={(files) => void insert(files)}
                    />
                )}
                <div
                    className={cn(
                        'bg-card border-input focus-within:border-ring focus-within:ring-ring/50 min-h-96 rounded-3xl border-2 focus-within:ring-[3px]',
                        'text-[1.0625rem] leading-[1.8] break-words [&_.tiptap>*+*]:mt-4',
                        '[&_h2]:text-2xl [&_h3]:text-xl [&_h4]:text-lg [&_strong]:font-extrabold',
                        '[&_a]:text-brand-text [&_a]:underline [&_a]:underline-offset-4',
                        '[&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6',
                        '[&_blockquote]:border-brand [&_blockquote]:border-l-4 [&_blockquote]:pl-5 [&_blockquote]:italic',
                        '[&_th]:bg-muted [&_.selectedCell]:bg-accent [&_.tableWrapper]:overflow-x-auto [&_table]:w-full [&_td]:border [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_th]:border [&_th]:px-3 [&_th]:py-2 [&_th]:text-left',
                        '[&_.ProseMirror-selectednode]:ring-ring [&_.ProseMirror-selectednode]:rounded-3xl [&_.ProseMirror-selectednode]:ring-[3px]',
                    )}
                    onPasteCapture={(event) => take(event, event.clipboardData)}
                    onDropCapture={(event) => take(event, event.dataTransfer)}
                >
                    <EditorContent editor={editor} />
                </div>
            </div>
        </Pictures.Provider>
    );
}

function Tool({
    icon: Icon,
    name,
    active,
    disabled,
    onClick,
    ...props
}: {
    icon: LucideIcon;
    name: string;
    active?: boolean;
} & Omit<React.ComponentProps<typeof Button>, 'name'>) {
    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
                'size-10 rounded-xl',
                active && 'bg-card text-brand-text shadow-xs',
            )}
            aria-label={name}
            title={name}
            aria-pressed={active}
            disabled={disabled}
            // The text keeps its selection.
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClick}
            {...props}
        >
            <Icon className="size-5" />
        </Button>
    );
}

function Toolbar({
    editor,
    uploading,
    onFiles,
}: {
    editor: Editor;
    uploading: boolean;
    onFiles: (files: File[]) => void;
}) {
    const t = useTranslations('blog.editor');
    const input = useRef<HTMLInputElement>(null);
    const [linking, link] = useState(false);
    const now = useEditorState({
        editor,
        selector: ({ editor }) => ({
            bold: editor.isActive('bold'),
            italic: editor.isActive('italic'),
            link: editor.isActive('link'),
            levels: [2, 3, 4].map((level) =>
                editor.isActive('heading', { level }),
            ),
            bullets: editor.isActive('bulletList'),
            numbers: editor.isActive('orderedList'),
            quote: editor.isActive('blockquote'),
            callout: editor.isActive('callout'),
            table: editor.isActive('table'),
            undo: editor.can().undo(),
            redo: editor.can().redo(),
        }),
    });
    const run = () => editor.chain().focus();
    // A menu would give the focus back to its button, and the next letter would be lost.
    const backToText = (event: Event) => {
        event.preventDefault();
        editor.commands.focus();
    };
    const headings = [Heading2, Heading3, Heading4];
    return (
        <div
            role="toolbar"
            aria-label={t('toolbar')}
            className="bg-muted sticky top-0 z-10 flex flex-wrap items-center gap-0.5 rounded-2xl p-1 md:top-21"
        >
            <Tool
                icon={Bold}
                name={t('bold')}
                active={now.bold}
                onClick={() => run().toggleBold().run()}
            />
            <Tool
                icon={Italic}
                name={t('italic')}
                active={now.italic}
                onClick={() => run().toggleItalic().run()}
            />
            <Tool
                icon={Link2}
                name={t('link')}
                active={now.link}
                onClick={() => link(true)}
            />
            {([2, 3, 4] as const).map((level, i) => (
                <Tool
                    key={level}
                    icon={headings[i]}
                    name={t('heading', { level: level - 1 })}
                    active={now.levels[i]}
                    onClick={() => run().toggleHeading({ level }).run()}
                />
            ))}
            <Tool
                icon={List}
                name={t('bullets')}
                active={now.bullets}
                onClick={() => run().toggleBulletList().run()}
            />
            <Tool
                icon={ListOrdered}
                name={t('numbers')}
                active={now.numbers}
                onClick={() => run().toggleOrderedList().run()}
            />
            <Tool
                icon={TextQuote}
                name={t('quote')}
                active={now.quote}
                onClick={() => run().toggleBlockquote().run()}
            />
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Tool
                        icon={MessageSquareWarning}
                        name={t('callout')}
                        active={now.callout}
                    />
                </DropdownMenuTrigger>
                <DropdownMenuContent onCloseAutoFocus={backToText}>
                    {tones.map((tone) => (
                        <DropdownMenuItem
                            key={tone}
                            onSelect={() =>
                                now.callout
                                    ? run()
                                          .updateAttributes('callout', { tone })
                                          .run()
                                    : run().wrapIn('callout', { tone }).run()
                            }
                        >
                            {t(`tone.${tone}`)}
                        </DropdownMenuItem>
                    ))}
                    {now.callout && (
                        <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                onSelect={() => run().lift('callout').run()}
                            >
                                {t('calloutOff')}
                            </DropdownMenuItem>
                        </>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
            <Tool
                icon={uploading ? LoaderCircle : ImagePlus}
                name={t(uploading ? 'uploading' : 'image')}
                aria-busy={uploading}
                disabled={uploading}
                onClick={() => input.current?.click()}
            />
            <input
                ref={input}
                type="file"
                accept="image/*"
                hidden
                onChange={({ target }) => {
                    onFiles([...(target.files ?? [])]);
                    // The same file may be chosen again.
                    target.value = '';
                }}
            />
            {now.table ? (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Tool icon={Table2} name={t('tableMenu')} active />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent onCloseAutoFocus={backToText}>
                        <DropdownMenuItem
                            onSelect={() => run().addRowAfter().run()}
                        >
                            {t('rowAdd')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() => run().addColumnAfter().run()}
                        >
                            {t('columnAdd')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() => run().deleteRow().run()}
                        >
                            {t('rowRemove')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() => run().deleteColumn().run()}
                        >
                            {t('columnRemove')}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => run().deleteTable().run()}
                        >
                            <Trash2 />
                            {t('tableRemove')}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            ) : (
                <Tool
                    icon={Table2}
                    name={t('table')}
                    onClick={() =>
                        run()
                            .insertTable({
                                rows: 3,
                                cols: 3,
                                withHeaderRow: true,
                            })
                            .run()
                    }
                />
            )}
            <Tool
                icon={Minus}
                name={t('line')}
                onClick={() => run().setHorizontalRule().run()}
            />
            <span className="ml-auto flex">
                <Tool
                    icon={Undo2}
                    name={t('undo')}
                    disabled={!now.undo}
                    onClick={() => run().undo().run()}
                />
                <Tool
                    icon={Redo2}
                    name={t('redo')}
                    disabled={!now.redo}
                    onClick={() => run().redo().run()}
                />
            </span>
            {linking && (
                <LinkDialog editor={editor} onClose={() => link(false)} />
            )}
        </div>
    );
}

function LinkDialog({
    editor,
    onClose,
}: {
    editor: Editor;
    onClose: () => void;
}) {
    const t = useTranslations('blog.editor');
    const id = useId();
    const before = String(editor.getAttributes('link').href ?? '');
    const [typed, type] = useState(before);
    const [wrong, refuse] = useState(false);
    const run = () => editor.chain().focus().extendMarkRange('link');
    return (
        <Dialog open onOpenChange={onClose}>
            <DialogContent>
                <form
                    className="grid gap-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const href = safeHref(typed);
                        if (!href) return refuse(true);
                        // Without a selection the address itself becomes the text.
                        if (editor.state.selection.empty && !before)
                            editor
                                .chain()
                                .focus()
                                .insertContent({
                                    type: 'text',
                                    text: href,
                                    marks: [{ type: 'link', attrs: { href } }],
                                })
                                .run();
                        else run().setLink({ href }).run();
                        onClose();
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>{t('link')}</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-2">
                        <Label htmlFor={id}>{t('address')}</Label>
                        <Input
                            id={id}
                            value={typed}
                            inputMode="url"
                            autoCapitalize="none"
                            spellCheck={false}
                            placeholder="https://"
                            aria-invalid={wrong}
                            onChange={({ target }) => {
                                type(target.value);
                                refuse(false);
                            }}
                        />
                    </div>
                    <FormError>{wrong && t('addressWrong')}</FormError>
                    <DialogFooter>
                        {before && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    run().unsetLink().run();
                                    onClose();
                                }}
                            >
                                {t('linkRemove')}
                            </Button>
                        )}
                        <Button type="submit">{t('linkSet')}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function CalloutBox({ node }: NodeViewProps) {
    const t = useTranslations('blog.editor');
    const tone = node.attrs.tone as (typeof tones)[number];
    const looks = {
        NOTE: 'bg-info-soft',
        TIP: 'bg-secondary',
        WARNING: 'bg-warning-soft',
    };
    return (
        <NodeViewWrapper
            as="aside"
            className={cn('rounded-3xl px-5 py-4', looks[tone])}
        >
            <p
                contentEditable={false}
                className="text-muted-foreground text-sm font-extrabold select-none"
            >
                {t(`tone.${tone}`)}
            </p>
            <NodeViewContent className="font-semibold" />
        </NodeViewWrapper>
    );
}

function ImageBox({ node, updateAttributes, deleteNode }: NodeViewProps) {
    const t = useTranslations('blog.editor');
    const id = useId();
    const picture = useContext(Pictures).find(
        (one) => one.id === node.attrs.imageId,
    );
    return (
        <NodeViewWrapper
            as="figure"
            className="bg-muted grid gap-3 rounded-3xl p-3"
        >
            {picture && (
                // eslint-disable-next-line @next/next/no-img-element -- a signed link
                <img
                    src={picture.url}
                    width={picture.width}
                    height={picture.height}
                    alt={node.attrs.alt}
                    data-drag-handle
                    className="mx-auto h-auto max-h-96 w-auto max-w-full rounded-2xl"
                />
            )}
            <div
                contentEditable={false}
                className="grid gap-2 md:grid-cols-[1fr_1fr_auto] md:items-end"
            >
                {(['alt', 'caption'] as const).map((name) => (
                    <div key={name} className="grid gap-1">
                        <Label htmlFor={`${id}-${name}`} className="text-sm">
                            {t(name)}
                        </Label>
                        <Input
                            id={`${id}-${name}`}
                            value={node.attrs[name] ?? ''}
                            maxLength={300}
                            className="h-10"
                            onChange={({ target }) =>
                                updateAttributes({ [name]: target.value })
                            }
                        />
                    </div>
                ))}
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t('imageRemove')}
                    onClick={deleteNode}
                >
                    <Trash2 />
                </Button>
            </div>
        </NodeViewWrapper>
    );
}
