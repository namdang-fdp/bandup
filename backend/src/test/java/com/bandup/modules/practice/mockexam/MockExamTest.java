package com.bandup.modules.practice.mockexam;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.mockexam.job.MockExamClockJob;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;

/** The clock, handing in, and the recordings of a mock exam. */
class MockExamTest extends MockExamTestBase {
    @Autowired MockExamClockJob clock;

    private static Instant time(JsonNode state, String field) {
        return Instant.parse(state.path(field).asString());
    }

    @Test
    void theLobbyTellsWhatWaits() {
        String test = fullTest();
        var lobby = api.send("GET", EXAMS + "/tests/" + test, "learner", null).data();
        assertThat(lobby.path("papers").valueStream())
                .map(paper ->
                        "%s %d %d/%d"
                                .formatted(
                                        paper.path("skill").asString(),
                                        paper.path("seconds").asInt(),
                                        paper.path("parts").asInt(),
                                        paper.path("questions").asInt()))
                .containsExactly(
                        "LISTENING 2400 3/35",
                        "READING 3600 4/40",
                        "WRITING 3600 2/2",
                        "SPEAKING 720 3/" + questionsOfSpeaking(lobby));
        assertThat(lobby.path("takenBefore").asBoolean()).isFalse();

        var ielts =
                api.send(
                                "GET",
                                EXAMS
                                        + "/tests/"
                                        + published(ielts(TestKind.FULL, Skill.LISTENING)),
                                "learner",
                                null)
                        .data();
        assertThat(ielts.path("papers").valueStream())
                .map(paper -> paper.path("seconds").asInt())
                .containsExactly(1920, 3600, 3600, 840);

        String skill = published(vstep(TestKind.SKILL, Skill.READING));
        assertThat(api.send("GET", EXAMS + "/tests/" + skill, "learner", null).error())
                .isEqualTo("TEST_NOT_FULL");
        assertThat(begin("learner", skill).error()).isEqualTo("TEST_NOT_FULL");
        String old = stored(vstep(TestKind.FULL, Skill.LISTENING), "ARCHIVED");
        assertThat(begin("learner", old).error()).isEqualTo("TEST_NOT_OPEN");
        String draft = stored(vstep(TestKind.FULL, Skill.LISTENING), "DRAFT");
        assertThat(begin("learner", draft).status()).isEqualTo(404);
        assertThat(begin(null, test).status()).isEqualTo(401);

        var exam = begun("learner", test);
        handIn("learner", exam, "LISTENING");
        assertThat(
                        api.send("GET", EXAMS + "/tests/" + test, "learner", null)
                                .data()
                                .path("takenBefore")
                                .asBoolean())
                .as("not before the papers are handed in")
                .isFalse();
        act("learner", exam, "continue");
        handIn("learner", exam, "READING");
        act("learner", exam, "continue");
        handIn("learner", exam, "WRITING");
        assertThat(
                        api.send("GET", EXAMS + "/tests/" + test, "learner", null)
                                .data()
                                .path("takenBefore")
                                .asBoolean())
                .isTrue();
    }

    private static int questionsOfSpeaking(JsonNode lobby) {
        return lobby.path("papers").get(3).path("questions").asInt();
    }

