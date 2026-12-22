// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import AudioPlayer from './audio-player';

it('resets the clock when the section changes', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
    const container = document.createElement('div');
    const root = createRoot(container);
    const sections = ['a', 'b'].map((id) => ({
        id,
        title: id,
        audioUrl: '/a.mp3',
        duration: 90,
    }));
    const show = (currentSection: string) =>
        act(async () =>
            root.render(
                <AudioPlayer
                    sections={sections}
                    currentSection={currentSection}
                    onSectionChange={() => {}}
                    isTestStarted
                    onTestStart={() => {}}
                />,
            ),
        );

    await show('a');
    const audio = container.querySelector('audio')!;
    await act(async () => {
        audio.currentTime = 65;
        audio.dispatchEvent(new Event('timeupdate'));
    });
    expect(container.textContent).toContain('01:05');

    await show('b');
    expect(container.textContent).not.toContain('01:05');
    expect(container.querySelector('audio')!.currentTime).toBe(0);
});
