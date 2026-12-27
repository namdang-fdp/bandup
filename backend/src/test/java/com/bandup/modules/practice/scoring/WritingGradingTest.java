package com.bandup.modules.practice.scoring;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.CommittedEvents;
import com.bandup.infrastructure.ai.AiServer;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;
import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.practice.event.AiGradingFinishedEvent;
import com.bandup.modules.practice.scoring.job.GradingTimeoutJob;
import com.bandup.modules.practice.scoring.job.WritingGradingJob;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ConfigurableApplicationContext;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse.BodyHandlers;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.locks.LockSupport;

/** From the button to the score, with the real job server and a stand-in for ai-service. */
@ExtendWith(OutputCaptureExtension.class)
class WritingGradingTest extends PracticeApiTestBase {
    private static final String ESSAY = "Dear Lan, secret-essay-text is here.";

    @Autowired WritingGradingJob job;
    @Autowired PracticeApi practice;
    @Autowired ConfigurableApplicationContext context;
    @Autowired GradingTimeoutJob timeout;

    @BeforeEach
    void subscribe() {
        AI.reset();
        jdbc.update("DELETE FROM platform.event_publication");
        for (String table : List.of("feature_hold", "feature_usage", "subscription"))
            jdbc.update("DELETE FROM billing." + table);
        subscribe("learner");
    }

    /** Other tests delete users without knowing about profiles. */
    @AfterEach
    void forgetProfiles() {
        jdbc.update("DELETE FROM identity.learner_profile");
    }

    private void explainIn(String locale) {
        jdbc.update(
                "INSERT INTO identity.learner_profile (user_id, explanation_locale, timezone, created_at, updated_at) VALUES (?::uuid, ?, 'Asia/Ho_Chi_Minh', now(), now())",
                userId("learner"),
                locale);
    }

    private void subscribe(String user) {
        jdbc.update(
                "INSERT INTO billing.subscription (id, user_id, plan_id, status, source, starts_at, ends_at, created_at, updated_at)"
                        + " SELECT gen_random_uuid(), ?::uuid, id, 'ACTIVE', 'PAYMENT', now() - interval '1 day', now() + interval '20 days', now(), now()"
                        + " FROM billing.plan WHERE code = 'PRO'",
                userId(user));
    }

    private static Map<String, Object> grade(double... scores) {
        String[] codes = {"TASK", "ORGANISATION", "VOCABULARY", "GRAMMAR"};
        List<Object> criteria = new ArrayList<>();
        for (int i = 0; i < scores.length; i++)
            criteria.add(
                    Map.of(
                            "code",
                            codes[i % 4],
                            // ai-service writes decimals as text.
                            "score",
                            String.valueOf(scores[i]),
                            "comment",
                            "secret-comment"));
        return Map.of(
                "promptVersion",
                1,
                "criteria",
                criteria,
                "feedback",
                Map.of(
                        "summary",
                        "Khá tốt.",
                        "strengths",
                        List.of("Rõ ý."),
                        "corrections",
                        List.of(Map.of("quote", "is here", "replacement", "x", "explanation", "y")),
                        "phrases",
                        List.of(Map.of("phrase", "be fond of", "meaning", "thích")),
                        "ignored",
                        List.of("Dear Lan,")));
    }

    /** Takes the parts, writes the same text for each question unless it is null, and submits. */
    private JsonNode submitted(ObjectNode test, String prefix, String... texts) {
        var attempt = started("learner", published(test), prefix);
        var questions = questions(attempt);
        List<ObjectNode> answers = new ArrayList<>();
        for (int i = 0; i < texts.length; i++)
            if (texts[i] != null) answers.add(types(questions.get(i), texts[i]));
        if (!answers.isEmpty())
            assertThat(save("learner", id(attempt), answers).status()).isEqualTo(200);
        assertThat(post("learner", id(attempt), "submit").status()).isEqualTo(200);
        return attempt;
    }

    private Reply ask(String user, String attempt, String question) {
        return post(user, attempt, "answers/" + question + "/grading");
    }

