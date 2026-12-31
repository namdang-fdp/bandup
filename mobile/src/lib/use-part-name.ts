import { useTranslations } from 'use-intl';

/** "Phần 1" out of "LISTENING_PART_1", with the skill before it when asked for. */
export function usePartName() {
    const t = useTranslations('content');
    return (code: string, withSkill = false) => {
        const [, skill, kind, number] =
            code.match(/^([A-Z]+)_(PART|PASSAGE|TASK)_(\d+)$/) ?? [];
        // A test may name a part no exam has.
        if (!skill) return code;
        const name = t(`part.${kind as 'PART'}`, { number });
        return withSkill
            ? `${t(`skill.${skill as 'READING'}`)} · ${name}`
            : name;
    };
}
