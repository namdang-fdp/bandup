// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as reviews from '@/features/vocabulary/api/deck-reviews';
import * as api from '@/features/vocabulary/api/decks';
import { AddCards } from '@/features/vocabulary/components/add-cards';
import { DeckPage } from '@/features/vocabulary/components/deck-page';
import { Decks } from '@/features/vocabulary/components/decks';
import { SharedDeck } from '@/features/vocabulary/components/shared-deck';
import { SharedDecks } from '@/features/vocabulary/components/shared-decks';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import {
    attach,
    button,
    click,
    settle,
    setup,
    text,
    write,
} from '../../render';
import { card, deck, words } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/vocabulary/api/decks');
vi.mock('@/features/vocabulary/api/deck-reviews');
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const t = messages.vocabulary;
const screen = setup();
const summary = (changes: Partial<api.DeckSummary> = {}): api.DeckSummary => ({
    id: 'd-1',
    title: 'Môi trường',
    description: 'Tuần 1',
    visibility: 'PRIVATE',
    inReview: false,
    createdAt: '2026-12-24T01:00:00Z',
    itemCount: 42,
    knownCount: 18,
    coverTerm: 'commute',
    coverUrl: null,
    ...changes,
});
const lists = (...decks: api.DeckSummary[]) =>
    vi
        .mocked(api.listDecks)
        .mockResolvedValue({ data: decks, meta: { total: decks.length } });
const field = (name: string) =>
    document.querySelector<HTMLInputElement>(
        `[name="${name}"], [aria-label="${name}"]`,
    )!;
const offline = new ApiError(null, 'NETWORK_ERROR');

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(reviews.listSteps).mockResolvedValue([]);
    router.push.mockImplementation((href: string) =>
        history.replaceState(null, '', href),
    );
    router.replace.mockImplementation((href: string) =>
        history.replaceState(null, '', href),
    );
    localStorage.clear();
    lists(summary());
    vi.mocked(api.getDeck).mockResolvedValue(deck());
});

it('lists decks with their first word and progress', async () => {
    await screen.render(<Decks />);
    expect(text()).toContain('42 thẻ · đã thuộc 18');
    expect(text()).toContain('commute');
    expect(button('Môi trường')!.getAttribute('href')).toBe('/decks/d-1');
});

it('tells no decks at all from no match', async () => {
    lists();
    history.replaceState(null, '', '/decks?title=zzz');
    await screen.render(<Decks />);
    expect(api.listDecks).toHaveBeenCalledWith({
        query: 'zzz',
        page: 0,
        size: 20,
    });
    expect(text()).toContain(t.list.noMatch);
    history.replaceState(null, '', '/decks');
    await screen.render(<Decks key="again" />);
    expect(text()).toContain(t.list.emptyTitle);
});

it('makes a deck and goes on to adding cards', async () => {
    vi.mocked(api.createDeck)
        .mockRejectedValueOnce(new ApiError(409, 'TOO_MANY_DECKS'))
        .mockResolvedValue(deck([]));
    await screen.render(<Decks />);
    await click(t.list.create);
    await click(t.deckForm.create);
    expect(text()).toContain(t.errors.required);
    expect(api.createDeck).not.toHaveBeenCalled();
    await write(field('title'), ' Từ mới ');
    await click(t.deckForm.create);
    expect(text()).toContain(messages.errors.TOO_MANY_DECKS);
    expect(field('title').value).toBe(' Từ mới ');
    await click(t.deckForm.create);
    expect(api.createDeck).toHaveBeenLastCalledWith({
        title: 'Từ mới',
        description: '',
    });
    expect(router.push).toHaveBeenCalledWith('/decks/d-1/add');
});

it('renames a deck without erasing its description', async () => {
    vi.mocked(api.updateDeck).mockResolvedValue(deck());
    await screen.render(<Decks />);
    await click('Thao tác với bộ Môi trường');
    await click(t.list.edit);
    await write(field('title'), 'Tên khác');
    await click(t.deckForm.save);
    expect(api.updateDeck).toHaveBeenCalledWith('d-1', {
        title: 'Tên khác',
        description: 'Tuần 1',
    });
});