    private JsonNode result(JsonNode attempt) {
        return read("learner", id(attempt), "/result").data();
    }

    private JsonNode grading(JsonNode attempt, int question) {
        return question(attempt, question).path("grading");
    }

    /** Null when the essay can be graded. */
    private String refusal(JsonNode attempt, int question) {
        return question(attempt, question).path("gradingRefusal").asString(null);
    }

    private JsonNode question(JsonNode attempt, int question) {
        return result(attempt)
                .path("sections")
                .valueStream()
                .flatMap(section -> section.path("groups").valueStream())
                .flatMap(group -> group.path("questions").valueStream())
                .toList()
                .get(question);
    }

    private JsonNode ended(JsonNode attempt, int question, String status) {
        await().atMost(Duration.ofSeconds(60))
                .pollInterval(Duration.ofMillis(100))
                .until(() -> grading(attempt, question).path("status").asString().equals(status));
        return grading(attempt, question);
    }

    /** Uses taken, held ones included. */
    private int used() {
        return jdbc.queryForObject(
                "SELECT coalesce(sum(used_count), 0) FROM billing.feature_usage", Integer.class);
    }

    private void awaitHolds(String... states) {
        await().atMost(Duration.ofSeconds(20))
                .pollInterval(Duration.ofMillis(100))
                .untilAsserted(() ->
                        assertThat(
                                        jdbc.queryForList(
                                                "SELECT status FROM billing.feature_hold",
                                                String.class))
                                .containsExactlyInAnyOrder(states));
    }

    private List<String> scores(JsonNode attempt) {
        return result(attempt)
                .path("scores")
                .valueStream()
                .map(score ->
                        (score.path("sectionId").isNull() ? "whole " : "part ")
                                + score.path("rawScore").asString()
                                + "/"
                                + score.path("maxScore").asString()
                                + " "
                                + score.path("scaledScore").asString("-"))
                .toList();
    }

    /** One held during the call is there every time; those of other requests come and go. */
    private int heldTransactions() {
        int fewest = Integer.MAX_VALUE;
        for (int i = 0; i < 20; i++) {
            fewest =
                    Math.min(
                            fewest,
                            jdbc.queryForObject(
                                    "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND state LIKE 'idle in transaction%'",
                                    Integer.class));
            LockSupport.parkNanos(Duration.ofMillis(25).toNanos());
        }
        return fewest;
    }

    private UUID gradingId() {
        return jdbc.queryForObject(
                "SELECT id FROM practice.ai_grading ORDER BY id DESC LIMIT 1", UUID.class);
    }

