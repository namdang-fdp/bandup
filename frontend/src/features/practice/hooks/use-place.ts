import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import type { PaperSection } from '../api/attempts';
import { questionsOf } from '../utils/questions';

/** Changes the address so that a reload shows the same, without asking the server again. */
export function setAddress(name: string, value: string | null) {
    const params = new URLSearchParams(location.search);
    if (value === null) params.delete(name);
    else params.set(name, value);
    const search = params.toString();
    history.replaceState(null, '', search ? `?${search}` : location.pathname);
}

/** The part that is open and the question that is looked at. The part is in the address. */
export function usePlace(sections: PaperSection[], first = sections[0]) {
    const asked = useSearchParams().get('part');
    const has = (id: string) => (part: PaperSection) =>
        questionsOf(part).some((item) => item.id === id);
    const [start] = useState(() => {
        const id = location.hash.replace('#q-', '');
        return sections.some(has(id)) ? { id } : undefined;
    });
    const [partCode, setPartCode] = useState(asked ?? first.partCode);
    const section =
        sections.find((part) => part.partCode === partCode) ?? first;
    /** Where to go, if anywhere. A new object goes there again. */
    const [target, setTarget] = useState<{ id: string } | undefined>(start);
    const [current, setCurrent] = useState(
        start?.id ?? questionsOf(section)[0]?.id,
    );

    function openPart(code: string, question?: string) {
        const part = sections.find((other) => other.partCode === code)!;
        setPartCode(code);
        setTarget(question ? { id: question } : undefined);
        setCurrent(question ?? questionsOf(part)[0]?.id);
        setAddress('part', code);
    }
    function openQuestion(id: string) {
        openPart(sections.find(has(id))!.partCode, id);
    }
    return { section, target, current, setCurrent, openPart, openQuestion };
}
