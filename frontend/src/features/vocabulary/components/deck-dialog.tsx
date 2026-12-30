import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { known } from '@/components/list-filters';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { MorphButton } from '@/components/ui/morph-button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { topics } from '@/lib/exam/exam-structure';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import {
    createDeck,
    deleteDeckPicture,
    saveDeckPicture,
    updateDeck,
    type Deck,
} from '../api/decks';
import { useDeckAction, useMay } from '../hooks/use-decks';
import { deckSchema, toDeck } from '../schemas/deck';
import { DeckPicture } from './deck-picture';
import { FieldError } from './field-error';

/** The name, description and topic of a new deck, or of `deck`. Mounted only while it is open. */
export function DeckDialog({
    deck,
    onClose,
    onSaved,
}: {
    deck?: Pick<Deck, 'id' | 'title' | 'description' | 'topic' | 'coverUrl'>;
    onClose: () => void;
    onSaved: (deck: Deck) => void;
}) {
    const t = useTranslations('vocabulary.deckForm');
    const content = useTranslations('content');
    const identity = useTranslations('identity');
    const message = useErrorMessage();
    const form = useForm({
        resolver: zodResolver(deckSchema),
        defaultValues: {
            title: deck?.title ?? '',
            description: deck?.description ?? '',
            topic: deck?.topic ?? null,
        },
    });
    const mayPublish = useMay('content:publish');
    /** Not touched, taken away, or a new one. */
    const [picture, setPicture] = useState<File | null>();
    const save = useDeckAction(async (body: ReturnType<typeof toDeck>) => {
        if (!deck) return createDeck(body);
        if (picture) await saveDeckPicture(deck.id, picture);
        else if (picture === null) await deleteDeckPicture(deck.id);
        return updateDeck(deck.id, body);
    });
    const busy = save.isPending || save.isSuccess;
    return (
        <Dialog open onOpenChange={() => !busy && onClose()}>
            <DialogContent closeLabel={identity('close')}>
                <DialogHeader>
                    <DialogTitle>
                        {t(deck ? 'editTitle' : 'newTitle')}
                    </DialogTitle>
                    <DialogDescription>
                        {t(deck ? 'editText' : 'newText')}
                    </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form
                        noValidate
                        className="grid gap-4"
                        onSubmit={form.handleSubmit(
                            (values) =>
                                !busy &&
                                save.mutate(toDeck(values), {
                                    onSuccess: onSaved,
                                }),
                        )}
                    >
                        <FormField
                            control={form.control}
                            name="title"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('title')}</FormLabel>
                                    <FormControl>
                                        <Input
                                            maxLength={200}
                                            autoComplete="off"
                                            placeholder={t('titleExample')}
                                            {...field}
                                        />
                                    </FormControl>
                                    <FieldError />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="description"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('description')}</FormLabel>
                                    <FormControl>
                                        <Textarea maxLength={1000} {...field} />
                                    </FormControl>
                                    <FieldError />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="topic"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('topic')}</FormLabel>
                                    <Select
                                        value={field.value ?? 'NONE'}
                                        onValueChange={(next) =>
                                            field.onChange(
                                                known(next, topics) ?? null,
                                            )
                                        }
                                    >
                                        <FormControl>
                                            <SelectTrigger className="w-full">
                                                <SelectValue />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="NONE">
                                                {t('noTopic')}
                                            </SelectItem>
                                            {topics.map((code) => (
                                                <SelectItem
                                                    key={code}
                                                    value={code}
                                                >
                                                    {content(`topic.${code}`)}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </FormItem>
                            )}
                        />
                        {deck && mayPublish && (
                            <DeckPicture
                                saved={deck.coverUrl}
                                picture={picture}
                                onChange={setPicture}
                            />
                        )}
                        <FormError>
                            {save.error && message(save.error)}
                        </FormError>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button variant="ghost" disabled={busy}>
                                    {content('cancel')}
                                </Button>
                            </DialogClose>
                            <MorphButton
                                type="submit"
                                phase={busy ? 'busy' : 'idle'}
                                busyLabel={t(deck ? 'saving' : 'creating')}
                            >
                                {t(deck ? 'save' : 'create')}
                            </MorphButton>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
