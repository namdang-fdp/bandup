package com.bandup.modules.analytics.policy;

import com.bandup.modules.analytics.dto.request.RecordEventsRequest.Given;
import com.bandup.modules.analytics.entity.AttemptEvent;
import com.bandup.modules.analytics.entity.SignalReasons;
import com.bandup.modules.analytics.enumType.Confidence;
import com.bandup.modules.analytics.enumType.EventType;
import com.bandup.modules.analytics.enumType.Sign;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Guesses from what a learner did whether they were sure of an answer. Simple on purpose: every
 * guess can be explained to them in one line. A change of the rules needs a new version.
 */
public final class ConfidencePolicy {
    public static final String VERSION = "CONFIDENCE_V1";

    static final int CHANGES = 2;
    static final int RETURNS = 2;
    static final double SLOWER = 2;

    /** Fewer answers say nothing about someone's usual time. */
    static final int MIN_SAMPLE = 20;

    private ConfidencePolicy() {}

    /** What happened at one question. Times are null for the first one answered in its part. */
    public record Trace(
            boolean seenAnswering,
            int changes,
            int returns,
            boolean flagged,
            Integer timeToFirstMs,
            Integer totalTimeMs) {
        public static final Trace UNSEEN = new Trace(false, 0, 0, false, null, null);
    }

    /** The median is of the attempts submitted before this one. */
    public record Baseline(Integer medianMs, int sampleSize) {
        public static Baseline of(Collection<Integer> times) {
            var sorted = times.stream().sorted().toList();
            int size = sorted.size();
            if (size == 0) return new Baseline(null, 0);
            // Halved first: two long times together may not fit an int.
            int median =
                    size % 2 == 1
                            ? sorted.get(size / 2)
                            : sorted.get(size / 2 - 1) / 2 + sorted.get(size / 2) / 2;
            return new Baseline(median, size);
        }
    }

    /** Null reasons when there is no guess. */
    public record Guess(Confidence confidence, SignalReasons reasons) {}

    /**
     * @param timed whether time counts; a recording sets the pace of listening
     */
    public static Guess guess(Trace trace, boolean answered, boolean timed, Baseline baseline) {
        if (!answered || !trace.seenAnswering()) return new Guess(null, null);
        List<Sign> signs = new ArrayList<>();
        if (trace.changes() >= CHANGES) signs.add(Sign.CHANGED);
        if (trace.returns() >= RETURNS) signs.add(Sign.RETURNED);
        if (trace.flagged()) signs.add(Sign.FLAGGED);
        if (timed
                && trace.totalTimeMs() != null
                && baseline.sampleSize() >= MIN_SAMPLE
                && trace.totalTimeMs() >= SLOWER * baseline.medianMs()) signs.add(Sign.SLOW);
        return new Guess(
                signs.isEmpty() ? Confidence.SURE : Confidence.UNSURE,
                new SignalReasons(
                        signs,
                        timed ? baseline.medianMs() : null,
                        timed ? baseline.sampleSize() : 0));
    }

    /**
     * What happened at each question, whatever order the events arrived in. Empty when some never
     * arrived: half a story would make a wavering learner look sure.
     */
    public static Map<UUID, Trace> traces(List<AttemptEvent> events) {
        var sessions =
                events.stream()
                        .collect(Collectors.groupingBy(AttemptEvent::getSessionId))
                        .values()
                        .stream()
                        .map(session ->
                                session.stream()
                                        .sorted(Comparator.comparing(AttemptEvent::getSeq))
                                        .toList())
                        .sorted(
                                Comparator.comparing((List<AttemptEvent> session) ->
                                                session.getFirst().getClientTs())
                                        .thenComparing(
                                                session -> session.getFirst().getSessionId()))
                        .toList();
        var reader = new Reader();
        for (var session : sessions) {
            for (int i = 0; i < session.size(); i++)
                if (session.get(i).getSeq() != i) return Map.of();
            reader.read(session);
        }
        return reader.traces();
    }

    private static final class Question {
        boolean answered;
        int changes;
        int returns;
        boolean flagged;
        boolean first;
        long total;
        long toFirst;
    }

    /** Follows the learner from question to question. */
    private static final class Reader {
        final Map<UUID, Question> questions = new HashMap<>();
        final Set<UUID> startedParts = new HashSet<>();
        UUID current;