it('asks before it deletes a deck, and says how much goes with it', async () => {
    vi.mocked(api.deleteDeck).mockRejectedValueOnce(offline);
    await screen.render(<DeckPage id="d-1" />);
    await click('Thao tác với bộ Môi trường');
    await click(t.list.delete);
    expect(text()).toContain('có 4 thẻ');
    expect(api.deleteDeck).not.toHaveBeenCalled();
    await click(t.delete.confirm);
    expect(text()).toContain(messages.errors.NETWORK_ERROR);
    vi.mocked(api.getDeck).mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await click(t.delete.confirm);
    expect(router.replace).toHaveBeenCalledWith('/decks');
    expect(toast.error).not.toHaveBeenCalled();
});

it('shows every card with its progress in words', async () => {
    vi.mocked(api.getDeck).mockResolvedValue(
        deck([
            card('a', 'một', {}, ['REVIEW', 'LEARNING']),
            card('b', 'hai', {}, ['REVIEW', 'NEW']),
            ...words(),
        ]),
    );
    await screen.render(<DeckPage id="d-1" />);
    expect(text()).toContain('6 thẻ · đã thuộc 1');
    const rows = [...document.querySelectorAll('ul.divide-y > li')].map(
        (row) => row.textContent,
    );
    expect(rows[0]).toMatch(/Anh → Việt:Nhớ.*Việt → Anh:Quên/);
    expect(rows[1]).toMatch(/Anh → Việt:Nhớ.*Việt → Anh:Chưa ôn/);
});

it('links to the ways to study in the chosen direction', async () => {
    history.replaceState(null, '', '/decks/d-1?direction=vi-en');
    await screen.render(<DeckPage id="d-1" />);
    const links = [...document.querySelectorAll('a')].map((a) =>
        a.getAttribute('href'),
    );
    expect(links).toContain('/decks/d-1/flip?direction=vi-en');
    expect(links).toContain('/decks/d-1/type');
    await click(t.direction.EN_VI);
    expect(router.replace).toHaveBeenCalledWith('/decks/d-1', {
        scroll: false,
    });
});

it('closes the choices of a small deck and says why', async () => {
    vi.mocked(api.getDeck).mockResolvedValue(deck(words().slice(0, 3)));
    await screen.render(<DeckPage id="d-1" />);
    expect(text()).toContain(t.modes.locked.options);
    const links = [...document.querySelectorAll('a')].map((a) =>
        a.getAttribute('href'),
    );
    expect(links).toContain('/decks/d-1/flip');
    expect(links).not.toContain('/decks/d-1/choice');
    expect(links).not.toContain('/decks/d-1/test');
});

it('offers only adding cards in an empty deck', async () => {
    vi.mocked(api.getDeck).mockResolvedValue(deck([]));
    await screen.render(<DeckPage id="d-1" />);
    expect(text()).toContain(t.deck.emptyTitle);
    expect(text()).not.toContain(t.modes.flip.name);
});

it('hides whether a deck of someone else exists', async () => {
    vi.mocked(api.getDeck).mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await screen.render(<DeckPage id="d-1" />);
    expect(text()).toContain(messages.status.notFoundTitle);
});

it('sends every field of a card it edits', async () => {
    vi.mocked(api.getDeck).mockResolvedValue(
        deck([
            card('cut down on', 'cắt giảm', {
                partOfSpeech: 'cụm động từ',
                ipa: '/kʌt/',
                exampleEn: 'I cut down on plastic.',
                exampleVi: 'Em hạn chế đồ nhựa.',
                collocations: ['waste', 'sugar'],
                wordFamily: ['cutback'],
                synonyms: ['reduce', 'lessen'],
                antonyms: ['increase'],
                level: 'B2',
                topic: 'Environment',
                sourceSentence: 'Cities must cut down on waste.',
                sourceRef: 'Book X',
            }),
        ]),
    );
    await screen.render(<DeckPage id="d-1" />);
    await click('Thao tác với thẻ cut down on');
    await click(t.deck.edit);
    await write(field('meaningVi'), 'giảm bớt');
    await write(field('level'), 'D9');
    await click(t.deckForm.save);
    expect(text()).toContain(t.errors.level);
    expect(api.updateCard).not.toHaveBeenCalled();
    await write(field('level'), ' c1 ');
    await click(t.deckForm.save);
    expect(api.updateCard).toHaveBeenCalledWith('d-1', 'c-cut-down-on', {
        term: 'cut down on',
        meaningVi: 'giảm bớt',
        partOfSpeech: 'cụm động từ',
        ipa: '/kʌt/',
        exampleEn: 'I cut down on plastic.',
        exampleVi: 'Em hạn chế đồ nhựa.',
        collocations: ['waste', 'sugar'],
        wordFamily: ['cutback'],
        synonyms: ['reduce', 'lessen'],
        antonyms: ['increase'],
        level: 'C1',
        topic: 'Environment',
        sourceSentence: 'Cities must cut down on waste.',
        sourceRef: 'Book X',
    });
});

