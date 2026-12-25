package com.bandup.modules.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.CommittedEvents;
import com.bandup.modules.analytics.job.AnalysisCatchUpJob;
import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;
import com.bandup.modules.practice.event.AiGradingFinishedEvent;
import com.bandup.modules.practice.event.AttemptSubmittedEvent;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

/** From the reports of the browser to the progress page, with the real listeners. */
@ExtendWith(OutputCaptureExtension.class)
class AnalyticsTest extends PracticeApiTestBase {
    private static final String EVENTS = "/analytics/events";

    @Autowired AnalysisCatchUpJob catchUp;
    @Autowired ConfigurableApplicationContext context;
    @Autowired TransactionTemplate transaction;

    @BeforeEach
    void clearAnalytics() {
        for (String table :
                List.of(
                        "attempt_event",
                        "attempt_analysis",
                        "question_signal",
                        "user_baseline",
                        "skill_progress")) jdbc.update("DELETE FROM analytics." + table);
    }

    /** What one visit of the attempt page reports. */
    private static final class Visit {
        final String attempt;
        final String session = UUID.randomUUID().toString();
        final List<ObjectNode> events = new ArrayList<>();

        Visit(String attempt) {
            this.attempt = attempt;
        }

        ObjectNode add(String type, String section, String question) {
            var event =
                    JSON.createObjectNode()
                            .put("id", UUID.randomUUID().toString())
                            .put("type", type)
                            .put("schemaVersion", 1)
                            .put("sessionId", session)
                            .put("seq", events.size())
                            .put("elapsedMs", events.size() * 10_000)
                            .put("clientTs", Instant.now().toString())
                            .put("sectionId", section)
                            .put("questionId", question);
            events.add(event);
            return event.putObject("payload");
        }

        void pick(String section, String question, String from, String to) {
            var payload = add("ANSWER_CHANGE", section, question);
            given(payload.putObject("from"), from);
            given(payload.putObject("to"), to);
        }

        private static void given(ObjectNode node, String choice) {
            var choices = node.putArray("choices");
            if (!choice.isEmpty()) choices.add(choice);
            node.put("text", "");
        }
    }

    private Reply report(String user, String attempt, List<ObjectNode> events) {
        var request = JSON.createObjectNode().put("attemptId", attempt);
        request.set("events", JSON.valueToTree(events));
        return api.send("POST", EVENTS, user, request.toString());
    }

    private void reported(Visit visit, List<ObjectNode> events) {
        var reply = report("learner", visit.attempt, events);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
    }

    private Reply analysis(String user, String attempt) {
        return api.send("GET", "/analytics/attempts/" + attempt, user, null);
    }

    private JsonNode ready(String attempt) {
        await().atMost(Duration.ofSeconds(20))
                .pollInterval(Duration.ofMillis(50))
                .until(() ->
                        analysis("learner", attempt)
                                .data()
                                .path("status")
                                .asString()
                                .equals("READY"));
        return analysis("learner", attempt).data();
    }

    private static JsonNode signal(JsonNode analysis, String question) {
        return analysis.path("signals")
                .valueStream()
                .filter(one -> one.path("questionId").asString().equals(question))
                .findFirst()
                .orElseThrow();
    }

    private Reply confirm(String user, String attempt, String question, String confidence) {
        var request = JSON.createObjectNode().put("skipped", false);
        request.putArray("answers")
                .addObject()
                .put("questionId", question)
                .put("confidence", confidence);
        return api.send(
                "PUT",
                "/analytics/attempts/" + attempt + "/confirmation",
                user,
                request.toString());
    }

