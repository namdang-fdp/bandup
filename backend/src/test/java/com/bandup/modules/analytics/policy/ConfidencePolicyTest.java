package com.bandup.modules.analytics.policy;

import static com.bandup.modules.analytics.enumType.EventType.ANSWER_CHANGE;
import static com.bandup.modules.analytics.enumType.EventType.QUESTION_FLAG;
import static com.bandup.modules.analytics.enumType.EventType.QUESTION_VIEW;
import static com.bandup.modules.analytics.enumType.EventType.TAB_HIDDEN;
import static com.bandup.modules.analytics.enumType.EventType.TAB_VISIBLE;
import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.analytics.dto.request.RecordEventsRequest.Given;
import com.bandup.modules.analytics.dto.request.RecordEventsRequest.Payload;
import com.bandup.modules.analytics.entity.AttemptEvent;
import com.bandup.modules.analytics.enumType.Confidence;
import com.bandup.modules.analytics.enumType.EventType;
import com.bandup.modules.analytics.enumType.Sign;
import com.bandup.modules.analytics.policy.ConfidencePolicy.Baseline;
import com.bandup.modules.analytics.policy.ConfidencePolicy.Trace;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

class ConfidencePolicyTest {
    private static final UUID PART = UUID.randomUUID();
    private static final UUID A = UUID.randomUUID();
    private static final UUID B = UUID.randomUUID();
    private static final Baseline NONE = new Baseline(null, 0);

    private final List<AttemptEvent> events = new ArrayList<>();
    private UUID session = UUID.randomUUID();
    private int seq;

    private void add(EventType type, UUID question, long second, Payload payload) {
        var event = new AttemptEvent();
        event.setEventType(type);
        event.setSessionId(session);
        event.setSeq(seq++);
        event.setElapsedMs(second * 1000);
        event.setClientTs(Instant.EPOCH.plusSeconds(events.size()));
        event.setSectionId(PART);
        event.setQuestionId(question);
        event.setPayload(payload);
        events.add(event);
    }

    private static Payload payload(Given from, Given to, Boolean on) {
        return new Payload(
                null, null, null, null, null, null, null, "BAR", from, to, on, null, null, null,
                null, null, null);
    }

    private static Given choice(String... keys) {
        return new Given(List.of(keys), "");
    }

    private static Given text(String text) {
        return new Given(List.of(), text);
    }

    private void pick(UUID question, long second, String from, String to) {
        add(
                ANSWER_CHANGE,
                question,
                second,
                payload(
                        from.isEmpty() ? choice() : choice(from),
                        to.isEmpty() ? choice() : choice(to),
                        null));
    }

    private void view(UUID question, long second) {
        add(QUESTION_VIEW, question, second, payload(null, null, null));
    }

    private Trace trace(UUID question) {
        return ConfidencePolicy.traces(events).get(question);
    }

    private static List<Sign> signs(Trace trace, Baseline baseline) {
        return ConfidencePolicy.guess(trace, true, true, baseline).reasons().signs();
    }

    @Test
    void firstChoiceIsNoChange() {
        pick(A, 1, "", "A");
        assertThat(trace(A).changes()).isZero();
        pick(A, 2, "A", "B");
        assertThat(signs(trace(A), NONE)).isEmpty();
        pick(A, 3, "B", "A");
        assertThat(trace(A).changes()).isEqualTo(2);
        assertThat(signs(trace(A), NONE)).containsExactly(Sign.CHANGED);
    }

    @Test
    void addingAChoiceOrTypingOnIsNoChange() {
        assertThat(ConfidencePolicy.tookBack(choice("A"), choice("A", "C"))).isFalse();
        assertThat(ConfidencePolicy.tookBack(choice("A", "C"), choice("C"))).isTrue();
        assertThat(ConfidencePolicy.tookBack(choice("A"), choice())).isTrue();
        assertThat(ConfidencePolicy.tookBack(text("par"), text("Paris "))).isFalse();
        assertThat(ConfidencePolicy.tookBack(text("Paris"), text("London"))).isTrue();
        assertThat(ConfidencePolicy.tookBack(text(""), text("London"))).isFalse();
    }

