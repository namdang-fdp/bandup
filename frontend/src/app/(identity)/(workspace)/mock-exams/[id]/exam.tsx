'use client';

import { MockExam } from '@/features/practice/components/mock-exam/exam';
import { MicCheck } from '@/features/speaking/components/mic-check';
import { chosenExaminer } from '@/features/speaking/components/setup/choices';
import { useExaminers } from '@/features/speaking/hooks/use-examiners';
import { usePreferences } from '@/features/speaking/utils/preferences';

/** The exam with what only the speaking room knows: the examiner and the microphone. */
export function Exam({ id, appVersion }: { id: string; appVersion: string }) {
    const { examinerId, voice } = usePreferences();
    const examiners = useExaminers();
    return (
        <MockExam
            id={id}
            appVersion={appVersion}
            speaking={{
                choices: {
                    examinerId:
                        chosenExaminer(examiners.data?.examiners, examinerId)
                            ?.id ?? null,
                    voice,
                    room: 'EXAM',
                },
                check: <MicCheck />,
            }}
        />
    );
}
