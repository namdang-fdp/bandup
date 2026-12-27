import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { WelcomeScreen } from '@/components/welcome-screen';
import { useMark } from '@/lib/auth/profile';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useUpdateProfile } from '../hooks/use-identity';
import { profileSchema } from '../schemas/identity';
import { toUpdate, toValues } from '../utils/profile';
import { IdentityForm } from './form-fields';
import { ExamField, LevelFields } from './goal-fields';

/** The exam, then the level: Spring takes no exam without a level, so both are saved together. */
export function WelcomeGoal({
    step,
    onStep,
    onDone,
}: {
    step: 1 | 2;
    onStep: (step: 1 | 2) => void;
    onDone: () => void;
}) {
    const t = useTranslations('welcome');
    const identity = useTranslations('identity');
    const { profile } = useAccount();
    const message = useErrorMessage();
    const mark = useMark();
    const save = useUpdateProfile();
    const form = useForm({
        resolver: zodResolver(profileSchema),
        defaultValues: toValues(profile),
    });
    const [exam, level] = useWatch({
        control: form.control,
        name: ['exam', 'level'],
    });
    const done = () => {
        mark('GOAL');
        onDone();
    };
    return (
        <WelcomeScreen
            step={step}
            line={
                step === 1
                    ? t('exam.line', { name: profile.displayName })
                    : t('level.line')
            }
            title={t(step === 1 ? 'exam.title' : 'level.title')}
            onBack={step === 2 ? () => onStep(1) : undefined}
            onSkip={save.isPending ? undefined : done}
        >
            <IdentityForm
                form={form}
                className="flex flex-1 flex-col gap-6"
                onSubmit={(values) =>
                    save.mutate(toUpdate(values), { onSuccess: done })
                }
            >
                {step === 1 ? <ExamField /> : <LevelFields />}
                <FormError>{save.error && message(save.error)}</FormError>
                {step === 1 ? (
                    <Button
                        key="next"
                        type="button"
                        size="lg"
                        className="mt-auto"
                        disabled={!exam}
                        onClick={() => onStep(2)}
                    >
                        {t('next')}
                    </Button>
                ) : (
                    <MorphButton
                        key="save"
                        type="submit"
                        size="lg"
                        className="mt-auto"
                        disabled={!level}
                        phase={save.isPending ? 'busy' : 'idle'}
                        busyLabel={identity('saving')}
                    >
                        {t('next')}
                    </MorphButton>
                )}
            </IdentityForm>
        </WelcomeScreen>
    );
}
