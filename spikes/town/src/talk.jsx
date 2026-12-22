import { useEffect, useMemo, useRef, useState } from 'react';
import { remember, talk } from './maggie.js';
import { blip } from './sound.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Talk({ memory, today, onRemember, onClose, bubble, speaking }) {
  const steps = useMemo(() => talk(memory, today), []); // fixed when the conversation starts
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(0);
  const [vi, setVi] = useState(false);
  const [text, setText] = useState('');
  const input = useRef(), next = useRef();
  const step = steps[i];
  const fill = (line) => line.replaceAll('{name}', () => memory.name);
  const line = fill(step.en), done = shown >= line.length;

  useEffect(() => {
    if (still) return setShown(line.length);
    setShown(0);
    let n = 0;
    const timer = setInterval(() => {
      n += 1;
      if (n % 3 === 1 && /\w/.test(line[n - 1])) blip();
      setShown(n);
      if (n >= line.length) clearInterval(timer);
    }, 28);
    return () => clearInterval(timer);
  }, [i]);
  useEffect(() => { speaking.current = !done; return () => { speaking.current = false; }; }, [done]);
  useEffect(() => { if (done) (input.current ?? next.current)?.focus(); }, [done, i]);
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && !e.isComposing) onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const go = (e) => {
    e.preventDefault();
    if (!done) return setShown(line.length);
    if (step.ask) {
      if (!text.trim()) return input.current.focus();
      onRemember(remember(memory, today, step, text));
      setText('');
    }
    if (i + 1 === steps.length) onClose();
    else setI(i + 1);
  };

  return (
    <>
      <section className="bubble" ref={bubble} aria-label="Maggie">
        <p className="sr" aria-live="polite">{line}</p>
        <p className="line" aria-hidden="true">{line.slice(0, shown)}<i>{line.slice(shown)}</i></p>
        {step.quote && done && <blockquote>{step.quote}</blockquote>}
        {vi && <p className="vi" lang="vi">{fill(step.vi)}</p>}
      </section>
      <form className="reply" onSubmit={go}>
        {step.ask && done && (
          <label>
            {step.ask === 'name' ? 'Tên bạn' : 'Bí từ nào cứ chêm tiếng Việt, không ai chấm điểm đâu'}
            <input ref={input} value={text} maxLength={step.ask === 'name' ? 24 : 240} autoComplete="off" onChange={(e) => setText(e.target.value)} />
          </label>
        )}
        <div>
          <button type="button" aria-pressed={vi} onClick={() => setVi(!vi)}>Tiếng Việt</button>
          <button type="button" onClick={onClose}>Để sau</button>
          <button ref={next} className="go">{!done ? 'Hiện hết' : step.ask ? 'Nói' : i + 1 === steps.length ? 'Tạm biệt' : 'Tiếp'}</button>
        </div>
      </form>
    </>
  );
}
