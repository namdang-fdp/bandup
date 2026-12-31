// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { PolicyPage } from '@/features/legal/components/policy-page';
import { site } from '@/config/site';
import messages from '../../../../messages/vi.json';
import { setup, text } from '../../render';

const screen = setup();

it('draws every section and turns each {email} into a link', async () => {
    await screen.render(<PolicyPage language={null} />);

    const headings = [...document.querySelectorAll('h2')];
    expect(headings.map((h) => h.textContent)).toEqual(
        messages.privacy.sections.map((section) => section.title),
    );
    expect(document.querySelector('section#delete-data h2')).not.toBeNull();
    const marks = JSON.stringify(messages.privacy).split('{email}').length - 1;
    expect(marks).toBeGreaterThan(0);
    expect(
        document.querySelectorAll(`a[href="mailto:${site.email}"]`),
    ).toHaveLength(marks);
    expect(text()).not.toContain('{email}');
});

it('draws the purchase policy from its own texts', async () => {
    await screen.render(<PolicyPage language={null} name="purchasePolicy" />);

    expect(
        [...document.querySelectorAll('h2')].map((h) => h.textContent),
    ).toEqual(messages.purchasePolicy.sections.map((section) => section.title));
    expect(text()).toContain(site.email);
    expect(text()).not.toContain(messages.privacy.summaryLabel);
});

it('names the source and the license of word meanings with links', async () => {
    await screen.render(<PolicyPage language={null} />);

    for (const href of [
        'https://vi.wiktionary.org',
        'https://creativecommons.org/licenses/by-sa/4.0/deed.vi',
    ])
        expect(document.querySelector(`a[href="${href}"]`)?.textContent).toBe(
            href,
        );
});