    @Test
    void goesThroughThePapersInOrderWithBreaks() {
        String exam = begun("learner", fullTest());
        var first = state(exam);
        assertThat(place(exam)).isEqualTo("SECTION LISTENING");
        assertThat(Duration.between(time(first, "startsAt"), time(first, "deadlineAt")))
                .isEqualTo(Duration.ofMinutes(40));
        assertThat(time(first, "serverNow"))
                .isCloseTo(Instant.now(), within(5, ChronoUnit.SECONDS));
        assertThat(first.path("sections")).hasSize(3);

        assertThat(handIn("learner", exam, "READING").error()).isEqualTo("EXAM_PART_CLOSED");
        var pause = handIn("learner", exam, "LISTENING").data();
        assertThat(place(exam)).isEqualTo("BREAK READING");
        assertThat(Duration.between(time(pause, "serverNow"), time(pause, "startsAt")))
                .isEqualTo(Duration.ofSeconds(60));
        for (var refused :
                List.of(look("learner", exam, "/paper"), handIn("learner", exam, "READING")))
            assertThat(refused.error()).isEqualTo("EXAM_ON_BREAK");
        // The second click on the first paper closes nothing else.
        assertThat(handIn("learner", exam, "LISTENING").status()).isEqualTo(200);
        assertThat(place(exam)).isEqualTo("BREAK READING");

        var early = act("learner", exam, "continue").data();
        assertThat(Duration.between(time(early, "serverNow"), time(early, "deadlineAt")))
                .isEqualTo(Duration.ofMinutes(60));
        var again = act("learner", exam, "continue").data();
        assertThat(again.path("deadlineAt")).isEqualTo(early.path("deadlineAt"));
        assertThat(place(exam)).isEqualTo("SECTION READING");

        handIn("learner", exam, "READING");
        pass(exam, 61);
        assertThat(place(exam)).as("the break ends by itself").isEqualTo("SECTION WRITING");
        handIn("learner", exam, "WRITING");
        assertThat(place(exam)).isEqualTo("SUBMITTED");
        assertThat(submitted).hasSize(1);
        assertThat(look("learner", exam, "/paper").error()).isEqualTo("EXAM_CLOSED");
        assertThat(api.send("GET", EXAMS + "/current", "learner", null).body().has("data"))
                .isFalse();
        // The usual result shows the three papers.
        var result = read("learner", exam, "/result").data();
        assertThat(result.path("sections")).hasSize(9);
        assertThat(result.path("ungradedSkills").toString()).isEqualTo("[]");
    }

    @Test
    void keepsAnswersOverAReloadAndTakesOnlyThoseOfTheOpenPaper() {
        String exam = begun("learner", fullTest());
        var listening = questions(state(exam));
        assertThat(keep(exam, picks(listening.getFirst(), "B")).status()).isEqualTo(200);
        var saved = state(exam).path("sections").get(0).path("answers").get(0);
        assertThat(saved.path("choices").toString()).isEqualTo("[\"B\"]");
        assertThat(id(api.send("GET", EXAMS + "/current", "learner", null).data())).isEqualTo(exam);

        handIn("learner", exam, "LISTENING", picks(listening.get(1), "B"));
        act("learner", exam, "continue");
        for (var late :
                List.of(
                        keep(exam, picks(listening.getFirst(), "A")),
                        handIn("learner", exam, "READING", picks(listening.getFirst(), "A"))))
            assertThat(late.status()).isEqualTo(400);
        assertThat(place(exam)).as("a refused hand-in closes nothing").isEqualTo("SECTION READING");
        handIn("learner", exam, "READING");
        act("learner", exam, "continue");
        handIn("learner", exam, "WRITING");
        var scores = read("learner", exam, "/result").data().path("scores");
        assertThat(
                        scores.valueStream()
                                .filter(score -> score.path("sectionId").isNull())
                                .map(score ->
                                        score.path("skill").asString()
                                                + " "
                                                + score.path("rawScore").asInt()))
                // Two blank essays earn zero: there is nothing AI could look at.
                .containsExactly("LISTENING 2", "READING 0", "WRITING 0");
    }

    @Test
    void takesLastAnswersOnlyWithTheHandInAndOnlyForFiveSeconds() {
        String test = fullTest();
        String exam = begun("learner", test);
        var question = questions(state(exam)).getFirst();
        pass(exam, 40 * 60 + 2);
        assertThat(keep(exam, picks(question, "B")).error()).isEqualTo("EXAM_TIME_UP");
        var closed = handIn("learner", exam, "LISTENING", picks(question, "B")).data();
        assertThat(Duration.between(time(closed, "serverNow"), time(closed, "startsAt")))
                .as("the break counts from the deadline")
                .isLessThan(Duration.ofSeconds(59));
        assertThat(answered(exam)).isEqualTo(1);

        act("learner", exam, "abandon");
        exam = begun("learner", test);
        question = questions(state(exam)).getFirst();
        pass(exam, 40 * 60 + 6);
        var late = handIn("learner", exam, "LISTENING", picks(question, "B"));
        assertThat(late.status()).isEqualTo(200);
        assertThat(late.data().path("stage").asString()).isEqualTo("BREAK");
        assertThat(answered(exam)).as("too late").isZero();
    }

