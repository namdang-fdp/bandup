import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { FormError } from '@/components/form-error';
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
import { Textarea } from '@/components/ui/textarea';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { createDeck, updateDeck, type Deck } from '../api/decks';
import { useDeckAction } from '../hooks/use-decks';
import { deckSchema, toDeck } from '../schemas/deck';
import { FieldError } from './field-error';

/** The name and description of a new deck, or of `deck`. Mounted only while it is open. */
export function DeckDialog({
    deck,
    onClose,
    onSaved,
}: {
    deck?: Pick<Deck, 'id' | 'title' | 'description'>;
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
        },
    });
    const save = useDeckAction((body: ReturnType<typeof toDeck>) =>
        deck ? updateDeck(deck.id, body) : createDeck(body),
    );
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
