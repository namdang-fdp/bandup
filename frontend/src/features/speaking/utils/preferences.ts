import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** The last choices, on this computer. */
export const usePreferences = create<{
    captions: boolean;
    examinerId: string | null;
    setCaptions: (captions: boolean) => void;
    setExaminer: (examinerId: string | null) => void;
}>()(
    persist(
        (set) => ({
            captions: true,
            examinerId: null,
            setCaptions: (captions) => set({ captions }),
            setExaminer: (examinerId) => set({ examinerId }),
        }),
        { name: 'bandup.speaking' },
    ),
);
