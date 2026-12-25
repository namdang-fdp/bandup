package com.bandup.modules.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;
import com.bandup.modules.practice.event.AttemptSubmittedEvent;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Where learners start: a placement test or the scores of an earlier exam. */
class StartingPointTest extends PracticeApiTestBase {
    private static final LocalDate TODAY = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));

    @Autowired ApplicationEventPublisher context;
    @Autowired TransactionTemplate transaction;

    @BeforeEach
    void clearAnalytics() {
        for (String table :
                List.of(
                        "attempt_event",
                        "attempt_analysis",
                        "question_signal",
                        "user_baseline",
                        "skill_progress",
                        "reported_score")) jdbc.update("DELETE FROM analytics." + table);
    }

    private Reply report(String user, String exam, Object date, Object... scores) {
        var request =
                JSON.createObjectNode().put("exam", exam).put("takenOn", String.valueOf(date));
        var list = request.putArray("scores");
        for (int i = 0; i < scores.length; i += 2)
            list.addObject().put("skill", (String) scores[i]).put("score", (Double) scores[i + 1]);
        return api.send("POST", "/analytics/reported-scores", user, request.toString());
    }

    private JsonNode progress(String user, String query) {
        var reply = api.send("GET", "/analytics/progress?" + query, user, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    private static JsonNode skill(JsonNode progress, String skill) {
        return progress.path("skills")
                .valueStream()
                .filter(one -> one.path("skill").asString().equals(skill))
                .findFirst()
                .orElseThrow();
    }

    /** Submits with the first questions right and waits until it was looked at. */
    private void finish(JsonNode attempt, String test, int right) {
        List<ObjectNode> answers = new ArrayList<>();
        for (var section : content.key(UUID.fromString(test)).sections())
            for (var group : section.groups())
                for (var question : group.questions())
                    if (answers.size() < right)
                        answers.add(picks(question.id().toString(), question.answers().getFirst()));
        assertThat(save("learner", id(attempt), answers).status()).isEqualTo(200);
        assertThat(post("learner", id(attempt), "submit").status()).isEqualTo(200);
        await().atMost(Duration.ofSeconds(20))
                .pollInterval(Duration.ofMillis(50))
                .until(() ->
                        api.send("GET", "/analytics/attempts/" + id(attempt), "learner", null)
                                .data()
                                .path("status")
                                .asString()
                                .equals("READY"));
    }

    @Test
    void placingIsNoPractice() {
        String test = published(vstep(TestKind.PART, Skill.READING));
        choose("reviewer", "READING", test);
        var attempt = place("learner", "READING").data();
        finish(attempt, test, 6);
        // The same event again, as after a restart.
        var submitted =
                new AttemptSubmittedEvent(
                        UUID.fromString(id(attempt)),
                        UUID.fromString(userId("learner")),
                        "VSTEP",
                        "PLACEMENT",
                        jdbc.queryForObject(
                                        "SELECT submitted_at FROM practice.attempt",
                                        OffsetDateTime.class)
                                .toInstant());
        for (int i = 0; i < 2; i++)
            transaction.executeWithoutResult(status -> context.publishEvent(submitted));
        await().atMost(Duration.ofSeconds(20))
                .untilAsserted(() ->
                        assertThat(
                                        jdbc.queryForObject(
                                                "SELECT count(*) FROM platform.event_publication WHERE listener_id LIKE '%analytics%' AND serialized_event LIKE ?",
                                                Integer.class, "%" + submitted.attemptId() + "%"))
                                .isZero());
        assertThat(jdbc.queryForList("SELECT mode FROM analytics.skill_progress", String.class))
                .containsExactly("PLACEMENT");

        var reading = skill(progress("learner", "exam=VSTEP&target=B2"), "READING");
        assertThat(reading.at("/start/score").asDouble()).isEqualTo(6);
        assertThat(reading.at("/start/source").asString()).isEqualTo("PLACEMENT");
        assertThat(reading.at("/start/takenOn").asString()).isEqualTo(TODAY.toString());
        assertThat(reading.path("points").size()).isZero();
        assertThat(reading.path("weak").isNull()).isTrue();
        assertThat(reading.path("sureRatio").isNull()).isTrue();
        assertThat(reading.at("/readiness/moreTests").asInt()).isEqualTo(3);
        assertThat(progress("stranger", "exam=VSTEP").path("skills").size()).isZero();

        // They know the answers now, so practising the same paper proves nothing.
        finish(started("learner", test, "READING"), test, 10);
        var known = skill(progress("learner", "exam=VSTEP&target=B2"), "READING");
        assertThat(known.path("weak").isNull()).isTrue();

        String whole = published(vstep(TestKind.SKILL, Skill.READING));
        finish(started("learner", whole, "READING"), whole, 40);
        var practised = skill(progress("learner", "exam=VSTEP&target=B2"), "READING");
        assertThat(practised.path("points").size()).isEqualTo(1);
        assertThat(practised.at("/weak/total").asInt()).isEqualTo(10);
        assertThat(practised.at("/readiness/moreTests").asInt()).isEqualTo(2);
        assertThat(practised.at("/start/score").asDouble()).isEqualTo(6);

        // What the learner says last counts.
        report("learner", "VSTEP", TODAY.minusMonths(1), "READING", 7.5);
        var said = skill(progress("learner", "exam=VSTEP"), "READING").path("start");
        assertThat(said.path("score").asDouble()).isEqualTo(7.5);
        assertThat(said.path("source").asString()).isEqualTo("REPORTED");
    }

    @Test
    void keepsTheScaleOfTheExamAndEverythingSaidBefore() {
        assertThat(report("learner", "IELTS", TODAY, "LISTENING", 6.0, "SPEAKING", 5.5).status())
                .isEqualTo(201);
        var vstep = progress("learner", "exam=VSTEP&target=B2");
        assertThat(vstep.path("exams").toString()).isEqualTo("[\"IELTS\"]");
        var listening = skill(vstep, "LISTENING");
        assertThat(listening.at("/start/exam").asString()).isEqualTo("IELTS");
        assertThat(listening.at("/start/score").asDouble()).isEqualTo(6);
        assertThat(listening.path("points").size()).isZero();
        assertThat(skill(vstep, "SPEAKING").at("/start/score").asDouble()).isEqualTo(5.5);

        // A score of the exam itself wins, also over a later one of the other exam.
        report("learner", "VSTEP", TODAY.minusYears(1), "LISTENING", 4.5);
        report("learner", "IELTS", TODAY, "LISTENING", 6.5);
        var both = progress("learner", "exam=VSTEP");
        assertThat(skill(both, "LISTENING").at("/start/score").asDouble()).isEqualTo(4.5);
        // The second IELTS set left speaking out.
        assertThat(both.path("skills").size()).isEqualTo(1);
        assertThat(
                        skill(progress("learner", "exam=IELTS"), "LISTENING")
                                .at("/start/score")
                                .asDouble())
                .isEqualTo(6.5);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM analytics.reported_score", Integer.class))
                .isEqualTo(4);
        assertThat(progress("stranger", "exam=IELTS").path("skills").size()).isZero();
    }

    @Test
    void refusesScoresNoExamGives() {
        assertThat(report(null, "VSTEP", TODAY, "READING", 5.0).status()).isEqualTo(401);
        for (var refused :
                List.of(
                        report("learner", "VSTEP", TODAY, "READING", 10.5),
                        report("learner", "VSTEP", TODAY, "READING", -0.5),
                        report("learner", "VSTEP", TODAY, "READING", 5.3),
                        report("learner", "VSTEP", TODAY, "READING", 1e-300),
                        report("learner", "IELTS", TODAY, "READING", 9.5),
                        report("learner", "IELTS", TODAY, "READING", 0.5),
                        report("learner", "IELTS", TODAY, "READING", 6.0, "READING", 7.0),
                        report("learner", "IELTS", TODAY),
                        report("learner", "TOEIC", TODAY, "READING", 5.0),
                        report("learner", "VSTEP", TODAY.plusDays(1), "READING", 5.0),
                        report(
                                "learner",
                                "VSTEP",
                                TODAY.minusYears(2).minusDays(1),
                                "READING",
                                5.0),
                        report("learner", "VSTEP", null, "READING", 5.0)))
            assertThat(refused.status()).as(refused.body().toString()).isEqualTo(400);
        assertThat(progress("learner", "exam=VSTEP").path("skills").size()).isZero();
        assertThat(
                        report(
                                        "learner",
                                        "VSTEP",
                                        TODAY.minusYears(2),
                                        "READING",
                                        0.0,
                                        "WRITING",
                                        10.0)
                                .status())
                .isEqualTo(201);
        assertThat(report("learner", "IELTS", TODAY, "READING", 1.0, "WRITING", 9.0).status())
                .isEqualTo(201);
    }
}
