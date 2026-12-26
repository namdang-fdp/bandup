import { createContext, useContext } from 'react';
import {
    useFormContext,
    useWatch,
    type FieldPath,
    type FieldPathValue,
} from 'react-hook-form';
import type { TestDraft } from '../api/tests';
import type { Located } from '../utils/problems';
import type { TestForm } from '../utils/test-form';

export type Question = {
    title: string;
    text?: string;
    action?: string;
    run: () => void;
};

type Editor = {
    test: TestDraft;
    problems: Located[];
    /** Why the last save failed. */
    error: unknown;
    /** Opens the part this path is in and moves the focus there. */
    reveal: (path: string) => void;
    /** Counts the questions again, after one came, left or got more answers. */
    renumber: () => void;
    /** Asks before something with content goes. Without a text it is about deleting. */
    confirm: (question: Question) => void;
    /** Keeps this part on the page while a file is on its way. Answers how to let go. */
    hold: () => () => void;
};

export const EditorContext = createContext<Editor | null>(null);

export function useEditor() {
    const editor = useContext(EditorContext);
    if (!editor) throw new Error('useEditor needs a TestEditor above it');
    return editor;
}

/** One value of the form, for a control that is not a plain input. */
export function useValue<const Path extends FieldPath<TestForm>>(name: Path) {
    const { control, setValue } = useFormContext<TestForm>();
    const value = useWatch({ control, name });
    return [
        value,
        (next: FieldPathValue<TestForm, Path>) => setValue(name, next),
    ] as const;
}
