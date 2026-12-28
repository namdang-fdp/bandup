import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Profile = components['schemas']['ProfileResponse'];
export type OnboardingMark = Profile['onboarding'][number];

export const profileKey = ['profile'];

export function useProfileMutation<T>(
    mutationFn: (value: T) => Promise<Profile>,
) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn,
        // One write at a time, so the last choice wins.
        scope: { id: 'profile' },
        onSuccess: async (profile) => {
            // A read that started before this write would bring the old values back.
            await queries.cancelQueries({ queryKey: profileKey });
            queries.setQueryData(profileKey, profile);
        },
    });
}

/** Notes a step of the first visit or an introduction. Counts at once, also when saving it fails. */
export function useMark() {
    const queries = useQueryClient();
    const { mutate } = useProfileMutation((mark: OnboardingMark) =>
        apiClient
            .put<{ data: Profile }>(`/profile/onboarding/${mark}`)
            .then(({ data }) => data.data),
    );
    return (mark: OnboardingMark) => {
        queries.setQueryData<Profile>(
            profileKey,
            (profile) =>
                profile && {
                    ...profile,
                    onboarding: [...(profile.onboarding ?? []), mark],
                },
        );
        mutate(mark);
    };
}

const steps = ['GOAL', 'HABIT', 'START'] as const;

/** The first question that was neither answered nor skipped. */
export const nextWelcome = ({ onboarding }: Profile) =>
    // An older backend does not say, and then nobody is asked.
    onboarding && steps.find((step) => !onboarding.includes(step));