    @Test
    void bothEssaysAreGradedWithOneUseEach(CapturedOutput output) {
        explainIn("en");
        List<Integer> openTransactions = new ArrayList<>();
        AI.answer =
                call -> {
                    openTransactions.add(heldTransactions());
                    return AiServer.ok(
                            call.body().at("/input/task").asString().equals("WRITING_LETTER")
                                    ? grade(5.5, 5.5, 5.5, 5.5)
                                    : grade(7, 6.5, 6.5, 7));
                };
        var attempt = submitted(vstep(TestKind.SKILL, Skill.WRITING), "WRITING", ESSAY, ESSAY);
        var questions = questions(attempt);
        assertThat(grading(attempt, 0).isNull()).isTrue();

        var events = new CommittedEvents<>(context, AiGradingFinishedEvent.class);
        var asked = ask("learner", id(attempt), questions.get(0));
        assertThat(asked.status()).as(asked.body().toString()).isEqualTo(202);
        assertThat(asked.data().path("status").asString()).isEqualTo("QUEUED");
        assertThat(asked.data().path("feedback").isNull()).isTrue();
        assertThat(asked.data().path("criteria").size()).isZero();

        var first = ended(attempt, 0, "SUCCEEDED");
        assertThat(first.path("score").decimalValue()).isEqualByComparingTo("5.5");
        assertThat(first.path("maxScore").decimalValue()).isEqualByComparingTo("10");
        assertThat(first.path("criteria").size()).isEqualTo(4);
        assertThat(first.at("/feedback/summary").asString()).isEqualTo("Khá tốt.");
        assertThat(first.at("/feedback/upgrade").isNull()).isTrue();
        assertThat(first.at("/feedback/ignored").toString()).isEqualTo("[\"Dear Lan,\"]");
        // As stored before BAND-81.
        jdbc.update("UPDATE practice.ai_grading SET feedback = feedback - 'ignored'");
        assertThat(grading(attempt, 0).at("/feedback/ignored").toString()).isEqualTo("[]");
        // One essay is not the skill yet.
        assertThat(result(attempt).path("ungradedSkills").toString()).isEqualTo("[\"WRITING\"]");
        assertThat(result(attempt).path("status").asString()).isEqualTo("SUBMITTED");

        ask("learner", id(attempt), questions.get(1));
        ended(attempt, 1, "SUCCEEDED");
        // (5.5 + 2 x 6.75) / 3 = 6.333...
        assertThat(scores(attempt))
                .containsExactly("part 5.5/10.0 -", "part 6.75/10.0 -", "whole 6.33/10.0 6.5");
        assertThat(result(attempt).path("ungradedSkills").size()).isZero();
        assertThat(result(attempt).path("status").asString()).isEqualTo("GRADED");
        awaitHolds("COMMITTED", "COMMITTED");
        assertThat(used()).isEqualTo(2);

        var report = practice.attempt(UUID.fromString(id(attempt)));
        assertThat(report.scores())
                .singleElement()
                .satisfies(score -> {
                    assertThat(score.skill()).isEqualTo("WRITING");
                    assertThat(score.scaledScore()).isEqualByComparingTo("6.5");
                });
        assertThat(events.all())
                .hasSize(2)
                .allSatisfy(event -> assertThat(event.attemptId()).isEqualTo(report.id()))
                .allMatch(AiGradingFinishedEvent::succeeded);
        events.close();

        assertThat(openTransactions).containsExactly(0, 0);
        var sent = AI.calls.getFirst().body();
        assertThat(sent.at("/input/essay").asString()).isEqualTo(ESSAY);
        assertThat(sent.at("/input/prompt").asString()).contains("Shared text", "Question 1");
        assertThat(sent.at("/input/language").asString()).isEqualTo("en");
        assertThat(
                        jdbc.queryForMap(
                                "SELECT rubric_code, model, prompt_version, language FROM practice.ai_grading LIMIT 1"))
                .containsEntry("rubric_code", "VSTEP_WRITING_V1")
                .containsEntry("model", "foundry:gpt-5.4-mini")
                .containsEntry("prompt_version", 1)
                .containsEntry("language", "en");
        assertThat(output.getAll()).doesNotContain("secret-essay-text", "secret-comment");
    }

    @Test
    void twoEssaysFinishingTogetherGiveOneSkillScore() {
        var together = new CyclicBarrier(2);
        AI.answer =
                call -> {
                    try {
                        together.await(30, TimeUnit.SECONDS);
                    } catch (Exception e) {
                        return AiServer.error(500, "NOT_TOGETHER");
                    }
                    return AiServer.ok(grade(6, 6, 6, 6));
                };
        var attempt = submitted(vstep(TestKind.SKILL, Skill.WRITING), "WRITING", ESSAY, ESSAY);
        for (String question : questions(attempt)) ask("learner", id(attempt), question);
        ended(attempt, 0, "SUCCEEDED");
        ended(attempt, 1, "SUCCEEDED");
        assertThat(AI.calls).hasSize(2);
        assertThat(scores(attempt))
                .containsExactly("part 6.0/10.0 -", "part 6.0/10.0 -", "whole 6.0/10.0 6.0");
        assertThat(result(attempt).path("status").asString()).isEqualTo("GRADED");
    }

