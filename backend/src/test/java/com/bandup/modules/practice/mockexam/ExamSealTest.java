package com.bandup.modules.practice.mockexam;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.practice.listening.service.ClipService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

/** Every way to the answers of a test is closed for whoever is taking it as a mock exam. */
class ExamSealTest extends MockExamTestBase {
    @Autowired PracticeApi practice;
    @Autowired ClipService clips;

    @BeforeEach
    void quiet() {
        AI.reset();
        jdbc.update("DELETE FROM community.report");
        jdbc.update("DELETE FROM community.comment");
        jdbc.update("DELETE FROM platform.event_publication");
    }

    @AfterEach
    void forgetClips() {
        for (String table : List.of("sentence_practice", "sentence_try", "clip_sentence", "clip"))
            jdbc.update("DELETE FROM practice." + table);
    }

    private static void sealed(Reply reply) {
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(409);
        assertThat(reply.error()).isEqualTo("TEST_UNDER_EXAM");
        // Not even a part of it: the reply holds nothing but the reason.
        assertThat(reply.body().has("data")).isFalse();
    }

    private static void open(Reply reply) {
        assertThat(reply.status()).as(reply.body().toString()).isBetween(200, 201);
    }

    /** An attempt at the reading part, handed in unless told otherwise. */
    private String practised(String user, String test, boolean submit) {
        String attempt = id(started(user, test, "READING_PASSAGE_1"));
        if (submit) open(post(user, attempt, "submit"));
        return attempt;
    }

    private Reply get(String user, String path) {
        return api.send("GET", path, user, null);
    }

    /** A published test that comes from this one, like a corrected version. */
    private String version(String test) {
        String next = fullTest();
        jdbc.update(
                "UPDATE content.test SET derived_from_test_id = ?::uuid WHERE id = ?::uuid",
                test,
                next);
        return next;
    }

    @Test
    void noNewPracticeOnTheTestOrAnotherVersionOfIt() {
        String test = fullTest();
        String corrected = version(test);
        String other = fullTest();
        String exam = begun("learner", corrected);

        for (String same : List.of(test, corrected))
            sealed(start("learner", same, parts(same, "READING_PASSAGE_1"), null));
        open(start("learner", other, parts(other, "READING_PASSAGE_1"), null));
        open(start("someone", test, parts(test, "READING_PASSAGE_1"), null));

        through(exam);
        open(start("learner", test, parts(test, "READING_PASSAGE_1"), null));
    }

    @Test
    void aPracticeFromBeforeStopsUntilTheExamIsOver() {
        String test = fullTest();
        String attempt = practised("learner", test, false);
        String question = questions(read("learner", attempt, "").data()).getFirst();
        String exam = begun("learner", test);

        sealed(read("learner", attempt, ""));
        sealed(read("learner", attempt, "/paper"));
        sealed(post("learner", attempt, "submit"));
        // What is on the screen may still be kept: saving tells nothing.
        open(save("learner", attempt, List.of(picks(question, "A"))));

        through(exam);
        open(read("learner", attempt, "/paper"));
        open(post("learner", attempt, "submit"));
    }

    @Test
    void oldResultsWait() {
        String test = fullTest();
        String corrected = version(test);
        String attempt = practised("learner", test, true);
        String others = practised("someone", test, true);
        String exam = begun("learner", corrected);

        sealed(read("learner", attempt, ""));
        sealed(read("learner", attempt, "/result"));
        sealed(read("learner", attempt, "/words"));
        sealed(api.send("POST", ATTEMPTS + "/" + attempt + "/words", "learner", "{}"));
        sealed(post("learner", attempt, "answers/" + UUID.randomUUID() + "/grading"));
        open(read("someone", others, "/result"));

        through(exam);
        open(read("learner", attempt, "/result"));
    }

    @Test
    void theAnalysisOfAnOldAttemptWaits() {
        String test = fullTest();
        String attempt = practised("learner", test, true);
        String analysis = "/analytics/attempts/" + attempt;
        await().atMost(Duration.ofSeconds(20))
                .until(() -> get("learner", analysis).status() == 200);
        String exam = begun("learner", test);

        sealed(get("learner", analysis));
        sealed(
                api.send(
                        "PUT",
                        analysis + "/confirmation",
                        "learner",
                        "{\"skipped\":true,\"answers\":[]}"));

        through(exam);
        open(get("learner", analysis));
    }

    @Test
    void theSentencesOfItsRecordingsWait() throws Exception {
        String test = fullTestWithMedia();
        clips.compareWithContent();
        String clip =
                jdbc.queryForObject(
                        "SELECT id::text FROM practice.clip WHERE source_id = ?::uuid LIMIT 1",
                        String.class,
                        test);
        jdbc.update("UPDATE practice.clip SET open = TRUE WHERE id = ?::uuid", clip);
        String path = "/listening/clips/" + clip;
        open(get("learner", path));
        String exam = begun("learner", test);

        sealed(get("learner", path));
        for (String step : List.of("/open", "/dictation"))
            sealed(
                    api.send(
                            "POST",
                            path + "/sentences/0" + step,
                            "learner",
                            step.equals("/open")
                                    ? null
                                    : "{\"difficulty\":\"EASY\",\"words\":[\"a\"],\"revealed\":[]}"));
        open(get("someone", path));

        through(exam);
        open(get("learner", path));
    }

