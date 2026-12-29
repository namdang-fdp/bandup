package com.bandup.modules.practice.mockexam;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.ai.AiServer;
import com.bandup.modules.practice.mockexam.service.ExamSpeakingService;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;

/** The speaking part of a mock exam, its use of the plan, and the overall score. */
class ExamSpeakingTest extends MockExamTestBase {
    private static final String SPEAKING_USES =
            "SELECT coalesce(sum(used_count), 0)::int FROM billing.feature_usage"
                    + " WHERE feature_code = 'AI_SPEAKING_LIVE'";

    @Autowired ExamSpeakingService speaking;

    /** An exam whose papers are handed in, without an answer. */
    private String handedIn() {
        String exam = begun("learner", fullTest());
        through(exam);
        return exam;
    }

    private Reply room(String user, String exam) {
        return api.send("POST", EXAMS + "/" + exam + "/speaking", user, "{}");
    }

    private String opened(String exam) {
        var reply = room("learner", exam);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        assertThat(reply.data().path("state").asString()).isEqualTo("OPEN");
        return reply.data().path("sessionId").asString();
    }

    /** Opens the room, says something unless there is no text, and leaves for this reason. */
    private String talked(String exam, String text, String reason) {
        String session = opened(exam);
        entered(session);
        if (text != null) said(session, 2, text);
        assertThat(end(session, reason).status()).isEqualTo(200);
        return session;
    }

