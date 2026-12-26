import { expect, it } from 'vitest';
import { clozeOf, judgeCloze } from '@/features/vocabulary/utils/cloze';
import { card } from './fixtures';

it.each([
    ['landfill', 'It ends up in landfill.', 'It ends up in ___.'],
    ['commuter', 'Commuters wait here.', '___ wait here.'],
    ['policy', 'New policies help.', 'New ___ help.'],
    ['commute', 'She commuted daily.', 'She ___ daily.'],
    ['commute', 'Commuting is tiring.', '___ is tiring.'],
    ['stop', 'It stopped raining.', 'It ___ raining.'],
    ['tie', 'He is tying it.', 'He is ___ it.'],
    ['take up', 'He took up yoga.', 'He ___ yoga.'],
    ['to take up', 'He has taken  up yoga.', 'He has ___ yoga.'],
    ['cut down on', 'We cut down on waste.', 'We ___ waste.'],
    ['put something off', 'They put off the trip.', 'They ___ the trip.'],
    ['remind sb of sth', 'It reminds of home.', 'It ___ home.'],
    ['do one’s best', 'I did my best today.', 'I ___ today.'],
    ['a piece of cake', 'It was a piece of cake.', 'It was a ___.'],
    ['government', 'The government’s plan', 'The ___’s plan'],
    ['waste', 'Waste less, wasting nothing.', '___ less, ___ nothing.'],
    ['C++', 'I write C++ daily.', 'I write ___ daily.'],
])('takes %s out of "%s"', (term, exampleEn, expected) => {
    expect(clozeOf({ term, exampleEn })?.parts.join('___')).toBe(expected);
});

it.each([
    ['commute', null],
    ['commute', 'I travel by bus.'],
    ['art', 'We start early.'],
    ['known', 'A well-known singer.'],
    ['put off', 'They put the trip off.'],
    ['something', 'I saw something.'],
    ['Watch out', 'Watch out!'],
])('does not ask %s in "%s"', (term, exampleEn) => {
    expect(clozeOf({ term, exampleEn })).toBeNull();
});

it.each([
    ['took up', 'right'],
    ['Took  up.', 'right'],
    ['take up', 'near'],
    ['to take up', 'near'],
    ['taken up', 'near'],
    ['tooks up', 'near'],
    ['taek up', 'near'],
    ['started', 'wrong'],
    ['start', 'other'],
    ['give up', 'wrong'],
])('calls "%s" %s', (typed, verdict) => {
    const asked = card('take up', 'bắt đầu', { exampleEn: 'He took up yoga.' });
    const cards = [asked, card('start', 'bắt đầu'), card('give up', 'từ bỏ')];
    expect(judgeCloze(typed, clozeOf(asked)!, asked, cards)).toBe(verdict);
});
