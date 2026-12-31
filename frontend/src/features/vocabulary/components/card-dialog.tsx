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
import { updateCard, type VocabCard } from '../api/decks';
import { useDeckAction } from '../hooks/use-decks';
import { useToast } from '../hooks/use-toast';
import {
    cardDetails,
    cardSchema,
    isList,
    maxLength,
    toCard,
    toForm,
} from '../schemas/deck';
import { FieldError } from './field-error';
import { SpeakButton } from './speak-button';

const fields = ['term', 'meaningVi', ...cardDetails] as const;
/** Two of them share a row, and one line is enough. */
const short: string[] = ['partOfSpeech', 'ipa', 'level', 'topic'];

/** Every field of a card. Mounted only while it is open. */
export function CardDialog({
    deckId,
    card,
    onClose,
}: {
    deckId: string;
    card: VocabCard;
    onClose: () => void;
}) {
    const t = useTranslations('vocabulary');
    const content = useTranslations('content');
    const identity = useTranslations('identity');
    const message = useErrorMessage();
    const toast = useToast();
    const form = useForm({
        resolver: zodResolver(cardSchema),
        defaultValues: toForm(card),
    });
    const save = useDeckAction((body: ReturnType<typeof toCard>) =>
        updateCard(deckId, card.id, body),
    );
    const busy = save.isPending || save.isSuccess;
    return (
        <Dialog open onOpenChange={() => !busy && onClose()}>
            <DialogContent
                closeLabel={identity('close')}
                className="sm:max-w-lg"
            >
                <DialogHeader>
                    <DialogTitle>{t('card.title')}</DialogTitle>
                    <DialogDescription>{t('card.text')}</DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form
                        noValidate
                        className="grid gap-4 sm:grid-cols-2"
                        onSubmit={form.handleSubmit(
                            (values) =>
                                !busy &&
                                save.mutate(toCard(values), {
                                    onSuccess: () => {
                                        toast.success('cardSaved');
                                        onClose();
                                    },
                                }),
                        )}
                    >
                        {fields.map((name) => (
                            <FormField
                                key={name}
                                control={form.control}
                                name={name}
                                render={({ field }) => (
                                    <FormItem
                                        className={
                                            short.includes(name)
                                                ? 'content-start'
                                                : 'content-start sm:col-span-2'
                                        }
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <FormLabel>
                                                {t(`card.${name}`)}
                                            </FormLabel>
                                            {name === 'term' && (
                                                <SpeakButton
                                                    text={field.value}
                                                    // The file is of the word as saved.
                                                    sound={
                                                        field.value ===
                                                        card.term
                                                            ? card.sound
                                                            : null
                                                    }
                                                    className="-my-2"
                                                />
                                            )}
                                        </div>
                                        <FormControl>
                                            {isList(name) ? (
                                                <Textarea {...field} />
                                            ) : name === 'term' ||
                                              name === 'sourceRef' ||
                                              short.includes(name) ? (
                                                <Input
                                                    maxLength={maxLength[name]}
                                                    autoComplete="off"
                                                    {...field}
                                                />
                                            ) : (
                                                <Textarea
                                                    maxLength={maxLength[name]}
                                                    {...field}
                                                />
                                            )}
                                        </FormControl>
                                        <FieldError />
                                    </FormItem>
                                )}
                            />
                        ))}
                        <div className="grid gap-4 sm:col-span-2">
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
                                    busyLabel={t('deckForm.saving')}
                                >
                                    {t('deckForm.save')}
                                </MorphButton>
                            </DialogFooter>
                        </div>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
