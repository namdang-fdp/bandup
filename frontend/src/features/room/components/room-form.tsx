import { zodResolver } from '@hookform/resolvers/zod';
import { Globe, Lock, UsersRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Form, FormField, FormItem, FormLabel } from '@/components/ui/form';
import { MorphButton } from '@/components/ui/morph-button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Room } from '../api/rooms';
import { useSaveRoom } from '../hooks/use-rooms';
import { roomSchema } from '../schemas/room';
import { Field } from './fields';

export const privacyIcons = {
    PUBLIC: Globe,
    FRIENDS: UsersRound,
    PRIVATE: Lock,
} as const;

/** Lives inside an open dialog only, so it always starts from the saved room. */
export function RoomForm({
    room,
    onDone,
}: {
    /** The one to change; left out, a new one. */
    room?: Room;
    onDone: (room: Room) => void;
}) {
    const t = useTranslations('room.form');
    const message = useErrorMessage();
    const save = useSaveRoom(room?.id);
    const form = useForm({
        resolver: zodResolver(roomSchema),
        defaultValues: {
            name: room?.name ?? '',
            description: room?.description ?? '',
            privacy: room?.privacy ?? 'PRIVATE',
            maxMembers: room?.maxMembers ?? 8,
        },
    });
    return (
        <>
            <DialogHeader>
                <DialogTitle>{t(room ? 'editTitle' : 'newTitle')}</DialogTitle>
                <DialogDescription>{t('text')}</DialogDescription>
            </DialogHeader>
            <Form {...form}>
                <form
                    noValidate
                    className="grid gap-5"
                    onSubmit={form.handleSubmit((values) =>
                        save.mutate(
                            {
                                ...values,
                                description: values.description || undefined,
                            },
                            { onSuccess: onDone },
                        ),
                    )}
                >
                    <Field
                        name="name"
                        label={t('name')}
                        placeholder={t('nameExample')}
                        maxLength={60}
                        autoComplete="off"
                    />
                    <Field
                        name="description"
                        label={t('description')}
                        placeholder={t('descriptionExample')}
                        maxLength={300}
                        as={Textarea}
                    />
                    <FormField
                        name="privacy"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel id="room-privacy">
                                    {t('privacy')}
                                </FormLabel>
                                <RadioGroup
                                    aria-labelledby="room-privacy"
                                    value={field.value}
                                    onValueChange={field.onChange}
                                    className="gap-2"
                                >
                                    {(
                                        [
                                            'PRIVATE',
                                            'FRIENDS',
                                            'PUBLIC',
                                        ] as const
                                    ).map((privacy) => {
                                        const Icon = privacyIcons[privacy];
                                        return (
                                            <label
                                                key={privacy}
                                                className="border-input has-data-[state=checked]:border-primary has-data-[state=checked]:bg-accent flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-3"
                                            >
                                                <RadioGroupItem
                                                    value={privacy}
                                                    className="mt-0.5"
                                                />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block font-bold">
                                                        {t(
                                                            `privacies.${privacy}.name`,
                                                        )}
                                                    </span>
                                                    <span className="text-muted-foreground block text-sm">
                                                        {t(
                                                            `privacies.${privacy}.text`,
                                                        )}
                                                    </span>
                                                </span>
                                                <Icon
                                                    aria-hidden
                                                    className="text-muted-foreground size-5 shrink-0"
                                                />
                                            </label>
                                        );
                                    })}
                                </RadioGroup>
                            </FormItem>
                        )}
                    />
                    <Field
                        name="maxMembers"
                        label={t('seats')}
                        hint={t('seatsHint')}
                        type="number"
                        inputMode="numeric"
                        min={2}
                        max={50}
                    />
                    <FormError>{save.error && message(save.error)}</FormError>
                    <MorphButton
                        type="submit"
                        className="justify-self-end"
                        phase={save.isPending ? 'busy' : 'idle'}
                        busyLabel={t('saving')}
                    >
                        {t(room ? 'save' : 'open')}
                    </MorphButton>
                </form>
            </Form>
        </>
    );
}