it('shows HTML in a card as text', async () => {
    const evil = '<img src=x onerror=alert(1)><script>alert(2)</script>';
    vi.mocked(api.getDeck).mockResolvedValue(
        deck([card(evil, evil, { exampleEn: evil, collocations: [evil] })], {
            title: evil,
            description: evil,
        }),
    );
    await screen.render(<DeckPage id="d-1" />);
    expect(document.querySelector('img[src=x], script')).toBeNull();
    expect(text()).toContain(evil);
});

const row = (n: number) => ({
    term: field(`rows.${n - 1}.term`),
    meaning: field(`rows.${n - 1}.meaningVi`),
});
const paste = (input: HTMLInputElement, text: string) =>
    act(async () => {
        const event = new Event('paste', { bubbles: true, cancelable: true });
        Object.assign(event, { clipboardData: { getData: () => text } });
        input.dispatchEvent(event);
    });
const type = async (n: number, term: string, meaning: string) => {
    await write(row(n).term, term);
    await write(row(n).meaning, meaning);
};
const save = (count: number) => click(`Lưu ${count} thẻ`);

it('adds the rows that are filled and points at the half-filled one', async () => {
    vi.mocked(api.addCards).mockResolvedValue([]);
    await screen.render(<AddCards id="d-1" />);
    await type(1, ' take up ', 'bắt đầu');
    await write(row(3).term, 'deadline');
    await save(2);
    expect(api.addCards).not.toHaveBeenCalled();
    expect(row(3).meaning.getAttribute('aria-invalid')).toBe('true');
    expect(text()).toContain(t.errors.required);
    await write(row(3).meaning, 'hạn chót');
    await save(2);
    expect(
        vi
            .mocked(api.addCards)
            .mock.calls[0][1].map(({ term, meaningVi }) => [term, meaningVi]),
    ).toEqual([
        ['take up', 'bắt đầu'],
        ['deadline', 'hạn chót'],
    ]);
    expect(router.push).toHaveBeenCalledWith('/decks/d-1');
});

it('goes to the next row with Enter and makes one after the last', async () => {
    await screen.render(<AddCards id="d-1" />);
    const enter = async (input: HTMLInputElement) => {
        await act(async () =>
            input.dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'Enter',
                    bubbles: true,
                    cancelable: true,
                }),
            ),
        );
        await settle();
    };
    await enter(row(1).term);
    expect(document.activeElement).toBe(row(1).meaning);
    await enter(row(1).meaning);
    expect(document.activeElement).toBe(row(2).term);
    expect(row(6).term).toBeNull();
    await enter(row(5).meaning);
    expect(document.activeElement).toBe(row(6).term);
});

it('fills rows from a pasted table', async () => {
    await screen.render(<AddCards id="d-1" />);
    await type(1, 'first', 'một');
    await paste(
        row(4).term,
        'a\tnghĩa a\nb\tnghĩa b\nc\tnghĩa c\nd\tnghĩa d\n',
    );
    expect(row(1).term.value).toBe('first');
    expect(row(4).term.value).toBe('a');
    expect(row(7).term.value).toBe('d');
    expect(row(7).meaning.value).toBe('nghĩa d');
    expect(row(8).term).toBeNull();
    await write(row(1).term, '');
    await write(row(1).meaning, '');
    await paste(row(1).term, 'one word');
    expect(row(1).term.value).toBe('');
});

it('says how many cards are too many instead of dropping them', async () => {
    vi.mocked(api.getDeck).mockResolvedValue(
        deck(Array.from({ length: 498 }, (_, i) => card(`w${i}`, `n${i}`))),
    );
    await screen.render(<AddCards id="d-1" />);
    await paste(row(1).term, 'a\t1\nb\t2\nc\t3\nd\t4\ne\t5');
    expect(text()).toContain('Thừa 3 thẻ');
    expect(button('Lưu 5 thẻ')!.hasAttribute('disabled')).toBe(true);
    await paste(row(1).term, 'x\ty\n'.repeat(501));
    expect(text()).toContain('501 dòng');
});

/** What the server keeps of text whose accents are apart from their letters. */
const apart = 'mo\u0302i tru\u031Bo\u031B\u0300ng';