        /** Time in sight that no question has got yet starts here. */
        long mark;

        /** Whether the current question was opened and still waits for an answer. */
        boolean open;

        long hidden;
        Long hiddenSince;

        void read(List<AttemptEvent> session) {
            current = null;
            open = false;
            mark = 0;
            hidden = 0;
            hiddenSince = null;
            for (var event : session) {
                long now = event.getElapsedMs() - hidden;
                switch (event.getEventType()) {
                    case TAB_HIDDEN -> {
                        if (hiddenSince == null) hiddenSince = event.getElapsedMs();
                    }
                    case TAB_VISIBLE -> {
                        if (hiddenSince != null) hidden += event.getElapsedMs() - hiddenSince;
                        hiddenSince = null;
                    }
                    case QUESTION_VIEW -> {
                        if (event.getQuestionId() == null) break;
                        touch(event.getQuestionId(), now);
                    }
                    case ANSWER_CHANGE -> {
                        if (event.getQuestionId() != null) answer(event, now);
                    }
                    case QUESTION_FLAG -> {
                        if (event.getQuestionId() != null)
                            question(event.getQuestionId()).flagged = event.getPayload().on();
                    }
                    default -> {
                        // Kept for later, says nothing about being sure.
                    }
                }
            }
        }

        private Question question(UUID id) {
            return questions.computeIfAbsent(id, key -> new Question());
        }

        private void touch(UUID id, long now) {
            if (id.equals(current)) return;
            if (open) {
                // Left without an answer: the time was still spent there. Looking again at an
                // answered question belongs to neither.
                if (question(current).answered) mark = now;
                else spend(question(current), now);
            }
            var next = question(id);
            if (next.answered) next.returns++;
            current = id;
            open = true;
        }

        private void spend(Question question, long now) {
            question.total += Math.max(0, now - mark);
            mark = now;
        }

        private void answer(AttemptEvent event, long now) {
            touch(event.getQuestionId(), now);
            var question = question(event.getQuestionId());
            spend(question, now);
            open = false;
            var change = event.getPayload();
            if (tookBack(change.from(), change.to())) question.changes++;
            if (question.answered) return;
            question.answered = true;
            question.toFirst = question.total;
            question.first = startedParts.add(event.getSectionId());
        }

        Map<UUID, Trace> traces() {
            return questions.entrySet().stream()
                    .collect(Collectors.toMap(Map.Entry::getKey, entry -> trace(entry.getValue())));
        }

        private static Trace trace(Question question) {
            boolean timed = question.answered && !question.first;
            return new Trace(
                    question.answered,
                    question.changes,
                    question.returns,
                    question.flagged,
                    timed ? (int) Math.min(question.toFirst, Integer.MAX_VALUE) : null,
                    timed ? (int) Math.min(question.total, Integer.MAX_VALUE) : null);
        }
    }

    /** Something that was answered is gone. Adding a choice or typing on is not a change. */
    static boolean tookBack(Given from, Given to) {
        String before = plain(from.text());
        return !to.choices().containsAll(from.choices())
                || !before.isEmpty() && !plain(to.text()).startsWith(before);
    }

    private static String plain(String text) {
        return text.strip().toLowerCase().replaceAll("\\s+", " ");
    }

    /** Whether the fields this type cannot do without are there. */
    public static boolean complete(AttemptEvent event) {
        var payload = event.getPayload();
        boolean question = event.getQuestionId() != null;
        boolean audio = payload.mediaId() != null && payload.at() != null;
        EventType type = event.getEventType();
        return switch (type) {
            case ATTEMPT_OPEN, TAB_HIDDEN, TAB_VISIBLE -> true;
            case PART_OPEN -> event.getSectionId() != null;
            case QUESTION_VIEW -> question && payload.via() != null;
            case ANSWER_CHANGE ->
                    question
                            && event.getSectionId() != null
                            && payload.from() != null
                            && payload.to() != null;
            case QUESTION_FLAG -> question && payload.on() != null;
            case AUDIO_PLAY, AUDIO_PAUSE -> audio;
            case AUDIO_SEEK -> audio && payload.seekTo() != null;
            case AUDIO_RATE -> audio && payload.rate() != null;
            case WRITING_DRAFT -> question && payload.text() != null;
            case WRITING_PAUSE -> question && payload.ms() != null;
        };
    }
}
