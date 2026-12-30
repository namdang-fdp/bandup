import {
    useEffect,
    useRef,
    useState,
    type ComponentRef,
    type ReactNode,
} from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Segments } from '~/components/choices';
import { Text } from '~/components/text';
import { colors, radius, space } from '~/theme';
import type { PaperGroup, PaperSection } from './api';
import { Markdown } from './markdown';
import { Audio, Files } from './media';
import { countOf, questionsOf, type Item } from './questions';

type Side = 'text' | 'questions';

/**
 * One part of a test, while it is taken and while it is looked at again: what is read or heard, and
 * its questions. What does not fit beside each other on a phone lies behind a switch, and neither
 * side forgets how far it was scrolled.
 */
export function SectionView({
    section,
    renew,
    renderQuestion,
    editor,
    done,
    target,
    first = 'text',
    after,
    afterGroup,
}: {
    section: PaperSection;
    /** Asks for new links to the files. */
    renew: () => Promise<unknown>;
    /** The answer to a question, under its words. */
    renderQuestion: (item: Item) => ReactNode;
    /** Instead of the questions, the place where an essay is written. */
    editor?: ReactNode;
    /** How many numbers are answered. */
    done?: number;
    /** The question to go to. A new object goes there again. */
    target?: { id: string };
    /** The side that is shown at the start. */
    first?: Side;
    /** Under the text or the recording, such as its transcript. */
    after?: ReactNode;
    afterGroup?: (group: PaperGroup) => ReactNode;
}) {
    const t = useTranslations('practice.attempt');
    const { skill } = section;
    const items = questionsOf(section);
    const [view, setView] = useState<Side>(target ? 'questions' : first);
    const [gone, setGone] = useState(target);
    if (target !== gone) {
        setGone(target);
        if (target) setView('questions');
    }

    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    const content = useRef<ComponentRef<typeof View>>(null);
    const places = useRef(new Map<string, ComponentRef<typeof View>>());
    useEffect(() => {
        const question = target && places.current.get(target.id);
        if (!question || !content.current) return;
        question.measureLayout(content.current, (_, y) =>
            scroll.current?.scrollTo({ y: Math.max(0, y - space(3)) }),
        );
    }, [target]);

    const sounds = section.media.filter(({ kind }) => kind === 'AUDIO');
    const pictures = section.media.filter(({ kind }) => kind !== 'AUDIO');
    const about = (
        <>
            {!!section.title && <Text variant="h3">{section.title}</Text>}
            {!!section.instructions && (
                <Markdown>{section.instructions}</Markdown>
            )}
        </>
    );
    const questions = section.groups.map((group) => {
        const own = items.filter((item) => item.group === group);
        return (
            <View key={group.id} style={styles.group}>
                <GroupIntro
                    group={group}
                    renew={renew}
                    range={
                        section.groups.length > 1 && own.length
                            ? `${own[0].numbers[0]}–${own.at(-1)!.numbers.at(-1)}`
                            : undefined
                    }
                />
                {afterGroup?.(group)}
                {own.map((item) => (
                    <View
                        key={item.id}
                        ref={(view) => {
                            if (view) places.current.set(item.id, view);
                            else places.current.delete(item.id);
                        }}
                    >
                        {renderQuestion(item)}
                    </View>
                ))}
            </View>
        );
    });

    if (skill === 'LISTENING')
        return (
            <View style={styles.page}>
                {sounds.length > 0 && (
                    <View style={styles.player}>
                        {sounds.map((file) => (
                            <Audio key={file.id} file={file} renew={renew} />
                        ))}
                    </View>
                )}
                <ScrollView
                    ref={scroll}
                    keyboardShouldPersistTaps="handled"
                    testID="questions"
                >
                    <View
                        ref={content}
                        collapsable={false}
                        style={styles.content}
                    >
                        {about}
                        <Files media={pictures} renew={renew} />
                        {after}
                        {questions}
                    </View>
                </ScrollView>
            </View>
        );

    const written = skill === 'WRITING';
    return (
        <View style={styles.page}>
            <View style={styles.switch}>
                <Segments
                    label={t('parts')}
                    value={view}
                    onChange={setView}
                    items={[
                        {
                            value: 'text',
                            text: t(written ? 'task' : 'passage'),
                        },
                        {
                            value: 'questions',
                            text: written
                                ? t('write')
                                : done === undefined
                                  ? t('questions')
                                  : `${t('questions')} ${done}/${countOf(items)}`,
                        },
                    ]}
                />
            </View>
            <View style={styles.page}>
                <Pane shown={view === 'text'}>
                    <ScrollView testID="passage">
                        <View style={styles.content}>
                            {about}
                            {!written && (
                                <Files media={section.media} renew={renew} />
                            )}
                            {!!section.passage && (
                                <Markdown variant="lead">
                                    {section.passage}
                                </Markdown>
                            )}
                            {written && (
                                <Task section={section} renew={renew} />
                            )}
                            {after}
                        </View>
                    </ScrollView>
                </Pane>
                <Pane shown={view === 'questions'}>
                    {editor ? (
                        <View style={styles.editor}>{editor}</View>
                    ) : (
                        <ScrollView
                            ref={scroll}
                            keyboardShouldPersistTaps="handled"
                            testID="questions"
                        >
                            <View
                                ref={content}
                                collapsable={false}
                                style={styles.content}
                            >
                                {written
                                    ? items.map((item) => (
                                          <View key={item.id}>
                                              {renderQuestion(item)}
                                          </View>
                                      ))
                                    : questions}
                            </View>
                        </ScrollView>
                    )}
                </Pane>
            </View>
        </View>
    );
}

