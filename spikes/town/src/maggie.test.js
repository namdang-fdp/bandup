import { expect, test } from 'bun:test';
import { dayOf, hasNews, parseMemory, QUESTIONS, remember, talk } from './maggie.js';

const meet = (day) => {
  let m = parseMemory(null);
  for (const step of talk(m, day)) if (step.ask) m = remember(m, day, step, step.ask === 'name' ? ' Nam ' : 'I have an interview, hơi run');
  return m;
};

test('she asks your name once and quotes your exact words the next day', () => {
  let m = meet(100);
  expect(m.name).toBe('Nam');
  expect(hasNews(m, 100)).toBe(false);
  expect(hasNews(m, 101)).toBe(true);

  const next = talk(parseMemory(JSON.stringify(m)), 101);
  expect(next.some((s) => s.ask === 'name')).toBe(false);
  expect(next.find((s) => s.quote).quote).toBe('I have an interview, hơi run');
  expect(next.find((s) => s.quote).en).toStartWith('Yesterday');
  expect(next.find((s) => s.ask === 'after').en).toBe(QUESTIONS[0].then[0]);
  for (const step of next) if (step.ask) m = remember(m, 101, step, step.ask);
  expect(m.entries).toEqual([
    { day: 100, q: 0, answer: 'I have an interview, hơi run', after: 'after' },
    { day: 101, q: 1, answer: 'new' },
  ]);
});

test('the same day she does not ask again, and after a gap she does not say yesterday', () => {
  const m = meet(100);
  expect(talk(m, 100).some((s) => s.ask)).toBe(false);
  expect(talk(m, 104).find((s) => s.quote).en).toStartWith('Last time');
});

test('leaving halfway keeps the name', () => {
  const m = remember(parseMemory(null), 100, { ask: 'name' }, 'Nam');
  expect(talk(m, 100).filter((s) => s.ask).map((s) => s.ask)).toEqual(['new']);
});

test('broken saved data starts her fresh instead of crashing', () => {
  for (const raw of [null, '', '{', '[]', '{"entries":[{"day":1,"q":99,"answer":"x"},null]}']) expect(talk(parseMemory(raw), 5).length).toBeGreaterThan(3);
});

test('the day turns over at four in the morning', () => {
  const at = (d, h) => dayOf(new Date(2026, 11, d, h));
  expect(at(23, 1)).toBe(at(22, 20));
  expect(at(23, 5)).toBe(at(22, 20) + 1);
});