    @Test
    void comingBackCountsOnlyAfterAnAnswer() {
        view(A, 1);
        view(B, 2);
        view(A, 3);
        pick(A, 4, "", "A");
        assertThat(trace(A).returns()).isZero();
        view(B, 5);
        view(A, 6);
        assertThat(signs(trace(A), NONE)).isEmpty();
        view(B, 7);
        view(A, 8);
        assertThat(trace(A).returns()).isEqualTo(2);
        assertThat(signs(trace(A), NONE)).containsExactly(Sign.RETURNED);
    }

    @Test
    void theLastFlagCounts() {
        pick(A, 1, "", "A");
        add(QUESTION_FLAG, A, 2, payload(null, null, true));
        assertThat(signs(trace(A), NONE)).containsExactly(Sign.FLAGGED);
        add(QUESTION_FLAG, A, 3, payload(null, null, false));
        assertThat(signs(trace(A), NONE)).isEmpty();
    }

    @Test
    void timesTheWayFromOneAnswerToTheNextWithoutHiddenTime() {
        pick(A, 100, "", "A");
        add(TAB_HIDDEN, null, 110, payload(null, null, null));
        add(TAB_VISIBLE, null, 150, payload(null, null, null));
        view(B, 159);
        pick(B, 160, "", "C");
        // The first of the part includes reading its text.
        assertThat(trace(A).totalTimeMs()).isNull();
        assertThat(trace(B).totalTimeMs()).isEqualTo(20_000);
        assertThat(trace(B).timeToFirstMs()).isEqualTo(20_000);
        // Looking at an answer again is not time spent on the next one.
        view(A, 200);
        view(B, 230);
        pick(B, 235, "C", "D");
        assertThat(trace(B).totalTimeMs()).isEqualTo(25_000);
        assertThat(trace(B).timeToFirstMs()).isEqualTo(20_000);
    }

    @Test
    void slowIsTwiceTheOwnMedianOfEnoughAnswers() {
        var trace = new Trace(true, 0, 0, false, 40_000, 40_000);
        assertThat(signs(trace, new Baseline(20_000, 20))).containsExactly(Sign.SLOW);
        assertThat(signs(trace, new Baseline(20_001, 20))).isEmpty();
        assertThat(signs(trace, new Baseline(20_000, 19))).isEmpty();
        var listening = ConfidencePolicy.guess(trace, true, false, new Baseline(20_000, 20));
        assertThat(listening.confidence()).isEqualTo(Confidence.SURE);
    }

    @Test
    void medians() {
        assertThat(Baseline.of(List.of())).isEqualTo(NONE);
        assertThat(Baseline.of(List.of(9, 1, 5))).isEqualTo(new Baseline(5, 3));
        assertThat(Baseline.of(List.of(2, 8, 4, 100))).isEqualTo(new Baseline(6, 4));
    }

    @Test
    void neverGuessesWithoutTheWholeStory() {
        pick(A, 1, "", "A");
        pick(A, 2, "A", "B");
        pick(A, 3, "B", "A");
        var all = List.copyOf(events);
        assertThat(ConfidencePolicy.guess(trace(A), false, true, NONE).confidence()).isNull();
        assertThat(ConfidencePolicy.guess(Trace.UNSEEN, true, true, NONE).confidence()).isNull();
        events.remove(1);
        assertThat(ConfidencePolicy.traces(events)).isEmpty();

        var shuffled = new ArrayList<>(all);
        Collections.reverse(shuffled);
        assertThat(ConfidencePolicy.traces(shuffled)).isEqualTo(ConfidencePolicy.traces(all));
    }

    @Test
    void goesOnAfterAReload() {
        pick(A, 5, "", "A");
        session = UUID.randomUUID();
        seq = 0;
        pick(B, 7, "", "A");
        pick(A, 9, "A", "B");
        assertThat(trace(B).totalTimeMs()).isEqualTo(7_000);
        assertThat(trace(A).changes()).isEqualTo(1);
        assertThat(trace(A).returns()).isEqualTo(1);
    }
}