/** Stays in place while the other one is shown, so it keeps its scroll position and its text. */
const Pane = ({ shown, children }: { shown: boolean; children: ReactNode }) => (
    <View
        style={[StyleSheet.absoluteFill, styles.pane, !shown && styles.hidden]}
        pointerEvents={shown ? 'auto' : 'none'}
        importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
        aria-hidden={!shown}
    >
        {children}
    </View>
);

/** What a letter or an essay is about. A chart belongs below the words that tell what to do. */
function Task({
    section,
    renew,
}: {
    section: PaperSection;
    renew: () => Promise<unknown>;
}) {
    return (
        <>
            {section.groups.map((group) => (
                <View key={group.id} style={styles.group}>
                    <GroupIntro group={{ ...group, media: [] }} renew={renew} />
                    {group.questions.map(({ id, text, media }) => (
                        <View key={id} style={styles.group}>
                            {!!text && (
                                <Markdown variant="lead">{text}</Markdown>
                            )}
                            <Files media={media} renew={renew} />
                        </View>
                    ))}
                    <Files media={group.media} renew={renew} />
                </View>
            ))}
            <Files media={section.media} renew={renew} />
        </>
    );
}

/** What the questions of a group share. */
function GroupIntro({
    group: { instructions, text, options, media },
    range,
    renew,
}: {
    group: PaperGroup;
    range?: string;
    renew: () => Promise<unknown>;
}) {
    const t = useTranslations('practice.attempt');
    // Bare letters stand for the paragraphs of the passage.
    const list = options.filter((option) => option.text);
    if (!range && !instructions && !text && !media.length && !list.length)
        return null;
    return (
        <View style={styles.intro}>
            {range && <Text variant="h3">{t('range', { range })}</Text>}
            {!!instructions && <Markdown>{instructions}</Markdown>}
            <Files media={media} renew={renew} />
            {!!text && <Markdown>{text}</Markdown>}
            {list.length > 0 && (
                <View style={styles.list}>
                    {list.map(({ key, text }) => (
                        <View key={key} style={styles.entry}>
                            <Text variant="strong">{key}</Text>
                            <View style={styles.words}>
                                <Markdown>{text!}</Markdown>
                            </View>
                        </View>
                    ))}
                </View>
            )}
        </View>
    );
}

/** The number and the words of a question, and its answer below. */
export function QuestionBlock({
    item: { label, question },
    renew,
    action,
    children,
}: {
    item: Item;
    renew: () => Promise<unknown>;
    /** At the right of the question. */
    action?: ReactNode;
    children: ReactNode;
}) {
    const t = useTranslations('practice.attempt');
    return (
        <View style={styles.question}>
            <View style={styles.entry}>
                <View style={styles.number}>
                    <Text
                        variant="label"
                        color="brandText"
                        accessibilityLabel={t('question', { label })}
                    >
                        {`${label}.`}
                    </Text>
                </View>
                <View style={styles.prompt}>
                    {!!question.text && <Markdown>{question.text}</Markdown>}
                </View>
                {action}
            </View>
            <Files media={question.media} renew={renew} />
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1 },
    pane: { backgroundColor: colors.background },
    hidden: { opacity: 0 },
    switch: { paddingHorizontal: space(4), paddingBottom: space(2) },
    player: {
        paddingHorizontal: space(4),
        paddingVertical: space(2),
        borderBottomWidth: 1,
        borderColor: colors.border,
    },
    content: { gap: space(5), padding: space(5), paddingBottom: space(8) },
    editor: { flex: 1, paddingHorizontal: space(4), paddingBottom: space(2) },
    group: { gap: space(6) },
    intro: {
        gap: space(3),
        padding: space(4),
        borderRadius: radius.md,
        backgroundColor: colors.muted,
    },
    list: { gap: space(2) },
    entry: { flexDirection: 'row', gap: space(3) },
    words: { flex: 1 },
    question: { gap: space(3) },
    // In line with a button of 48 at the right.
    number: { paddingTop: space(3.5) },
    prompt: { flex: 1, paddingTop: space(3.25) },
});