    private int answered(String exam) {
        return jdbc.queryForObject(
                "SELECT count(a.response) FROM practice.answer a"
                        + " JOIN practice.attempt_section s ON s.id = a.attempt_section_id"
                        + " WHERE s.attempt_id = ?::uuid",
                Integer.class,
                exam);
    }

    @Test
    void theJobHandsInWhatWasLeftBehind() {
        String exam = begun("learner", fullTest());
        keep(exam, picks(questions(state(exam)).getFirst(), "B"));
        clock.run();
        assertThat(place(exam)).isEqualTo("SECTION LISTENING");
        pass(exam, 40 * 60 + 6);
        clock.run();
        assertThat(place(exam)).isEqualTo("BREAK READING");

        // Closed for hours: 40 + 1 + 60 + 1 + 60 minutes are long over.
        var deadline = time(state(exam), "deadlineAt");
        pass(exam, 5 * 3600);
        assertThat(submitted).isEmpty();
        clock.run();
        clock.run();
        assertThat(place(exam)).isEqualTo("SUBMITTED");
        assertThat(submitted).hasSize(1);
        assertThat(submitted.getFirst().mode()).isEqualTo("MOCK_EXAM");
        var ended = deadline.minusSeconds(5 * 3600).plus(Duration.ofMinutes(61));
        assertThat(submitted.getFirst().submittedAt()).isEqualTo(ended);
        assertThat(time(state(exam), "submittedAt")).isEqualTo(ended);
        assertThat(answered(exam)).isEqualTo(1);
    }

