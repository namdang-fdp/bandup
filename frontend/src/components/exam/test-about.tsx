import { useTranslations } from 'next-intl';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { difficulties, topics } from '@/lib/exam/exam-structure';

type About = {
    topic: (typeof topics)[number];
    difficulty: (typeof difficulties)[number];
};
const choices: { [Name in keyof About]: readonly About[Name][] } = {
    topic: topics,
    difficulty: difficulties,
};

/** Picks the topic or the difficulty of a test, or neither. */
export function AboutSelect<Name extends keyof About>({
    name,
    value,
    none,
    onChange,
    ...trigger
}: {
    name: Name;
    value: About[Name] | null | undefined;
    /** The words for no choice. */
    none: string;
    onChange: (value: About[Name] | undefined) => void;
    id?: string;
    className?: string;
    'aria-label'?: string;
}) {
    const t = useTranslations('content');
    const codes: readonly About[Name][] = choices[name];
    return (
        <Select
            value={value ?? 'NONE'}
            onValueChange={(next) =>
                onChange(codes.find((code) => code === next))
            }
        >
            <SelectTrigger {...trigger}>
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="NONE">{none}</SelectItem>
                {codes.map((code) => (
                    <SelectItem key={code} value={code}>
                        {t(`${name}.${code}` as 'topic.EDUCATION')}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