    @Test
    void whatOthersWriteBelowTheTestWaits() {
        String test = fullTest();
        practised("learner", test, true);
        practised("someone", test, true);
        String comments = "/tests/" + test + "/comments";
        String partCode = "READING_PASSAGE_1";
        var answer =
                api.send(
                        "POST",
                        comments,
                        "someone",
                        JSON.createObjectNode()
                                .put("text", "Câu 1 chọn B nhé")
                                .put("partCode", partCode)
                                .toString());
        open(answer);
        String comment = id(answer.data());
        open(get("learner", comments));
        String exam = begun("learner", test);

        for (String path : List.of(comments, "/comments/" + comment + "/replies")) {
            var reply = get("learner", path);
            assertThat(reply.status()).as(path).isEqualTo(403);
            assertThat(reply.body().toString()).doesNotContain("chọn B");
        }
        assertThat(practice.submittedParts(learner(), List.of(UUID.fromString(test)))).isEmpty();
        open(get("someone", comments));

        through(exam);
        open(get("learner", comments));
    }

    @Test
    void aReviewerReadsNoReportedTalkAboutIt() {
        String test = fullTest();
        for (String user : List.of("someone", "learner")) practised(user, test, true);
        var written =
                api.send(
                        "POST",
                        "/tests/" + test + "/comments",
                        "someone",
                        "{\"text\":\"Câu 1 chọn B nhé\",\"partCode\":\"READING_PASSAGE_1\"}");
        open(written);
        open(
                api.send(
                        "POST",
                        "/comments/" + id(written.data()) + "/reports",
                        "learner",
                        "{\"reason\":\"OTHER\",\"note\":\"Lộ đáp án B\"}"));
        String exam = begun("reviewer", test);

        String hidden = get("reviewer", "/admin/blog/reports").body().toString();
        assertThat(hidden).contains(test).doesNotContain("chọn B", "Lộ đáp án");
        assertThat(get("reviewer2", "/admin/blog/reports").body().toString()).contains("chọn B");
        open(act("reviewer", exam, "abandon"));
        assertThat(get("reviewer", "/admin/blog/reports").body().toString()).contains("chọn B");
    }

    @Test
    void anAuthorCannotLookIntoTheTestTheyAreTaking() {
        String test = fullTest();
        String next =
                id(api.send("POST", TESTS + "/" + test + "/revisions", "reviewer", null).data());
        String exam = begun("reviewer", test);

        for (String mine : List.of(test, next))
            for (String more : List.of("", "/source", "/reviews", "/generation-check"))
                sealed(get("reviewer", TESTS + "/" + mine + more));
        sealed(get("reviewer", TESTS + "/" + test + "/flags"));
        sealed(api.send("POST", TESTS + "/" + test + "/revisions", "reviewer", null));
        open(get("reviewer", TESTS));

        open(act("reviewer", exam, "abandon"));
        open(get("reviewer", TESTS + "/" + next));
    }

    @Test
    void aReviewerCannotLookIntoTheTestTheyAreTaking() {
        String test = fullTest();
        String exam = begun("reviewer2", test);

        for (String more : List.of("", "/previous", "/source", "/reviews"))
            sealed(get("reviewer2", ADMIN_TESTS + "/" + test + more));
        sealed(api.send("POST", ADMIN_TESTS + "/" + test + "/revisions", "reviewer2", null));
        open(get("reviewer2", ADMIN_TESTS));

        open(act("reviewer2", exam, "abandon"));
        open(get("reviewer2", ADMIN_TESTS + "/" + test));
    }

    @Test
    void reportsAboutItsQuestionsKeepTheirNote() {
        String test = fullTest();
        String attempt = practised("learner", test, true);
        String question = questions(read("learner", attempt, "").data()).getFirst();
        open(
                api.send(
                        "POST",
                        ATTEMPTS + "/" + attempt + "/flags",
                        "learner",
                        JSON.createObjectNode()
                                .put("questionId", question)
                                .put("reason", "WRONG_ANSWER")
                                .put("note", "Phải là B mới đúng")
                                .toString()));
        assertThat(get("reviewer2", "/admin/flags").body().toString()).contains("Phải là B");
        String exam = begun("reviewer2", test);

        assertThat(get("reviewer2", "/admin/flags").body().toString())
                .contains(question)
                .doesNotContain("Phải là B");
        open(act("reviewer2", exam, "abandon"));
        assertThat(get("reviewer2", "/admin/flags").body().toString()).contains("Phải là B");
    }

    @Test
    void theExamItselfTellsNothingBeforeItIsHandedIn() {
        String test = published(vstep(TestKind.FULL, Skill.LISTENING));
        String exam = begun("learner", test);

        for (String suffix : List.of("", "/paper")) {
            String seen = look("learner", exam, suffix).body().toString();
            assertThat(seen).doesNotContain("answerKey", "transcript", "explanation", "correct");
        }
        for (String suffix : List.of("/paper", "/result"))
            assertThat(read("learner", exam, suffix).status()).isEqualTo(409);
        assertThat(practice.attempt(UUID.fromString(exam)).scores()).isEmpty();
    }

    private UUID learner() {
        return UUID.fromString(userId("learner"));
    }
}
