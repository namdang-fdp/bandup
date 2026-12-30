package com.bandup.modules.practice.speaking.policy;

import com.bandup.infrastructure.ai.SpeechAccount;
import com.bandup.modules.content.api.dto.TestPaper;
import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.speaking.dto.response.RoomPlanResponse;
import com.bandup.modules.practice.speaking.entity.SpeakingSession;
import com.bandup.modules.practice.speaking.enumType.SpeakingMode;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Turns the speaking parts of a test into what the examiner says and how long the learner has.
 *
 * <p>IELTS publishes how long its parts take. ULIS only publishes twelve minutes for three parts of
 * VSTEP; three, four and five minutes with one to prepare come from a handout of Duy Tan University
 * (see the BAND-76 design).
 */
@Component
public class RoomScriptPolicy {
    /** One part of an exam: its window in an exam, and what the examiner calls it. */
    private record Kind(int seconds, String name) {}

    private static final Map<ExamCode, Map<String, Kind>> KINDS =
            Map.of(
                    ExamCode.VSTEP,
                    Map.of(
                            "SPEAKING_PART_1", new Kind(180, "one"),
                            "SPEAKING_PART_2", new Kind(240, "two"),
                            "SPEAKING_PART_3", new Kind(300, "three")),
                    ExamCode.IELTS,
                    Map.of(
                            "SPEAKING_PART_1", new Kind(300, "one"),
                            "SPEAKING_PART_2", new Kind(240, "two"),
                            "SPEAKING_PART_3", new Kind(300, "three")));

    private static final int PREPARATION = 60;

    /** Longer texts are read by the learner, not by the examiner. */
    private static final int READ_ALOUD = 600;

    // What ai-service accepts.
    private static final int MAX_SAY = 2000;
    private static final int MAX_CARD = 4000;
    private static final int MAX_ITEM = 500;
    private static final int MAX_ITEMS = 10;
    private static final int MAX_TURNS = 60;

    private static final String CLOSING =
            "Thank you. That is the end of the speaking test. Goodbye.";
    private static final String CLOSING_PRACTICE =
            "Thank you. That was good practice. See you next time.";

    /** Whether the examiner knows what to do with this part. */
    public static boolean knows(ExamCode exam, String partCode) {
        return KINDS.get(exam).containsKey(partCode);
    }

    /**
     * How many seconds the learner has for one answer.
     *
     * @param first the first question that the test asks in this part, or what the examiner asked
     *     because of the answer to it
     */
    public static int answerSeconds(
            ExamCode exam, SpeakingMode mode, String partCode, boolean first) {
        boolean practice = mode == SpeakingMode.PRACTICE;
        return switch (KINDS.get(exam).get(partCode).name()) {
            case "one" -> practice ? 60 : 40;
            case "two" -> 120;
            default -> {
                if (exam == ExamCode.IELTS) yield practice ? 90 : 60;
                yield first ? 180 : practice ? 60 : 45;
            }
        };
    }

    /**
     * @param paper only the parts of this session, in order
     */
    public RoomPlanResponse plan(
            SpeakingSession session,
            TestPaper paper,
            boolean resumed,
            List<SpeechAccount> accounts) {
        boolean practice = session.getMode() == SpeakingMode.PRACTICE;
        var parts = new ArrayList<RoomPlanResponse.Part>();
        for (var section : paper.sections()) {
            var kind = KINDS.get(session.getExamCode()).get(section.partCode());
            boolean first = parts.isEmpty();
            int seconds =
                    answerSeconds(
                            session.getExamCode(), session.getMode(), section.partCode(), true);
            var script =
                    switch (kind.name()) {
                        case "one" -> interview(session.getExamCode(), section, seconds);
                        case "two" ->
                                session.getExamCode() == ExamCode.VSTEP
                                        ? solution(section, seconds)
                                        : longTurn(section, seconds);
                        default ->
                                session.getExamCode() == ExamCode.VSTEP
                                        ? topic(
                                                section,
                                                seconds,
                                                answerSeconds(
                                                        session.getExamCode(),
                                                        session.getMode(),
                                                        section.partCode(),
                                                        false))
                                        : discussion(section, seconds);
                    };
            var turns = new ArrayList<RoomPlanResponse.Turn>();
            turns.add(line(opening(first, kind, practice) + script.opening()));
            turns.addAll(script.turns());
            parts.add(
                    new RoomPlanResponse.Part(
                            parts.size() + 1,
                            section.partCode(),
                            practice ? null : kind.seconds(),
                            script.card(),
                            turns.stream().limit(MAX_TURNS).toList()));
        }
        return new RoomPlanResponse(
                session.getId(),
                session.getUserId(),
                session.getMode(),
                session.getVoice(),
                session.getMaxSeconds(),
                parts,
                practice ? CLOSING_PRACTICE : CLOSING,
                resumed,
                accounts);
    }

    private record Script(
            String opening, RoomPlanResponse.Card card, List<RoomPlanResponse.Turn> turns) {}