    @Test
    void retriesTakeOneUseAndARepeatedJobChangesNothing() {
        var calls = new AtomicInteger();
        AI.answer =
                call -> {
                    int count = calls.incrementAndGet();
                    // Changed between two tries, which must not change the request.
                    if (count == 1) explainIn("en");
                    return count < 3
                            ? AiServer.error(503, "AI_UNAVAILABLE")
                            : AiServer.ok(grade(6, 6, 6, 6));
                };
        var attempt = submitted(vstep(TestKind.PART, Skill.WRITING), "WRITING", ESSAY);
        ask("learner", id(attempt), questions(attempt).getFirst());
        ended(attempt, 0, "SUCCEEDED");
        awaitHolds("COMMITTED");
        assertThat(AI.calls).hasSize(3);
        // The same request id every time, so ai-service never grades twice.
        assertThat(AI.calls.stream().map(AiServer.Call::body).distinct()).hasSize(1);

        var before = result(attempt);
        job.run(gradingId());
        timeout.end();
        assertThat(AI.calls).hasSize(3);
        assertThat(result(attempt)).isEqualTo(before);
        assertThat(used()).isEqualTo(1);
        // One part alone has no place on the exam's scale.
        assertThat(scores(attempt)).containsExactly("part 6.0/10.0 -", "whole 6.0/10.0 -");
        assertThat(before.path("status").asString()).isEqualTo("GRADED");
    }

    @Test
    void aRefusalOrABrokenGradeGivesTheUseBack() {
        var attempt = submitted(vstep(TestKind.SKILL, Skill.WRITING), "WRITING", ESSAY, ESSAY);
        var questions = questions(attempt);
        AI.answer =
                call ->
                        call.body().at("/input/task").asString().equals("WRITING_LETTER")
                                ? AiServer.error(422, "AI_FAILED")
                                : AiServer.ok(grade(6, 6, 6, 6.3));
        ask("learner", id(attempt), questions.get(0));
        ask("learner", id(attempt), questions.get(1));
        assertThat(ended(attempt, 0, "FAILED").path("score").isNull()).isTrue();
        assertThat(ended(attempt, 1, "FAILED").path("criteria").size()).isZero();
        awaitHolds("RELEASED", "RELEASED");
        assertThat(used()).isZero();
        assertThat(AI.calls).hasSize(2);
        assertThat(scores(attempt)).isEmpty();
        assertThat(jdbc.queryForList("SELECT error FROM practice.ai_grading", String.class))
                .containsExactlyInAnyOrder("AI_FAILED", "INVALID_GRADE");

        AI.answer = call -> AiServer.ok(grade(6, 6, 6, 6));
        assertThat(ask("learner", id(attempt), questions.get(0)).data().path("status").asString())
                .isEqualTo("QUEUED");
        ended(attempt, 0, "SUCCEEDED");
        assertThat(used()).isEqualTo(1);
    }

    @Test
    void aHangingGradingEndsAndItsLateResultIsIgnored() {
        var attempt = submitted(vstep(TestKind.PART, Skill.WRITING), "WRITING", ESSAY);
        AI.answer =
                call -> {
                    jdbc.update(
                            "UPDATE practice.ai_grading SET requested_at = now() - interval '3 hours'");
                    timeout.end();
                    return AiServer.ok(grade(9, 9, 9, 9));
                };
        ask("learner", id(attempt), questions(attempt).getFirst());
        timeout.end();
        assertThat(grading(attempt, 0).path("status").asString()).isEqualTo("QUEUED");
        ended(attempt, 0, "FAILED");
        awaitHolds("RELEASED");
        await().atMost(Duration.ofSeconds(20))
                .until(() ->
                        jdbc.queryForObject(
                                        "SELECT count(*) FROM platform.jobrunr_jobs WHERE state = 'SUCCEEDED' AND jobasjson LIKE ?",
                                        Integer.class,
                                        "%" + gradingId() + "%")
                                == 1);
        assertThat(grading(attempt, 0).path("status").asString()).isEqualTo("FAILED");
        assertThat(scores(attempt)).isEmpty();
        assertThat(used()).isZero();
    }

