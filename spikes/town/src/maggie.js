// What Maggie says, decided by what she remembers. There is no AI here: she keeps your words and
// quotes them back, and every reply has to make sense whatever you typed.

const KEY = 'town.memory';
const fresh = () => ({ name: '', firstDay: null, entries: [] });

// The alley's day turns over at 4 in the morning, so a late night still counts as today.
export const dayOf = (date) => Math.floor((date.getTime() - date.getTimezoneOffset() * 60000 - 4 * 3600000) / 86400000);

export function parseMemory(raw) {
  try {
    const m = JSON.parse(raw);
    if (!m || !Array.isArray(m.entries)) return fresh();
    return {
      name: typeof m.name === 'string' ? m.name : '',
      firstDay: Number.isInteger(m.firstDay) ? m.firstDay : null,
      entries: m.entries.filter((e) => e && Number.isInteger(e.day) && QUESTIONS[e.q] && typeof e.answer === 'string'),
    };
  } catch {
    return fresh();
  }
}
export const loadMemory = () => { try { return parseMemory(localStorage.getItem(KEY)); } catch { return fresh(); } };
export const saveMemory = (m) => { try { localStorage.setItem(KEY, JSON.stringify(m)); return true; } catch { return false; } };

// Each question comes with the thing she will ask next time.
export const QUESTIONS = [
  { en: 'So, what are you up to tomorrow?', vi: 'Thế mai bạn định làm gì?', then: ['So, how did it go?', 'Rồi sao, mọi chuyện thế nào?'] },
  { en: 'What are you having for dinner tonight?', vi: 'Tối nay bạn ăn gì?', then: ['Well? Was it any good?', 'Sao? Có ngon không?'] },
  { en: "Is there something you've been putting off?", vi: 'Có việc gì bạn cứ lần lữa mãi không?', then: ['Did you get round to it?', 'Bạn đã làm được chưa?'] },
  { en: 'What are you looking forward to?', vi: 'Bạn đang mong chờ điều gì?', then: ['Are you still looking forward to it?', 'Bạn vẫn còn mong chứ?'] },
  { en: 'If you had a free afternoon, where would you go?', vi: 'Nếu rảnh một buổi chiều, bạn sẽ đi đâu?', then: ['Do you still want to go there?', 'Bạn vẫn muốn đến đó chứ?'] },
  { en: 'What made you smile today?', vi: 'Hôm nay điều gì làm bạn cười?', then: ['Has anything made you smile since?', 'Từ hôm đó còn gì làm bạn cười nữa không?'] },
  { en: 'Is anything on your mind at the moment?', vi: 'Dạo này bạn có đang nghĩ ngợi gì không?', then: ['How do you feel about it now?', 'Giờ bạn thấy sao về chuyện đó?'] },
];

export const hasNews = (memory, today) => !memory.entries.length || memory.entries.at(-1).day < today;

// Steps: { en, vi, quote?, ask? }. `ask` is where the answer is kept: name, after (last time's question) or new.
export function talk(memory, today) {
  const last = memory.entries.at(-1);
  const q = memory.entries.length % QUESTIONS.length;
  const question = { ...QUESTIONS[q], ask: 'new', q };

  if (!last) return [
    { en: "Oh, hello! I don't think we've met.", vi: 'Ồ, xin chào! Hình như mình chưa gặp nhau nhỉ.' },
    { en: "I'm Maggie. This is my bookshop. Well, mine and the dust's.", vi: 'Tôi là Maggie. Đây là hiệu sách của tôi. À, của tôi và của đám bụi.' },
    ...(memory.name ? [] : [{ en: 'What should I call you?', vi: 'Tôi nên gọi bạn là gì?', ask: 'name' }]),
    { en: "Lovely to meet you, {name}. I'm terribly nosy, so forgive me.", vi: 'Rất vui được gặp {name}. Tôi tò mò lắm, bạn bỏ qua cho nhé.' },
    question,
    { en: "I'll remember that. I write everything down, you know.", vi: 'Tôi sẽ nhớ đấy. Cái gì tôi cũng ghi lại mà.' },
    { en: 'Come and find me tomorrow, {name}.', vi: 'Mai ghé tìm tôi nhé, {name}.' },
  ];

  if (last.day >= today) return [
    { en: "Back already, {name}? I've still got your page open.", vi: 'Quay lại rồi à {name}? Trang của bạn tôi còn để mở đây.', quote: last.answer },
    { en: "Have a wander. I'll have a proper question for you tomorrow.", vi: 'Cứ dạo một vòng đi. Mai tôi sẽ có câu hỏi tử tế cho bạn.' },
  ];

  const [en, vi] = QUESTIONS[last.q].then;
  const yesterday = today - last.day === 1;
  return [
    { en: '{name}! There you are. I was hoping you would come by.', vi: '{name}! Bạn đây rồi. Tôi đang mong bạn ghé qua.' },
    { en: `${yesterday ? 'Yesterday' : 'Last time'} I asked you: "${QUESTIONS[last.q].en}" And you told me this.`, vi: `${yesterday ? 'Hôm qua' : 'Lần trước'} tôi hỏi: "${QUESTIONS[last.q].vi}" Và bạn kể thế này.`, quote: last.answer },
    { en, vi, ask: 'after' },
    { en: "Thank you for telling me. That's going in the book too.", vi: 'Cảm ơn bạn đã kể. Cái này cũng vào sổ luôn.' },
    { ...question, en: `Now, today's question. ${question.en}`, vi: `Giờ tới câu hỏi hôm nay. ${question.vi}` },
    { en: 'Hm. I like that. See you tomorrow, {name}.', vi: 'Ừm. Tôi thích câu đó. Mai gặp nhé, {name}.' },
  ];
}

export function remember(memory, today, step, text) {
  const answer = text.trim();
  if (step.ask === 'name') return { ...memory, name: answer };
  if (step.ask === 'after') return { ...memory, entries: memory.entries.map((e, i, all) => (i === all.length - 1 ? { ...e, after: answer } : e)) };
  return { ...memory, entries: [...memory.entries, { day: today, q: step.q, answer }] };
}