it('does not add twice when the reply is lost', async () => {
    let now = deck();
    vi.mocked(api.getDeck).mockImplementation(async () => now);
    vi.mocked(api.addCards).mockImplementationOnce(async () => {
        now = deck([...words(), card('environment', 'môi trường')]);
        throw offline;
    });
    await screen.render(<AddCards id="d-1" />);
    await type(1, 'environment', apart);
    await save(1);
    expect(api.addCards).toHaveBeenCalledOnce();
    expect(router.push).toHaveBeenCalledWith('/decks/d-1');
});

it('looks again before the next try when it could not find out', async () => {
    let now = deck();
    vi.mocked(api.getDeck).mockImplementation(async () => now);
    vi.mocked(api.addCards)
        .mockImplementationOnce(async () => {
            now = deck([...words(), card('environment', 'môi trường')]);
            vi.mocked(api.getDeck).mockRejectedValueOnce(offline);
            throw offline;
        })
        .mockResolvedValue([]);
    await screen.render(<AddCards id="d-1" />);
    await type(1, 'environment', apart);
    await save(1);
    expect(text()).toContain(messages.errors.NETWORK_ERROR);
    expect(row(1).term.value).toBe('environment');
    // One more row since then: only that one is still missing.
    await type(2, 'waste', 'rác thải');
    await save(2);
    expect(
        vi.mocked(api.addCards).mock.calls[1][1].map(({ term }) => term),
    ).toEqual(['waste']);
    expect(router.push).toHaveBeenCalledWith('/decks/d-1');
});

it('asks before unsaved cards are left behind', async () => {
    await screen.render(<AddCards id="d-1" />);
    const cancel = () => click(t.add.cancel);
    await type(1, 'a', 'b');
    await cancel();
    expect(text()).toContain(t.add.leaveTitle);
    expect(router.push).not.toHaveBeenCalled();
    await click(t.add.stay);
    expect(row(1).term.value).toBe('a');
    await cancel();
    await click(t.add.leave);
    expect(router.push).toHaveBeenCalledWith('/decks/d-1');
});

it('fills the table with what an AI answered, below what is typed', async () => {
    vi.mocked(api.addCards).mockResolvedValue([]);
    await screen.render(<AddCards id="d-1" />);
    await type(1, 'take up', 'bắt đầu');
    await click(t.add.ai.open);
    const items = [
        {
            term: 'commute',
            meaningVi: 'đi lại',
            ipa: '/kəˈmjuːt/',
            collocations: ['daily commute', 'commute by bus'],
            synonyms: ['travel'],
            level: 'B1',
        },
        { term: 'landfill', meaningVi: '', ipa: null },
    ];
    await write(
        document.querySelector<HTMLTextAreaElement>('[role=dialog] textarea')!,
        `Here you are:\n\`\`\`json\n${JSON.stringify({ items })}\n\`\`\``,
    );
    await click(t.add.ai.use);
    expect(document.querySelector('[role=dialog]')).toBeNull();
    // What is missing is for the learner to fill in, not a reason to refuse the rest.
    await save(3);
    expect(api.addCards).not.toHaveBeenCalled();
    await write(row(3).meaning, 'bãi chôn rác');
    await save(3);
    const sent = vi.mocked(api.addCards).mock.calls[0][1];
    expect(sent.map(({ term }) => term)).toEqual([
        'take up',
        'commute',
        'landfill',
    ]);
    expect(sent[1]).toMatchObject({
        ipa: '/kəˈmjuːt/',
        collocations: ['daily commute', 'commute by bus'],
        synonyms: ['travel'],
        level: 'B1',
    });
});

it('asks a reviewer before a deck is shared', async () => {
    vi.mocked(reviews.submitDeck).mockRejectedValueOnce(offline);
    await screen.render(<DeckPage id="d-1" />);
    await click('Thao tác với bộ Môi trường');
    expect(button(t.share.stop)).toBeUndefined();
    await click(t.share.start);
    expect(text()).toContain(t.share.startText);
    expect(reviews.submitDeck).not.toHaveBeenCalled();
    await click(t.share.start);
    expect(text()).toContain(messages.errors.NETWORK_ERROR);
    await click(t.share.start);
    expect(reviews.submitDeck).toHaveBeenLastCalledWith('d-1');
    expect(toast.success).toHaveBeenCalled();
});