    @Test
    void manyClicksAreOneRequest() throws Exception {
        AI.answer = call -> AiServer.ok(grade(6, 6, 6, 6));
        var attempt = submitted(vstep(TestKind.PART, Skill.WRITING), "WRITING", ESSAY);
        String question = questions(attempt).getFirst();
        List<Callable<Reply>> clicks = new ArrayList<>();
        for (int i = 0; i < 8; i++) clicks.add(() -> ask("learner", id(attempt), question));
        try (var pool = Executors.newFixedThreadPool(8)) {
            for (var click : pool.invokeAll(clicks))
                assertThat(click.get().status()).isEqualTo(202);
        }
        ended(attempt, 0, "SUCCEEDED");
        awaitHolds("COMMITTED");
        assertThat(rows("ai_grading")).isEqualTo(1);
        assertThat(used()).isEqualTo(1);
        assertThat(ask("learner", id(attempt), question).data()).isEqualTo(grading(attempt, 0));
        assertThat(AI.calls).hasSize(1);
    }

    @Test
    void aBlankEssayCountsAsZeroAndCostsNothing() {
        AI.answer = call -> AiServer.ok(grade(6, 6, 6, 6));
        var attempt = submitted(vstep(TestKind.SKILL, Skill.WRITING), "WRITING", " ...! ", ESSAY);
        var questions = questions(attempt);
        assertThat(ask("learner", id(attempt), questions.get(0)).error())
                .isEqualTo("WRITING_EMPTY");
        assertThat(refusal(attempt, 0)).isEqualTo("WRITING_EMPTY");
        assertThat(refusal(attempt, 1)).isNull();
        ask("learner", id(attempt), questions.get(1));
        ended(attempt, 1, "SUCCEEDED");
        // (0 + 2 x 6) / 3
        assertThat(scores(attempt))
                .contains("part 0.0/10.0 -", "part 6.0/10.0 -", "whole 4.0/10.0 4.0");
        assertThat(result(attempt).path("status").asString()).isEqualTo("GRADED");
        assertThat(used()).isEqualTo(1);
    }

    @Test
    void aReportWithoutItsPictureKeepsTheAttemptOpen() {
        AI.answer = call -> AiServer.ok(grade(6, 7, 6, 7));
        var attempt = submitted(ielts(TestKind.SKILL, Skill.WRITING), "WRITING", ESSAY, ESSAY);
        var questions = questions(attempt);
        assertThat(ask("learner", id(attempt), questions.get(0)).error())
                .isEqualTo("GRADING_NOT_SUPPORTED");
        assertThat(refusal(attempt, 0)).isEqualTo("GRADING_NOT_SUPPORTED");
        assertThat(refusal(attempt, 1)).isNull();
        ask("learner", id(attempt), questions.get(1));
        assertThat(ended(attempt, 1, "SUCCEEDED").path("maxScore").asInt()).isEqualTo(9);
        assertThat(scores(attempt)).containsExactly("part 6.5/9.0 -");
        assertThat(result(attempt).path("status").asString()).isEqualTo("SUBMITTED");
        assertThat(result(attempt).path("ungradedSkills").toString()).isEqualTo("[\"WRITING\"]");
    }