    private static String opening(boolean first, Kind kind, boolean practice) {
        if (!first) return "Thank you. Now let's move on to part " + kind.name() + ". ";
        return practice
                ? "Hello, nice to meet you. Let's practise part " + kind.name() + " together. "
                : "Hello, and welcome to the speaking test. This is part " + kind.name() + ". ";
    }

    /** Short questions about the learner. VSTEP has two topics here. */
    private static Script interview(ExamCode exam, TestPaper.Section section, int seconds) {
        var turns = new ArrayList<RoomPlanResponse.Turn>();
        for (var group : section.groups()) {
            boolean next = !turns.isEmpty();
            for (var question : group.questions()) {
                String text = SpokenTextPolicy.spoken(question.text());
                if (text.isEmpty()) continue;
                turns.add(
                        turn(
                                next ? "Now let's talk about something else. " + text : text,
                                question.id(),
                                0,
                                seconds));
                next = false;
            }
        }
        return new Script(
                exam == ExamCode.VSTEP
                        ? "I'm going to ask you some questions about two topics."
                        : "I'd like to ask you some questions about yourself.",
                null,
                turns);
    }

    /** VSTEP Part 2: one situation, three ways out. */
    private static Script solution(TestPaper.Section section, int seconds) {
        var question = section.groups().getFirst().questions().getFirst();
        String situation = SpokenTextPolicy.spoken(question.text());
        var options =
                question.options().stream()
                        .map(option -> SpokenTextPolicy.spoken(option.text()))
                        .filter(text -> !text.isEmpty())
                        .toList();
        return new Script(
                aloud("Here is the situation. ", situation, "Please read the situation."),
                card("Situation", situation, options, List.of()),
                List.of(
                        turn(
                                "Which of the options on your card do you think is the best, and"
                                        + " why? You have one minute to prepare, and then two"
                                        + " minutes to speak.",
                                question.id(),
                                PREPARATION,
                                seconds)));
    }

    /** VSTEP Part 3: one topic, then the questions that the test prints under it. */
    private static Script topic(TestPaper.Section section, int seconds, int more) {
        var question = section.groups().getFirst().questions().getFirst();
        var topic = SpokenTextPolicy.topic(question.text());
        var turns = new ArrayList<RoomPlanResponse.Turn>();
        turns.add(
                turn(
                        "Please talk about this topic. You can use the ideas on your card, or your"
                                + " own. You have one minute to prepare, and then up to three"
                                + " minutes to speak.",
                        question.id(),
                        PREPARATION,
                        seconds));
        for (String text : topic.questions()) turns.add(turn(text, question.id(), 0, more));
        return new Script(
                aloud("Here is your topic. ", topic.statement(), "Please read your topic."),
                card("Topic", topic.statement(), List.of(), topic.ideas()),
                turns);
    }

    /** IELTS Part 2: the cue card. */
    private static Script longTurn(TestPaper.Section section, int seconds) {
        var question = section.groups().getFirst().questions().getFirst();
        var topic = SpokenTextPolicy.topic(question.text());
        return new Script(
                "I'm going to give you a topic, and I'd like you to talk about it for one to two"
                        + " minutes.",
                card("Your topic", topic.statement(), List.of(), topic.ideas()),
                List.of(
                        turn(
                                "Here is your topic. You have one minute to think about what you're"
                                        + " going to say. You can make some notes if you wish.",
                                question.id(),
                                PREPARATION,
                                seconds)));
    }

    /** IELTS Part 3: more general questions. */
    private static Script discussion(TestPaper.Section section, int seconds) {
        var turns =
                section.groups().stream()
                        .flatMap(group -> group.questions().stream())
                        .filter(question -> !SpokenTextPolicy.spoken(question.text()).isEmpty())
                        .map(question ->
                                turn(
                                        SpokenTextPolicy.spoken(question.text()),
                                        question.id(),
                                        0,
                                        seconds))
                        .toList();
        return new Script("Let's discuss some more general questions.", null, turns);
    }

    private static String aloud(String before, String text, String instead) {
        return text.isEmpty() || text.length() > READ_ALOUD ? instead : before + text;
    }

    private static RoomPlanResponse.Card card(
            String title, String text, List<String> options, List<String> ideas) {
        return new RoomPlanResponse.Card(title, cut(text, MAX_CARD), items(options), items(ideas));
    }

    private static List<String> items(List<String> texts) {
        return texts.stream().limit(MAX_ITEMS).map(text -> cut(text, MAX_ITEM)).toList();
    }

    private static RoomPlanResponse.Turn line(String say) {
        return new RoomPlanResponse.Turn(cut(say, MAX_SAY), null, 0, null);
    }

    private static RoomPlanResponse.Turn turn(String say, UUID question, int prepare, int answer) {
        return new RoomPlanResponse.Turn(cut(say, MAX_SAY), question, prepare, answer);
    }

    /** Between words, so that a very long text at least ends well. */
    private static String cut(String text, int length) {
        if (text.length() <= length) return text;
        int space = text.lastIndexOf(' ', length);
        return text.substring(0, space > 0 ? space : length).strip();
    }
}