    private int stored(String table, String where) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM analytics." + table + " WHERE " + where, Integer.class);
    }

    private String reading() {
        return published(vstep(TestKind.PART, Skill.READING));
    }

    /** Right answers to the first {@code right} questions of the parts, wrong ones to the rest. */
    private String take(String test, String prefix, int right) {
        var wanted = parts(test, prefix);
        String attempt = id(started("learner", test, prefix));
        var visit = new Visit(attempt);
        List<ObjectNode> answers = new ArrayList<>();
        int left = right;
        for (var section : content.key(UUID.fromString(test)).sections()) {
            if (!wanted.contains(section.id().toString())) continue;
            for (var group : section.groups())
                for (TestKey.Question question : group.questions()) {
                    String key = question.answers().getFirst();
                    String choice = left-- > 0 ? key : key.equals("A") ? "B" : "A";
                    answers.add(picks(question.id().toString(), choice));
                    visit.pick(section.id().toString(), question.id().toString(), "", choice);
                }
        }
        assertThat(save("learner", attempt, answers).status()).isEqualTo(200);
        for (int i = 0; i < visit.events.size(); i += 100)
            reported(visit, visit.events.subList(i, Math.min(i + 100, visit.events.size())));
        assertThat(post("learner", attempt, "submit").status()).isEqualTo(200);
        ready(attempt);
        return attempt;
    }

    private JsonNode progress(String query) {
        var reply = api.send("GET", "/analytics/progress?" + query, "learner", null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    @Test
    void lateBatchesAreCountedAndTheLearnersWordStays(CapturedOutput output) {
        String test = reading();
        var attempt = started("learner", test, "READING");
        String section = parts(test, "READING").getFirst();
        var questions = questions(attempt);
        String first = questions.get(0);
        String second = questions.get(1);
        save("learner", id(attempt), List.of(picks(first, "B"), picks(second, "A")));
        assertThat(analysis("learner", id(attempt)).data().path("status").asString())
                .isEqualTo("PENDING");
        assertThat(confirm("learner", id(attempt), first, "SURE").error())
                .isEqualTo("ANALYSIS_NOT_READY");

        var visit = new Visit(id(attempt));
        visit.add("ATTEMPT_OPEN", null, null).put("device", "secret-device");
        // A draft has a place in the story too.
        visit.add("WRITING_DRAFT", section, second).put("text", "Dear Lan");
        visit.pick(section, first, "", "A");
        visit.pick(section, second, "", "A");
        visit.pick(section, first, "A", "C");
        visit.pick(section, first, "C", "B");
        reported(visit, visit.events.subList(0, 4));
        assertThat(analysis("learner", id(attempt)).data().path("signals").size()).isZero();

        post("learner", id(attempt), "submit");
        var early = ready(id(attempt));
        assertThat(early.path("signals").size()).isEqualTo(questions.size());
        assertThat(signal(early, first).path("inferred").asString()).isEqualTo("SURE");
        assertThat(signal(early, questions.get(2)).path("inferred").isNull()).isTrue();
        assertThat(signal(early, questions.get(2)).path("correct").asBoolean()).isFalse();

        // The last one overtakes: with a hole in the story nobody guesses.
        reported(visit, visit.events.subList(5, 6));
        assertThat(signal(ready(id(attempt)), first).path("inferred").isNull()).isTrue();
        reported(visit, visit.events);
        reported(visit, visit.events);
        assertThat(stored("attempt_event", "true")).isEqualTo(6);
        var late = signal(ready(id(attempt)), first);
        assertThat(late.path("inferred").asString()).isEqualTo("UNSURE");
        assertThat(late.path("signs").toString()).isEqualTo("[\"CHANGED\"]");
        assertThat(late.path("changeCount").asInt()).isEqualTo(2);

        assertThat(confirm("stranger", id(attempt), first, "SURE").status()).isEqualTo(404);
        assertThat(confirm("learner", id(attempt), unknownId(), "SURE").status()).isEqualTo(400);
        var said = confirm("learner", id(attempt), first, "SURE").data();
        assertThat(said.path("confirmation").asString()).isEqualTo("CONFIRMED");
        visit.pick(section, first, "B", "D");
        reported(visit, visit.events.subList(6, 7));
        var kept = signal(ready(id(attempt)), first);
        assertThat(kept.path("changeCount").asInt()).isEqualTo(3);
        assertThat(kept.path("confirmed").asString()).isEqualTo("SURE");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT sure_ratio FROM analytics.skill_progress", Double.class))
                .isEqualTo(1);
        assertThat(output).doesNotContain("secret-device");
    }

    @Test
    void refusesWhatIsNotTheLearners(CapturedOutput output) {
        String test = reading();
        var attempt = started("learner", test, "READING");
        String section = parts(test, "READING").getFirst();
        String question = questions(attempt).getFirst();
        var visit = new Visit(id(attempt));
        visit.pick(section, question, "", "A");
        assertThat(report("stranger", id(attempt), visit.events).status()).isEqualTo(404);
        assertThat(report(null, id(attempt), visit.events).status()).isEqualTo(401);
        assertThat(report("learner", unknownId(), visit.events).status()).isEqualTo(404);
        assertThat(analysis("stranger", id(attempt)).status()).isEqualTo(404);
        reported(visit, visit.events);
        assertThat(analysis("stranger", id(attempt)).status()).isEqualTo(404);

        // Someone else sends the same id about their own attempt.
        var other = started("stranger", test, "READING");
        var copy = new Visit(id(other));
        copy.pick(section, question, "", "D");
        copy.events.getFirst().set("id", visit.events.getFirst().path("id"));
        assertThat(report("stranger", id(other), copy.events).status()).isEqualTo(200);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT payload #>> '{to,choices,0}' FROM analytics.attempt_event",
                                String.class))
                .isEqualTo("A");

        List<ObjectNode> wrong = new ArrayList<>();
        wrong.add(event(visit, section, question).put("type", "KEY_PRESS"));
        wrong.add(event(visit, section, question).put("type", "AUDIO_SEEK"));
        wrong.add(event(visit, section, unknownId()));
        wrong.add(event(visit, unknownId(), question));
        wrong.add(event(visit, section, question).put("schemaVersion", 2));
        wrong.add(event(visit, section, question).put("seq", -1));
        for (var event : wrong)
            assertThat(report("learner", id(attempt), List.of(event)).status())
                    .as(event.toString())
                    .isEqualTo(400);
        var good = event(visit, section, question);
        assertThat(report("learner", id(attempt), List.of(good, wrong.getFirst())).status())
                .isEqualTo(400);

        List<ObjectNode> many = new ArrayList<>();
        for (int i = 0; i < 101; i++) many.add(event(visit, section, question));
        assertThat(report("learner", id(attempt), many).status()).isEqualTo(400);
        List<ObjectNode> big = new ArrayList<>();
        for (int i = 0; i < 14; i++) {
            var draft = event(visit, section, question).put("type", "WRITING_DRAFT");
            ((ObjectNode) draft.path("payload")).put("text", "secret-essay".repeat(1_600));
            big.add(draft);
        }
        assertThat(report("learner", id(attempt), big).status()).isEqualTo(400);
        assertThat(report("learner", id(attempt), big.subList(0, 13)).status()).isEqualTo(200);
        assertThat(stored("attempt_event", "true")).isEqualTo(14);

        // A broken clock must not lose the event.
        var odd = event(visit, section, question).put("clientTs", "+900000-01-01T00:00:00Z");
        reported(visit, List.of(odd));
        assertThat(stored("attempt_event", "client_ts = received_at")).isEqualTo(1);
        assertThat(output).doesNotContain("secret-essay");
    }

    private static ObjectNode event(Visit visit, String section, String question) {
        visit.pick(section, question, "", "A");
        return visit.events.removeLast();
    }

    @Test
    void theSameBatchTwiceAtOnceIsStoredOnce() throws Exception {
        String test = reading();
        var attempt = started("learner", test, "READING");
        String section = parts(test, "READING").getFirst();
        var visit = new Visit(id(attempt));
        for (String question : questions(attempt)) visit.pick(section, question, "", "A");
        try (var threads = Executors.newFixedThreadPool(6)) {
            Callable<Reply> send = () -> report("learner", id(attempt), visit.events);
            for (var reply : threads.invokeAll(List.of(send, send, send, send, send, send)))
                assertThat(reply.get().status()).isEqualTo(200);
        }
        assertThat(stored("attempt_event", "true")).isEqualTo(10);
        assertThat(stored("attempt_analysis", "true")).isEqualTo(1);
    }

    @Test
    void eventsTwiceLateOrSwappedEndTheSame() {
        String test = published(vstep(TestKind.SKILL, Skill.WRITING));
        var attempt = started("learner", test, "WRITING");
        var id = UUID.fromString(id(attempt));
        AttemptSubmittedEvent submitted;
        try (var events = new CommittedEvents<>(context, AttemptSubmittedEvent.class)) {
            post("learner", id(attempt), "submit");
            submitted = events.all().getFirst();
        }
        ready(id(attempt));
        jdbc.update(
                "INSERT INTO practice.score_result (id, attempt_id, skill, scoring_policy, raw_score, max_score, scaled_score, scale, is_estimate, computed_at)"
                        + " VALUES (gen_random_uuid(), ?, 'WRITING', 'VSTEP_V1', 6.33, 10, 6.5, 'VSTEP_10', true, now())",
                id);
        jdbc.update("DELETE FROM analytics.attempt_analysis");
        jdbc.update("DELETE FROM analytics.question_signal");
        jdbc.update("DELETE FROM analytics.skill_progress");
        var graded = new AiGradingFinishedEvent(UUID.randomUUID(), id, true);
        for (var event : List.of(graded, submitted, submitted, graded))
            transaction.executeWithoutResult(status -> context.publishEvent(event));
        await().atMost(Duration.ofSeconds(20))
                .pollDelay(Duration.ofMillis(500))
                .untilAsserted(() -> {
                    assertThat(stored("skill_progress", "scaled_score = 6.5")).isEqualTo(1);
                    assertThat(
                                    jdbc.queryForObject(
                                            "SELECT count(*) FROM platform.event_publication WHERE listener_id LIKE '%analytics%' AND serialized_event LIKE ?",
                                            Integer.class, "%" + id + "%"))
                            .isZero();
                });
        assertThat(stored("skill_progress", "true")).isEqualTo(1);
        assertThat(stored("question_signal", "true")).isEqualTo(2);
        var writing = progress("exam=VSTEP&target=B2").at("/skills/0");
        assertThat(writing.path("skill").asString()).isEqualTo("WRITING");
        assertThat(writing.at("/points/0/score").asDouble()).isEqualTo(6.5);
        assertThat(writing.path("weak").isNull()).isTrue();
        assertThat(writing.path("sureRatio").isNull()).isTrue();
        assertThat(writing.at("/readiness/moreTests").asInt()).isEqualTo(2);
    }

    @Test
    void progressNeedsNewTests() {
        assertThat(progress("exam=VSTEP").path("skills").size()).isZero();
        String first = published(vstep(TestKind.SKILL, Skill.READING));
        take(first, "READING", 40);
        var one = progress("exam=VSTEP&target=B2").at("/skills/0");
        assertThat(one.at("/weak/status").asString()).isEqualTo("MISSING");
        assertThat(one.at("/weak/moreQuestions").asInt()).isEqualTo(6);
        assertThat(one.at("/readiness/status").asString()).isEqualTo("NEED_TESTS");
        assertThat(one.at("/readiness/moreTests").asInt()).isEqualTo(2);
        assertThat(one.path("sureRatio").asDouble()).isEqualTo(1);

        // The same test again shows on the chart and proves nothing.
        take(first, "READING", 40);
        var again = progress("exam=VSTEP&target=B2").at("/skills/0");
        assertThat(again.path("points").size()).isEqualTo(2);
        assertThat(again.at("/weak/total").asInt()).isEqualTo(10);
        assertThat(again.at("/readiness/moreTests").asInt()).isEqualTo(2);

        // One part of a test seen before spoils the whole skill, but not its other parts.
        String second = published(vstep(TestKind.SKILL, Skill.READING));
        take(second, "READING_PASSAGE_1", 3);
        take(second, "READING", 40);
        var spoiled = progress("exam=VSTEP&target=B2").at("/skills/0");
        assertThat(spoiled.path("points").size()).isEqualTo(3);
        assertThat(spoiled.at("/readiness/moreTests").asInt()).isEqualTo(2);
        assertThat(spoiled.at("/weak/status").asString()).isEqualTo("FOUND");
        assertThat(spoiled.at("/weak/partCode").asString()).isEqualTo("READING_PASSAGE_1");
        assertThat(spoiled.at("/weak/right").asInt()).isEqualTo(13);

        take(published(vstep(TestKind.SKILL, Skill.READING)), "READING", 40);
        take(published(vstep(TestKind.SKILL, Skill.READING)), "READING", 30);
        assertThat(progress("exam=VSTEP&target=B2").at("/skills/0/readiness/status").asString())
                .isEqualTo("READY");
        assertThat(progress("exam=VSTEP").at("/skills/0/readiness").isNull()).isTrue();
        assertThat(progress("exam=IELTS&target=6.5").path("exams").toString())
                .isEqualTo("[\"VSTEP\"]");
        assertThat(stored("user_baseline", "sample_size > 100 AND median_time_ms = 10000"))
                .isEqualTo(1);
        for (String wrong : List.of("exam=VSTEP&target=B9", "target=B2", "exam=TOEIC"))
            assertThat(api.send("GET", "/analytics/progress?" + wrong, "learner", null).status())
                    .isEqualTo(400);
        assertThat(
                        api.send("GET", "/analytics/progress?exam=VSTEP", "stranger", null)
                                .data()
                                .path("skills")
                                .size())
                .isZero();
    }

    @Test
    void bringsInAttemptsFromBefore() {
        String attempt = take(reading(), "READING", 7);
        started("learner", reading(), "READING");
        clearAnalytics();
        catchUp.run();
        catchUp.run();
        assertThat(stored("attempt_analysis", "true")).isEqualTo(1);
        var old = ready(attempt);
        assertThat(old.path("signals").size()).isEqualTo(10);
        assertThat(old.path("signals").valueStream().filter(s -> s.path("correct").asBoolean()))
                .hasSize(7);
        assertThat(old.path("signals").valueStream())
                .allMatch(signal -> signal.path("inferred").isNull());
        assertThat(progress("exam=VSTEP").at("/skills/0/weak/total").asInt()).isEqualTo(10);
    }

    @Test
    void passingByAsksOnlyOnce() {
        String attempt = take(reading(), "READING", 7);
        String path = "/analytics/attempts/" + attempt + "/confirmation";
        var skip = "{\"skipped\":true,\"answers\":[]}";
        assertThat(api.send("PUT", path, "learner", skip).data().path("confirmation").asString())
                .isEqualTo("SKIPPED");
        String question =
                analysis("learner", attempt).data().at("/signals/0/questionId").asString();
        confirm("learner", attempt, question, "UNSURE");
        assertThat(api.send("PUT", path, "learner", skip).data().path("confirmation").asString())
                .isEqualTo("CONFIRMED");
        assertThat(stored("skill_progress", "sure_ratio = 0.9")).isEqualTo(1);
    }
}