    private JsonNode result(String exam) {
        var reply = look("learner", exam, "/result");
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    private String speakingState(String exam) {
        return state(exam).at("/speaking/state").asString();
    }

    private void awaitState(String exam, String wanted) {
        await().atMost(Duration.ofSeconds(30)).until(() -> speakingState(exam).equals(wanted));
    }

    private void awaitUse(String session, String wanted) {
        await().atMost(Duration.ofSeconds(30)).until(() -> use(session).startsWith(wanted));
    }

    private int uses() {
        return jdbc.queryForObject(SPEAKING_USES, Integer.class);
    }

    private static Map<String, Object> essay(String score) {
        List<Object> criteria = new ArrayList<>();
        for (String code : List.of("TASK", "ORGANISATION", "VOCABULARY", "GRAMMAR"))
            criteria.add(Map.of("code", code, "score", score, "comment", "Ổn"));
        return Map.of(
                "promptVersion",
                1,
                "criteria",
                criteria,
                "feedback",
                Map.of(
                        "summary", "Khá tốt.",
                        "strengths", List.of(),
                        "corrections", List.of(),
                        "phrases", List.of(),
                        "ignored", List.of()));
    }

    /** The right answer of every question in this paper, taken from the key. */
    private List<ObjectNode> rightAnswers(String test, String exam) {
        var open = questions(state(exam));
        return content.key(UUID.fromString(test)).sections().stream()
                .flatMap(section -> section.groups().stream())
                .flatMap(group -> group.questions().stream())
                .filter(question -> open.contains(question.id().toString()))
                .map(question ->
                        question.shape().equals("TEXT")
                                ? types(question.id().toString(), question.answers().getFirst())
                                : picks(
                                        question.id().toString(),
                                        question.answers().toArray(String[]::new)))
                .toList();
    }

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void fourSkillsMakeAnOverallScoreAndALevel(boolean speakingFirst) {
        AI.answer =
                call -> AiServer.ok(call.path().contains("speaking") ? vstepGrade() : essay("6.0"));
        String test = fullTest();
        String exam = begun("learner", test);
        for (String skill : List.of("LISTENING", "READING")) {
            act("learner", exam, "continue");
            var answers = rightAnswers(test, exam).toArray(ObjectNode[]::new);
            assertThat(handIn("learner", exam, skill, answers).status()).isEqualTo(200);
        }
        act("learner", exam, "continue");
        var essays = questions(state(exam));
        handIn(
                "learner",
                exam,
                "WRITING",
                types(essays.get(0), "Dear Lan, here I am."),
                types(essays.get(1), "Cities grow every day."));

        var papers = result(exam);
        assertThat(papers.path("missing").toString()).isEqualTo("[\"WRITING\",\"SPEAKING\"]");
        assertThat(papers.path("overall").isNull()).isTrue();
        assertThat(papers.path("takenBefore").asBoolean()).isFalse();
        // Nobody asked for a grading, so nothing was taken.
        assertThat(AI.calls).isEmpty();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM billing.feature_hold", Integer.class))
                .isZero();

        if (speakingFirst) speak(exam);
        for (String essay : essays)
            assertThat(post("learner", exam, "answers/" + essay + "/grading").status())
                    .isEqualTo(202);
        await().atMost(Duration.ofSeconds(30))
                .until(() -> !result(exam).path("missing").toString().contains("WRITING"));
        if (!speakingFirst) {
            assertThat(result(exam).path("overall").isNull()).isTrue();
            speak(exam);
        }

        await().atMost(Duration.ofSeconds(30)).until(() -> !result(exam).path("overall").isNull());
        var whole = result(exam);
        // 10, 10, 6 and 6 make 8.
        assertThat(
                        whole.path("scores")
                                .valueStream()
                                .map(s ->
                                        s.path("skill").asString()
                                                + " "
                                                + s.path("scaledScore").asDouble()))
                .containsExactly("LISTENING 10.0", "READING 10.0", "WRITING 6.0", "SPEAKING 6.0");
        assertThat(whole.path("scores").valueStream())
                .allMatch(score -> score.path("estimate").asBoolean());
        assertThat(whole.at("/overall/score").asDouble()).isEqualTo(8.0);
        assertThat(whole.at("/overall/level").asString()).isEqualTo("B2");
        assertThat(whole.path("missing").isEmpty()).isTrue();
        // The overall score is none of a skill, so other modules and pages do not see it as one.
        assertThat(read("learner", exam, "/result").data().path("scores").toString())
                .doesNotContain("\"skill\":null");
    }

    private void speak(String exam) {
        String session = talked(exam, "I live in Hue with my family", "COMPLETED");
        awaitState(exam, "GRADED");
        awaitUse(session, "COMMITTED");
        assertThat(uses()).isEqualTo(1);
    }

    @ParameterizedTest
    @ValueSource(strings = {"FAILED", "DISCONNECTED", "LEFT"})
    void aRoomWhereNothingWasSaidCostsNothingAndMayBeTriedAgain(String reason) {
        AI.answer = call -> AiServer.ok(vstepGrade());
        String exam = handedIn();
        String first = talked(exam, null, reason);

        var after = state(exam).path("speaking");
        assertThat(after.path("state").asString()).isEqualTo("READY");
        assertThat(after.path("endReason").asString()).isEqualTo(reason);
        assertThat(result(exam).path("scores")).hasSize(3);
        awaitUse(first, "RELEASED");
        assertThat(uses()).isZero();

        speak(exam);
    }

    @Test
    void aRoomThatBreaksDownAfterSomethingWasSaidCostsNothingEither() {
        String exam = handedIn();
        String session = talked(exam, "I live in Hue", "FAILED");
        awaitUse(session, "RELEASED");
        assertThat(speakingState(exam)).isEqualTo("READY");
    }

    @Test
    void losingTheNetworkWhileSpeakingKeepsWhatWasSaid() {
        AI.answer = call -> AiServer.ok(vstepGrade());
        String exam = handedIn();
        String session = talked(exam, "I live in Hue", "DISCONNECTED");
        awaitState(exam, "GRADED");
        awaitUse(session, "COMMITTED");

        // It was spoken, so there is no second try.
        assertThat(room("learner", exam).error()).isEqualTo("EXAM_PART_CLOSED");
        assertThat(act("learner", exam, "speaking/skip").error()).isEqualTo("EXAM_PART_CLOSED");
        assertThat(uses()).isEqualTo(1);
    }

    @Test
    void theLastUseSurvivesARoomThatWasBusy() {
        String exam = handedIn();
        jdbc.update("UPDATE billing.plan_feature SET quota = 1000 WHERE quota = 0");
        String first = opened(exam);
        int quota =
                jdbc.queryForObject(
                        "SELECT f.quota FROM billing.plan_feature f JOIN billing.plan p"
                                + " ON p.id = f.plan_id WHERE p.code = 'PRO'"
                                + " AND f.feature_code = 'AI_SPEAKING_LIVE'",
                        Integer.class);
        jdbc.update(
                "UPDATE billing.feature_usage SET used_count = ?"
                        + " WHERE feature_code = 'AI_SPEAKING_LIVE'",
                quota);
        // Never entered: its use must be free before the next one is asked for.
        String second = opened(exam);
        assertThat(second).isNotEqualTo(first);
        assertThat(use(second)).startsWith("HELD");
        awaitUse(first, "RELEASED");
        assertThat(uses()).isEqualTo(quota);
    }

    @Test
    void aGradingThatFailedIsRepeatedForFree() {
        AI.answer = call -> AiServer.ok(grade("GRAMMAR", "5.5"));
        String exam = handedIn();
        String session = talked(exam, "I live in Hue", "COMPLETED");
        awaitState(exam, "GRADING_FAILED");
        awaitUse(session, "COMMITTED");
        assertThat(result(exam).path("overall").isNull()).isTrue();
        assertThat(room("learner", exam).error()).isEqualTo("EXAM_PART_CLOSED");

        AI.answer = call -> AiServer.ok(vstepGrade());
        assertThat(of("learner", "POST", session, "/grading").status()).isEqualTo(200);
        awaitState(exam, "GRADED");
        // Blank papers earn zero, and those count too: 6 / 4 = 1.5.
        await().atMost(Duration.ofSeconds(30))
                .until(() -> result(exam).at("/overall/score").asDouble(-1) == 1.5);
        assertThat(result(exam).at("/overall/level").isNull()).isTrue();
        assertThat(uses()).isEqualTo(1);
    }

    @Test
    void theEventMayComeManyTimes() throws Exception {
        AI.answer = call -> AiServer.ok(vstepGrade());
        String exam = handedIn();
        String session = talked(exam, "I live in Hue", "COMPLETED");
        awaitState(exam, "GRADED");
        var user = UUID.fromString(userId("learner"));
        var part =
                jdbc.queryForObject(
                        "SELECT attempt_section_id FROM practice.speaking_session WHERE id = ?::uuid",
                        UUID.class,
                        session);
        Callable<Boolean> settle =
                () -> {
                    speaking.settle(user, part, UUID.fromString(session));
                    return true;
                };
        together(Collections.nCopies(4, settle));

        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM practice.score_result"
                                        + " WHERE skill = 'SPEAKING' OR skill IS NULL",
                                Integer.class))
                .isEqualTo(2);
        assertThat(use(session)).startsWith("COMMITTED");
        assertThat(uses()).isEqualTo(1);
    }

    @Test
    void openingTwiceAtOnceKeepsOneRoomAndOneUse() throws Exception {
        String exam = handedIn();
        Callable<Integer> open = () -> room("learner", exam).status();
        assertThat(together(Collections.nCopies(3, open))).containsOnly(200);

        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM practice.speaking_session WHERE status = 'CREATED'",
                                Integer.class))
                .isEqualTo(1);
        await().atMost(Duration.ofSeconds(30)).until(() -> uses() == 1);
        String session = state(exam).at("/speaking/sessionId").asString();
        entered(session);
        // Somebody is in the room now, for example in another tab.
        var again = room("learner", exam);
        assertThat(again.error()).isEqualTo("SPEAKING_RUNNING");
        assertThat(again.body().toString()).contains(session);
        assertThat(act("learner", exam, "speaking/skip").error()).isEqualTo("EXAM_PART_CLOSED");
    }

    @Test
    void onlyAfterThePapersAndOnlyByTheLearner() {
        String test = fullTest();
        String exam = begun("learner", test);
        assertThat(state(exam).path("speaking").isNull()).isTrue();
        assertThat(room("learner", exam).error()).isEqualTo("EXAM_NOT_SUBMITTED");
        assertThat(act("learner", exam, "speaking/skip").error()).isEqualTo("EXAM_NOT_SUBMITTED");
        assertThat(look("learner", exam, "/result").error()).isEqualTo("EXAM_NOT_SUBMITTED");
        through(exam);

        subscribe("someone", "PRO");
        assertThat(room("someone", exam).status()).isEqualTo(404);
        assertThat(act("someone", exam, "speaking/skip").status()).isEqualTo(404);
        assertThat(look("someone", exam, "/result").status()).isEqualTo(404);
        assertThat(room(null, exam).status()).isEqualTo(401);

        String given = begun("learner", fullTest());
        act("learner", given, "abandon");
        assertThat(room("learner", given).error()).isEqualTo("EXAM_CLOSED");
    }

    @Test
    void theQuestionsStaySealedUntilTheyWereAskedOrLeftOut() {
        String test = fullTest();
        String exam = begun("learner", test);
        through(exam);
        // The papers are over, the talk is not.
        assertThat(start("learner", test, parts(test, "READING_PASSAGE_1"), null).status())
                .isEqualTo(201);
        assertThat(begin("learner", test, "PRACTICE", null).error()).isEqualTo("TEST_UNDER_EXAM");

        String unused = opened(exam);
        var skipped = act("learner", exam, "speaking/skip");
        assertThat(skipped.data().path("state").asString()).isEqualTo("SKIPPED");
        awaitUse(unused, "RELEASED");
        assertThat(act("learner", exam, "speaking/skip").status()).isEqualTo(200);
        assertThat(room("learner", exam).error()).isEqualTo("EXAM_PART_CLOSED");
        assertThat(result(exam).path("missing").toString()).isEqualTo("[\"SPEAKING\"]");
        assertThat(begin("learner", test, "PRACTICE", null).status()).isEqualTo(201);
    }

    @Test
    void anOlderSpeakingSessionOnTheTestWaitsToo() {
        String test = fullTest();
        String old = id(begin("learner", test, "PRACTICE", null).data());
        String exam = begun("learner", test);
        assertThat(of("learner", "GET", old, "").error()).isEqualTo("TEST_UNDER_EXAM");
        assertThat(of("learner", "POST", old, "/ticket").error()).isEqualTo("TEST_UNDER_EXAM");
        act("learner", exam, "abandon");
        assertThat(of("learner", "GET", old, "").status()).isEqualTo(200);
    }

    @Test
    void theRoomClosesADayAfterThePapers() {
        String exam = handedIn();
        jdbc.update(
                "UPDATE practice.mock_exam_run SET speaking_deadline_at = now() - interval '1 second'");
        assertThat(speakingState(exam)).isEqualTo("EXPIRED");
        assertThat(room("learner", exam).error()).isEqualTo("EXAM_PART_CLOSED");
        assertThat(result(exam).path("scores")).hasSize(3);
    }

    @Test
    void aSessionOpenedInTimeMayWaitPastTheDeadline() {
        AI.answer = call -> AiServer.ok(vstepGrade());
        String exam = handedIn();
        String session = opened(exam);
        ticket(session);
        jdbc.update(
                "UPDATE practice.mock_exam_run SET speaking_deadline_at = now() - interval '1 second'");
        assertThat(speakingState(exam)).isEqualTo("OPEN");
        entered(session);
        said(session, 2, "I live in Hue");
        end(session, "COMPLETED");
        awaitState(exam, "GRADED");
    }

    @Test
    void anExamThatEndsSoonGoesFirst() {
        // One place, and somebody is in it.
        limit("SPEECH_PAID_USD", 0);
        String exam = handedIn();
        String other = published(vstepSpeaking());
        for (String user : List.of("an", "binh", "chi")) {
            subscribe(user, "PRO_MAX");
            queue(user, id(begin(user, other, "EXAM", null).data()), false);
        }
        String session = opened(exam);
        assertThat(queue("learner", session, false).data().path("place").asInt()).isEqualTo(3);
        jdbc.update(
                "UPDATE practice.mock_exam_run SET speaking_deadline_at = now() + interval '29 minutes'");
        assertThat(queue("learner", session, false).data().path("place").asInt()).isEqualTo(2);
    }

    @Test
    void aBusyRoomKeepsTheSessionOfTheExam() {
        String exam = handedIn();
        String session = talked(exam, null, "BUSY");
        assertThat(speakingState(exam)).isEqualTo("OPEN");
        assertThat(use(session)).startsWith("HELD");
        var turn = api.send("GET", "/speaking/queue", "learner", null).data();
        assertThat(turn.path("examId").asString()).isEqualTo(exam);
    }

    @Test
    void withoutAPlanTheOtherThreeStillCount() {
        jdbc.update("DELETE FROM billing.subscription");
        String test = fullTest();
        var lobby = api.send("GET", EXAMS + "/tests/" + test, "learner", null).data();
        assertThat(lobby.path("speaking").asString()).isEqualTo("LOCKED");
        String exam = begun("learner", test);
        through(exam);

        assertThat(state(exam).at("/speaking/access").asString()).isEqualTo("LOCKED");
        assertThat(room("learner", exam).status()).isEqualTo(403);
        assertThat(room("learner", exam).error()).isEqualTo("FEATURE_LOCKED");
        assertThat(speakingState(exam)).isEqualTo("READY");
        assertThat(rows("speaking_session")).isZero();
        assertThat(result(exam).path("scores")).hasSize(3);
    }

    @Test
    void theExamSaysThatTheRoomIsSwitchedOff() {
        String exam = handedIn();
        level("SPEAKING_ROOM", "OFF");
        assertThat(state(exam).at("/speaking/access").asString()).isEqualTo("OFF");
        int before = uses();
        assertThat(room("learner", exam).error()).isEqualTo("SPEAKING_UNAVAILABLE");
        assertThat(uses()).isEqualTo(before);
        assertThat(speakingState(exam)).isEqualTo("READY");
        level("SPEAKING_ROOM", "EVERYONE");
        noSpeechLeft();
        assertThat(state(exam).at("/speaking/access").asString()).isEqualTo("OFF");
        assertThat(room("learner", exam).error()).isEqualTo("SPEAKING_UNAVAILABLE");
        assertThat(uses()).isEqualTo(before);
        limit("SPEECH_HOURS", 2);
        opened(exam);
    }
}