    @Test
    void handingInWhileTheJobRunsMakesOneResult() throws Exception {
        for (int round = 0; round < 3; round++) {
            submitted.clear();
            String exam = begun("learner" + round, fullTest());
            String user = "learner" + round;
            for (String skill : List.of("LISTENING", "READING")) {
                handIn(user, exam, skill);
                act(user, exam, "continue");
            }
            // Within the seconds in which both may close it.
            pass(exam, 60 * 60 + 4.9);
            List<Callable<Integer>> calls =
                    new ArrayList<>(
                            Collections.nCopies(6, () -> handIn(user, exam, "WRITING").status()));
            calls.addAll(
                    Collections.nCopies(
                            2,
                            () -> {
                                for (int i = 0; i < 5; i++) clock.run();
                                return 200;
                            }));
            assertThat(together(calls)).containsOnly(200);
            assertThat(submitted).hasSize(1);
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT count(*) FROM practice.score_result"
                                            + " WHERE attempt_id = ?::uuid AND attempt_section_id IS NULL",
                                    Integer.class,
                                    exam))
                    .isEqualTo(3);
        }
    }

    @Test
    void oneExamAtATimeAndOnlyForItsLearner() throws Exception {
        String test = fullTest();
        String other = fullTest();
        var replies = together(Collections.nCopies(3, () -> begin("learner", test).status()));
        assertThat(replies).containsOnlyOnce(201).containsOnly(201, 409);
        String exam = id(api.send("GET", EXAMS + "/current", "learner", null).data());
        assertThat(begin("learner", other).error()).isEqualTo("EXAM_ALREADY_RUNNING");
        // Another test can still be practised.
        assertThat(start("learner", other, parts(other, "READING"), null).status()).isEqualTo(201);

        for (String user : List.of("stranger", "reviewer")) {
            assertThat(look(user, exam, "").status()).isEqualTo(404);
            assertThat(look(user, exam, "/paper").status()).isEqualTo(404);
            assertThat(handIn(user, exam, "LISTENING").status()).isEqualTo(404);
            for (String step : List.of("continue", "abandon", "audio/" + unknownId()))
                assertThat(act(user, exam, step).status()).isEqualTo(404);
        }
        assertThat(look(null, exam, "").status()).isEqualTo(401);

        // The usual routes give no way around the clock.
        assertThat(read("learner", exam, "/paper").error()).isEqualTo("EXAM_RUNNING");
        assertThat(read("learner", exam, "/result").error()).isEqualTo("ATTEMPT_NOT_SUBMITTED");
        assertThat(post("learner", exam, "submit").error()).isEqualTo("EXAM_RUNNING");
        assertThat(post("learner", exam, "abandon").error()).isEqualTo("EXAM_RUNNING");
        var answer = picks(questions(state(exam)).getFirst(), "B");
        assertThat(save("learner", exam, List.of(answer)).error()).isEqualTo("EXAM_RUNNING");
        // And a usual attempt is no exam.
        String attempt = id(started("learner", other, "WRITING"));
        assertThat(look("learner", attempt, "").status()).isEqualTo(404);

        assertThat(act("learner", exam, "abandon").data().path("stage").asString())
                .isEqualTo("ABANDONED");
        assertThat(act("learner", exam, "abandon").status()).isEqualTo(200);
        assertThat(handIn("learner", exam, "LISTENING").error()).isEqualTo("EXAM_CLOSED");
        assertThat(submitted).isEmpty();
        assertThat(begin("learner", other).status()).isEqualTo(201);
    }

    @Test
    void whoIsInAnExamFinishesAfterItWasSwitchedOff() {
        String test = fullTest();
        String exam = begun("learner", test);
        level("MOCK_EXAM", "OFF");
        assertThat(begin("other", test).error()).isEqualTo("FEATURE_CLOSED");
        through(exam);
        assertThat(look("learner", exam, "/result").status()).isEqualTo(200);
        assertThat(begin("learner", test).error()).isEqualTo("FEATURE_CLOSED");

        level("MOCK_EXAM", "CHOSEN");
        choose("MOCK_EXAM", "other");
        assertThat(begin("learner", test).error()).isEqualTo("FEATURE_CLOSED");
        begun("other", test);
    }

    @Test
    void anExamNobodyCameBackToDoesNotBlockTheNextOne() {
        String test = fullTest();
        String exam = begun("learner", test);
        pass(exam, 10 * 3600);
        assertThat(begin("learner", test).status()).isEqualTo(201);
        assertThat(place(exam)).isEqualTo("SUBMITTED");
    }

    @Test
    void everyRecordingStartsOnce() throws Exception {
        String exam = begun("learner", fullTestWithMedia());
        var paper = look("learner", exam, "/paper").data();
        assertThat(paper.toString()).doesNotContain("AUDIO", "http", "transcript");
        var ids =
                paper.path("recordings")
                        .valueStream()
                        .map(one -> one.path("mediaId").asString())
                        .toList();
        assertThat(ids).hasSize(3);
        assertThat(paper.at("/recordings/0/startedAt").isNull()).isTrue();

        assertThat(act("learner", exam, "audio/" + ids.get(1)).error()).isEqualTo("AUDIO_NOT_YET");
        assertThat(act("learner", exam, "audio/" + unknownId()).status()).isEqualTo(404);
        List<JsonNode> plays = together(Collections.nCopies(4, () -> play(exam, ids.getFirst())));
        var began = plays.getFirst().path("startedAt");
        assertThat(plays).allMatch(one -> one.path("startedAt").equals(began));
        assertThat(plays.getFirst().path("url").asString()).startsWith("http");
        assertThat(look("learner", exam, "/paper").data().at("/recordings/0/startedAt"))
                .isEqualTo(began);

        play(exam, ids.get(1));
        assertThat(act("learner", exam, "audio/" + ids.getFirst()).error())
                .isEqualTo("AUDIO_PASSED");
        pass(exam, 40 * 60 + 1);
        assertThat(act("learner", exam, "audio/" + ids.get(2)).error()).isEqualTo("EXAM_TIME_UP");
        handIn("learner", exam, "LISTENING");
        assertThat(act("learner", exam, "audio/" + ids.get(1)).error()).isEqualTo("EXAM_ON_BREAK");
        act("learner", exam, "continue");
        assertThat(act("learner", exam, "audio/" + ids.get(1)).status()).isEqualTo(404);
    }

    private JsonNode play(String exam, String media) {
        var reply = act("learner", exam, "audio/" + media);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }
}