    @Test
    void ieltsAcademicTaskOneIsGradedWithItsPicture() throws Exception {
        AI.answer = call -> AiServer.ok(grade(6, 6, 6, 6));
        var test = ielts(TestKind.SKILL, Skill.WRITING);
        attach(
                test.path("sections").get(0).path("groups").get(0),
                "IMAGE",
                upload("reviewer", "IMAGE", "image/png", "pixels"));
        var attempt = submitted(test, "WRITING", ESSAY, ESSAY);
        var questions = questions(attempt);
        assertThat(refusal(attempt, 0)).isNull();
        ask("learner", id(attempt), questions.get(0));
        ended(attempt, 0, "SUCCEEDED");
        var input = AI.calls.getFirst().body().path("input");
        assertThat(input.path("task").asString()).isEqualTo("WRITING_TASK1_ACADEMIC");
        assertThat(input.path("pictureUrls")).hasSize(1);
        try (var http = HttpClient.newHttpClient()) {
            var link = URI.create(input.path("pictureUrls").get(0).asString());
            var picture = http.send(HttpRequest.newBuilder(link).build(), BodyHandlers.ofString());
            assertThat(picture.body()).isEqualTo("pixels");
        }

        ask("learner", id(attempt), questions.get(1));
        ended(attempt, 1, "SUCCEEDED");
        assertThat(AI.calls.getLast().body().path("input").has("pictureUrls")).isFalse();
        assertThat(scores(attempt)).contains("whole 6.0/9.0 6.0");
        assertThat(result(attempt).path("status").asString()).isEqualTo("GRADED");
        assertThat(used()).isEqualTo(2);
    }

    @Test
    void refusalsTakeNoUse() {
        String test = published(vstep(TestKind.SKILL, Skill.WRITING));
        var open = started("learner", test, "WRITING");
        String question = questions(open).getFirst();
        assertThat(ask("learner", id(open), question).error()).isEqualTo("ATTEMPT_NOT_SUBMITTED");
        post("learner", id(open), "abandon");
        assertThat(ask("learner", id(open), question).error()).isEqualTo("ATTEMPT_NOT_SUBMITTED");

        var done = submitted(vstep(TestKind.PART, Skill.WRITING), "WRITING", ESSAY);
        question = questions(done).getFirst();
        grant("boss", "ADMIN");
        for (String user : List.of("stranger", "reviewer", "boss"))
            assertThat(ask(user, id(done), question).status()).isEqualTo(404);
        assertThat(ask(null, id(done), question).status()).isEqualTo(401);
        assertThat(ask("learner", id(done), unknownId()).status()).isEqualTo(404);
        assertThat(ask("learner", id(done), questions(open).get(1)).status()).isEqualTo(404);

        var reading = submitted(vstep(TestKind.PART, Skill.READING), "READING");
        assertThat(ask("learner", id(reading), questions(reading).getFirst()).error())
                .isEqualTo("GRADING_NOT_SUPPORTED");
        assertThat(refusal(reading, 0)).isNull();

        jdbc.update("DELETE FROM billing.subscription");
        assertThat(ask("learner", id(done), question).error()).isEqualTo("FREE_AI_NOT_CLAIMED");
        assertThat(rows("ai_grading")).isZero();
        assertThat(grading(done, 0).isNull()).isTrue();
        assertThat(used()).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM billing.feature_hold", Integer.class))
                .isZero();
        assertThat(AI.calls).isEmpty();
    }

    @Test
    void switchingOffStopsNewWorkButNotWhatWasAccepted() {
        var go = new CountDownLatch(1);
        AI.answer =
                call -> {
                    try {
                        go.await(20, TimeUnit.SECONDS);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                    return AiServer.ok(grade(6, 6, 6, 6));
                };
        var attempt = submitted(vstep(TestKind.SKILL, Skill.WRITING), "WRITING", ESSAY, ESSAY);
        var questions = questions(attempt);
        assertThat(ask("learner", id(attempt), questions.get(0)).status()).isEqualTo(202);
        level("WRITING_GRADING", "CHOSEN");
        assertThat(ask("learner", id(attempt), questions.get(1)).error())
                .isEqualTo("GRADING_UNAVAILABLE");
        assertThat(refusal(attempt, 1)).isEqualTo("GRADING_UNAVAILABLE");
        go.countDown();
        ended(attempt, 0, "SUCCEEDED");
        awaitHolds("COMMITTED");
        choose("WRITING_GRADING", "learner");
        assertThat(ask("learner", id(attempt), questions.get(1)).status()).isEqualTo(202);
        level("AI", "OFF");
        ended(attempt, 1, "SUCCEEDED");
        assertThat(used()).isEqualTo(2);
    }
}
