import type { Profile, ProfileUpdate } from '../api/identity';
import type { ProfileValues } from '../schemas/identity';

export const toValues = (profile: Profile): ProfileValues => ({
    name: profile.displayName,
    exam: profile.targetExam ?? '',
    level: profile.targetLevel ?? '',
    date: profile.examDate ?? '',
    zone: profile.timezone,
    explanation: profile.explanationLocale,
});

/** PUT replaces the whole profile, so every field goes along. */
export const toUpdate = (values: ProfileValues): ProfileUpdate => ({
    displayName: values.name,
    targetExam: values.exam || null,
    targetLevel: values.level || null,
    examDate: values.date || null,
    timezone: values.zone,
    explanationLocale: values.explanation,
});