it('withdraws a new version while the old one stays shared', async () => {
    vi.mocked(api.getDeck).mockResolvedValue(
        deck(words(), { visibility: 'PUBLIC', inReview: true }),
    );
    await screen.render(<DeckPage id="d-1" />);
    expect(text()).toContain(`${t.share.on} · ${t.share.waits}`);
    await click('Thao tác với bộ Môi trường');
    expect(button(t.share.again)).toBeUndefined();
    expect(button(t.share.stop)).toBeDefined();
    await click(t.share.withdraw);
    await click(t.share.withdraw);
    expect(reviews.withdrawDeck).toHaveBeenCalledWith('d-1');
    expect(api.unshareDeck).not.toHaveBeenCalled();
});

it('shows why a deck came back until it is sent again', async () => {
    const step = (
        id: string,
        action: reviews.DeckStep['action'],
        note: string | null = null,
    ) => ({
        id,
        action,
        note,
        actorName: null,
        createdAt: '2026-12-26T03:00:00Z',
    });
    vi.mocked(reviews.listSteps).mockResolvedValue([
        step('1', 'SUBMIT'),
        step('2', 'REQUEST_CHANGES', 'Thẻ 3 sai nghĩa'),
    ]);
    await screen.render(<DeckPage id="d-1" />);
    expect(text()).toContain('Thẻ 3 sai nghĩa');
    vi.mocked(reviews.listSteps).mockResolvedValue([
        step('2', 'REQUEST_CHANGES', 'Thẻ 3 sai nghĩa'),
        step('3', 'SUBMIT'),
    ]);
    await screen.render(<DeckPage key="again" id="d-1" />);
    expect(text()).not.toContain('Thẻ 3 sai nghĩa');
});

it('lets only staff change the picture of a deck, when they save', async () => {
    URL.createObjectURL = () => 'blob:new';
    URL.revokeObjectURL = () => {};
    const edit = async (key: string, permissions: string[]) => {
        await screen.render(<DeckPage key={key} id="d-1" />, { permissions });
        await click('Thao tác với bộ Môi trường');
        await click(t.list.edit);
    };
    const input = () =>
        document.querySelector<HTMLInputElement>('input[type=file]')!;
    await edit('learner', []);
    expect(input()).toBeNull();

    vi.mocked(api.updateDeck).mockResolvedValue(deck());
    vi.mocked(api.getDeck).mockResolvedValue(
        deck(words(), { coverUrl: 'https://files.test/old' }),
    );
    await edit('staff', ['content:publish']);
    await attach(input(), new File(['x'], 'a.svg', { type: 'image/svg+xml' }));
    expect(text()).toContain(messages.content.media.IMAGE.type);
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    await attach(input(), file);
    expect(text()).not.toContain(messages.content.media.IMAGE.type);
    expect(document.querySelector('img[src="blob:new"]')).not.toBeNull();
    expect(api.saveDeckPicture).not.toHaveBeenCalled();
    await click(t.deckForm.save);
    expect(api.saveDeckPicture).toHaveBeenCalledWith('d-1', file);

    await edit('again', ['content:publish']);
    await click(messages.content.media.IMAGE.remove);
    await click(t.deckForm.save);
    expect(api.deleteDeckPicture).toHaveBeenCalledWith('d-1');
    expect(api.saveDeckPicture).toHaveBeenCalledOnce();
});

it('shows the library and saves a deck from it', async () => {
    const { itemCount, coverTerm, coverUrl, id, title, description } =
        summary();
    vi.mocked(api.listSharedDecks).mockResolvedValue({
        data: [{ id, title, description, itemCount, coverTerm, coverUrl }],
        meta: { total: 1 },
    });
    await screen.render(<SharedDecks />);
    expect(button('Môi trường')!.getAttribute('href')).toBe(
        '/decks/shared/d-1',
    );

    const evil = '<img src=x onerror=alert(1)>';
    vi.mocked(api.getSharedDeck).mockResolvedValue({
        id,
        title,
        description: evil,
        coverUrl,
        items: [card('commute', evil, { exampleEn: evil })],
    });
    vi.mocked(api.copySharedDeck)
        .mockRejectedValueOnce(new ApiError(409, 'TOO_MANY_DECKS'))
        .mockResolvedValue(deck(undefined, { id: 'd-mine' }));
    await screen.render(<SharedDeck id="d-1" />);
    expect(document.querySelector('img[src=x]')).toBeNull();
    expect(text()).toContain(evil);
    expect(button(t.share.stop)).toBeUndefined();
    await click(t.shared.copy);
    expect(text()).toContain(messages.errors.TOO_MANY_DECKS);
    await click(t.shared.copy);
    expect(router.push).toHaveBeenCalledWith('/decks/d-mine');
});
