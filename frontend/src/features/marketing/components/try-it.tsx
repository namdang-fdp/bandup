'use client';

import Image from 'next/image';
import { useId, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { weekend } from '../examples';
import { Level } from './level';

type Text = Record<
    | 'title'
    | 'lead'
    | 'answer'
    | 'submit'
    | 'empty'
    | 'again'
    | 'praise'
    | 'b2'
    | 'c1'
    | 'note'
    | 'soon',
    string
>;

/** Write first, see a sample after. Nothing is sent or kept: the samples are the same for everyone. */
export function TryIt({ text }: { text: Text }) {
    const id = useId();
    const field = useRef<HTMLTextAreaElement>(null);
    const [sentence, setSentence] = useState('');
    const [empty, setEmpty] = useState(false);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const written = field.current!.value.trim();
        setEmpty(!written);
        if (written) setSentence(written);
        else field.current!.focus();
    }

    function again() {
        flushSync(() => setSentence(''));
        field.current!.focus();
    }

    return (
        <section id="try" className="try">
            <div className="wrap">
                <div className="try-top">
                    <div>
                        <h2>{text.title}</h2>
                        <p className="lead">{text.lead}</p>
                    </div>
                    {sentence ? (
                        <div className="try-praise">
                            <Image
                                src="/bu-happy.svg"
                                alt=""
                                width={128}
                                height={128}
                                unoptimized
                            />
                            <p>{text.praise}</p>
                        </div>
                    ) : (
                        <form onSubmit={submit} noValidate>
                            <p lang="en" className="question" id={`${id}-q`}>
                                {weekend.question}
                            </p>
                            <label htmlFor={`${id}-a`}>{text.answer}</label>
                            <textarea
                                ref={field}
                                id={`${id}-a`}
                                rows={3}
                                maxLength={300}
                                aria-describedby={`${id}-q ${id}-e`}
                                aria-invalid={empty}
                                onChange={() => setEmpty(false)}
                            />
                            <div className="try-send">
                                <button type="submit" className="btn">
                                    {text.submit}
                                </button>
                                <p id={`${id}-e`} role="alert">
                                    {empty && text.empty}
                                </p>
                            </div>
                        </form>
                    )}
                </div>
                {sentence && (
                    <>
                        <ol
                            className="try-stair"
                            tabIndex={-1}
                            aria-label={weekend.question}
                            // The form is gone: take the reader to what replaced it.
                            ref={(list) => list?.focus({ preventScroll: true })}
                        >
                            <li>
                                <p className="tag">{text.answer}</p>
                                <p className="sentence">{sentence}</p>
                            </li>
                            {weekend.samples.map(({ key, level, en, vi }) => (
                                <li key={key}>
                                    <p className="tag">
                                        <Level>{level}</Level>
                                    </p>
                                    <p lang="en" className="sentence">
                                        {en}
                                    </p>
                                    <p lang="vi" className="quiet-text">
                                        {vi}
                                    </p>
                                    <p className="why">{text[key]}</p>
                                </li>
                            ))}
                        </ol>
                        <button type="button" className="quiet" onClick={again}>
                            {text.again}
                        </button>
                    </>
                )}
                <p className="try-note">
                    <span className="soon">{text.soon}</span>
                    {text.note}
                </p>
            </div>
        </section>
    );
}
