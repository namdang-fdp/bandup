package com.bandup.modules.practice.attempt;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.review.service.QuestionFlagService;
import com.bandup.modules.practice.PracticeApiTestBase;
import com.bandup.modules.practice.attempt.enumType.FlagReason;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

class FlagTestTest extends PracticeApiTestBase {
    private static final String FLAGS = "/admin/flags";
    private static final String SECRET = "<b>ring me</b> [x](https://evil.test)";

    @Autowired QuestionFlagService flags;

    private String reading() {
        return published(vstep(TestKind.PART, Skill.READING));
    }

    private Reply flag(String user, String attempt, String question, String reason, String note) {
        var body = JSON.createObjectNode().put("reason", reason);
        if (question != null) body.put("questionId", question);
        if (note != null) body.put("note", note);
        return api.send("POST", ATTEMPTS + "/" + attempt + "/flags", user, body.toString());
    }

    private String flagged(String user, String attempt, String question, String reason) {
        var reply = flag(user, attempt, question, reason, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return id(reply.data());
    }

    private Reply list(String user) {
        return api.send("GET", FLAGS, user, null);
    }

    private Reply mine(String user, String test) {
        return api.send("GET", TESTS + "/" + test + "/flags", user, null);
    }

    private Reply close(String user, String flag, String how) {
        return api.send("POST", FLAGS + "/" + flag + "/" + how, user, null);
    }

    private static String code(Reply reply) {
        return reply.body().path("error").path("code").asString();
    }

    private static List<String> all(JsonNode data, String field) {
        return data.valueStream().map(row -> row.path(field).asString()).toList();
    }

    @Test
    void aWrongAnswerCanOnlyBeReportedAfterSubmitting() {
        String test = reading();
        var open = started("learner", test, "");
        String question = questions(open).getFirst();
        String attempt = id(open);
        var refused = flag("learner", attempt, question, "WRONG_ANSWER", "It is B");
        assertThat(refused.status()).isEqualTo(409);
        assertThat(code(refused)).isEqualTo("ATTEMPT_NOT_SUBMITTED");
        assertThat(count("question_flag")).isZero();

        assertThat(flag("learner", attempt, question, "TYPO", null).status()).isEqualTo(200);
        assertThat(post("learner", attempt, "submit").status()).isEqualTo(200);
        var sent = flag("learner", attempt, question, "WRONG_ANSWER", "  It is B  ");
        assertThat(sent.status()).isEqualTo(200);
        assertThat(sent.data().propertyNames())
                .containsExactlyInAnyOrder("id", "questionId", "reason", "createdAt");
        assertThat(all(list("reviewer2").data(), "note")).contains("It is B");

        // Each attempt counts for itself, and giving up is not submitting.
        String again = id(started("learner", test, ""));
        assertThat(flag("learner", again, question, "WRONG_ANSWER", null).status()).isEqualTo(409);
        assertThat(post("learner", again, "abandon").status()).isEqualTo(200);
        assertThat(flag("learner", again, question, "WRONG_ANSWER", null).status()).isEqualTo(409);
        assertThat(flag("learner", again, question, "BROKEN_MEDIA", null).status()).isEqualTo(200);
    }

    @Test
    void onlyQuestionsOfTheOwnAttemptAreAccepted() {
        String full = published(vstep(TestKind.FULL, Skill.READING));
        var open = started("learner", full, "READING_PASSAGE_1");
        String attempt = id(open);
        String elsewhere = questions(started("learner2", full, "READING_PASSAGE_2")).getFirst();
        String other = questions(started("learner", reading(), "")).getFirst();
        for (String question : List.of(elsewhere, other, unknownId()))
            assertThat(flag("learner", attempt, question, "TYPO", null).status()).isEqualTo(400);

        String question = questions(open).getFirst();
        assertThat(flag("learner2", attempt, question, "TYPO", null).status()).isEqualTo(404);
        assertThat(flag("learner", unknownId(), question, "TYPO", null).status()).isEqualTo(404);
        assertThat(flag(null, attempt, question, "TYPO", null).status()).isEqualTo(401);
        assertThat(count("question_flag")).isZero();
    }

    @Test
    void onlyReasonsOfLearnersAndShortNotes() {
        var open = started("learner", reading(), "");
        String attempt = id(open);
        String question = questions(open).getFirst();
        for (String reason : List.of("LOW_CORRECT_RATE", "USER_REPORT", "", "typo"))
            assertThat(flag("learner", attempt, question, reason, null).status()).isEqualTo(400);
        post("learner", attempt, "submit");
        // The whole test has no answer that could be wrong.
        assertThat(flag("learner", attempt, null, "WRONG_ANSWER", null).status()).isEqualTo(400);
        assertThat(flag("learner", attempt, null, "TYPO", "x".repeat(501)).status()).isEqualTo(400);
        assertThat(flag("learner", attempt, null, "TYPO", "x\u0000").status()).isEqualTo(400);
        assertThat(flag("learner", attempt, null, "TYPO", "x".repeat(500)).status()).isEqualTo(200);
    }

    @Test
    void theSameReportStaysOneUntilItIsClosed() throws Exception {
        var open = started("learner", reading(), "");
        String attempt = id(open);
        String question = questions(open).getFirst();
        String first = flagged("learner", attempt, question, "TYPO");
        assertThat(flagged("learner", attempt, question, "TYPO")).isEqualTo(first);
        String whole = flagged("learner", attempt, null, "TYPO");
        assertThat(whole).isNotEqualTo(first);
        assertThat(flagged("learner", attempt, null, "TYPO")).isEqualTo(whole);
        flagged("learner", attempt, question, "COPYRIGHT");
        assertThat(count("question_flag")).isEqualTo(3);

        assertThat(close("reviewer2", first, "dismiss").status()).isEqualTo(200);
        assertThat(flagged("learner", attempt, question, "TYPO")).isNotEqualTo(first);
        assertThat(count("question_flag")).isEqualTo(4);

        try (var pool = Executors.newFixedThreadPool(4)) {
            Callable<String> send = () -> flagged("learner", attempt, question, "BROKEN_MEDIA");
            var ids =
                    pool.invokeAll(List.of(send, send, send, send)).stream()
                            .map(result -> result.resultNow())
                            .distinct()
                            .toList();
            assertThat(ids).hasSize(1);
        }
        assertThat(count("question_flag")).isEqualTo(5);
    }

    @Test
    void tooManyReportsAreRefused() {
        var open = started("spammer", reading(), "");
        String attempt = id(open);
        // Refused calls do not use up the limit.
        for (int i = 0; i < 3; i++)
            assertThat(flag("spammer", attempt, unknownId(), "TYPO", null).status()).isEqualTo(400);
        for (int i = 0; i < 10; i++) flagged("spammer", attempt, null, "TYPO");
        assertThat(flag("spammer", attempt, null, "TYPO", null).status()).isEqualTo(429);
        assertThat(count("question_flag")).isEqualTo(1);
    }

    @Test
    void nobodyLearnsWhoReportedAndAuthorsNotWhat() {
        String test = reading();
        var open = started("learner", test, "");
        String attempt = id(open);
        String question = questions(open).get(1);
        for (String about : Arrays.asList(question, null))
            assertThat(flag("learner", attempt, about, "TYPO", SECRET).status()).isEqualTo(200);
        var twin = started("learner2", test, "");
        assertThat(flag("learner2", id(twin), question, "TYPO", SECRET).status()).isEqualTo(200);

        var forAuthor = mine("reviewer", test);
        assertThat(forAuthor.status()).isEqualTo(200);
        // Two learners, one row, and the whole test first.
        assertThat(forAuthor.data()).hasSize(2);
        assertThat(forAuthor.data().get(0).path("questionId").isNull()).isTrue();
        assertThat(forAuthor.data().get(1).path("questionId").asString()).isEqualTo(question);
        assertThat(forAuthor.data().get(1).path("questionNumber").asInt()).isEqualTo(2);
        assertThat(forAuthor.data().get(1).propertyNames())
                .containsExactlyInAnyOrder("questionId", "partCode", "questionNumber", "reason");

        // The author reviews too. An administrator without MFA counts as an author only.
        grant("reviewer", "ADMIN");
        for (String author : List.of("reviewer.nomfa", "reviewer.old")) {
            var own = list(author);
            assertThat(own.status()).isEqualTo(200);
            assertThat(own.data()).hasSize(3);
            assertThat(own.body().toString()).doesNotContain("ring me", userId("learner"));
        }
        var admin = list("reviewer").body().toString();
        assertThat(admin).contains("ring me").doesNotContain(userId("learner"));

        var others = list("reviewer2").body().toString();
        assertThat(others).contains("ring me");
        for (String body : List.of(forAuthor.body().toString(), others))
            assertThat(body)
                    .doesNotContain(userId("learner"), userId("learner2"), "learner@", "reporter");
        assertThat(forAuthor.body().toString()).doesNotContain("ring me");

        assertThat(mine("learner", test).status()).isEqualTo(404);
        assertThat(mine("reviewer2", test).status()).isEqualTo(404);
        assertThat(list("learner").status()).isEqualTo(403);
    }

    @Test
    void reviewersCloseReportsAboutTestsOfOthers() {
        String test = reading();
        var open = started("learner", test, "");
        String flag = flagged("learner", id(open), questions(open).getFirst(), "TYPO");
        String second = flagged("learner", id(open), null, "TYPO");
        assertThat(close("learner", flag, "resolve").status()).isEqualTo(403);
        assertThat(close("reviewer2", unknownId(), "resolve").status()).isEqualTo(404);
        for (String how : List.of("resolve", "dismiss")) {
            var own = close("reviewer", flag, how);
            assertThat(own.status()).isEqualTo(409);
            assertThat(code(own)).isEqualTo("OWN_FLAG");
        }
        assertThat(close("reviewer2", flag, "resolve").status()).isEqualTo(200);
        var late = close("reviewer2", flag, "dismiss");
        assertThat(late.status()).isEqualTo(409);
        assertThat(code(late)).isEqualTo("FLAG_CLOSED");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT status || ' ' || (resolved_by = ?::uuid) || ' '"
                                        + " || (resolved_at IS NOT NULL)"
                                        + " FROM content.question_flag WHERE id = ?::uuid",
                                String.class,
                                userId("reviewer2"),
                                flag))
                .isEqualTo("RESOLVED true true");
        assertThat(all(list("reviewer2").data(), "id")).containsExactly(second);
        assertThat(mine("reviewer", test).data()).hasSize(1);

        // Administrators may, but not without MFA.
        grant("reviewer", "ADMIN");
        assertThat(close("reviewer.nomfa", second, "dismiss").status()).isEqualTo(409);
        assertThat(close("reviewer", second, "dismiss").status()).isEqualTo(200);
        assertThat(list("reviewer2").data()).isEmpty();
    }

    @Test
    void closedReportsForgetTheReporterAfterNinetyDays() {
        String attempt = id(started("learner", reading(), ""));
        assertThat(flag("learner", attempt, null, "TYPO", "On page 2").status()).isEqualTo(200);
        String closed = id(list("reviewer2").data().get(0));
        String open = flagged("learner", attempt, null, "COPYRIGHT");
        assertThat(close("reviewer2", closed, "resolve").status()).isEqualTo(200);

        flags.forgetReporters(Instant.now().plus(Duration.ofDays(89)));
        assertThat(reporter(closed)).isEqualTo(userId("learner"));

        flags.forgetReporters(Instant.now().plus(Duration.ofDays(91)));
        assertThat(reporter(closed)).isNull();
        assertThat(reporter(open)).isEqualTo(userId("learner"));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT note FROM content.question_flag WHERE id = ?::uuid",
                                String.class,
                                closed))
                .isEqualTo("On page 2");
    }

    private String reporter(String flag) {
        return jdbc.queryForObject(
                "SELECT reporter_id FROM content.question_flag WHERE id = ?::uuid",
                String.class,
                flag);
    }

    @Test
    void whatMayBreakTheLawComesFirstAndNewVersionsAreNamed() {
        String test = reading();
        String attempt = id(started("learner", test, ""));
        String typo = flagged("learner", attempt, null, "TYPO");
        String media = flagged("learner", attempt, null, "BROKEN_MEDIA");
        String theft = flagged("learner", attempt, null, "COPYRIGHT");
        var rows = list("reviewer2");
        assertThat(all(rows.data(), "id")).containsExactly(theft, typo, media);
        assertThat(rows.body().path("meta").path("total").asInt()).isEqualTo(3);
        assertThat(all(rows.data(), "replaced")).containsOnly("false");

        // Taken down without a new version.
        jdbc.update("UPDATE content.test SET status = 'ARCHIVED' WHERE id = ?::uuid", test);
        assertThat(all(list("reviewer2").data(), "replaced")).containsOnly("false");
        String next = published(vstep(TestKind.PART, Skill.READING));
        jdbc.update(
                "UPDATE content.test SET derived_from_test_id = ?::uuid, status = 'DRAFT',"
                        + " published_at = NULL WHERE id = ?::uuid",
                test,
                next);
        assertThat(all(list("reviewer2").data(), "replaced")).containsOnly("false");
        jdbc.update(
                "UPDATE content.test SET status = 'PUBLISHED', published_at = now()"
                        + " WHERE id = ?::uuid",
                next);
        assertThat(all(list("reviewer2").data(), "replaced")).containsOnly("true").hasSize(3);
        // Learners who took the old version still report it.
        assertThat(flag("learner", attempt, null, "INAPPROPRIATE", null).status()).isEqualTo(200);
    }

    @Test
    void computedFlagsAreNotReportsOfLearners() {
        String test = reading();
        var open = started("learner", test, "");
        jdbc.update(
                "INSERT INTO content.question_flag (id, test_id, question_id, reason, status,"
                        + " created_at) VALUES (gen_random_uuid(), ?::uuid, ?::uuid,"
                        + " 'LOW_CORRECT_RATE', 'OPEN', now())",
                test,
                questions(open).getFirst());
        String flag = flagged("learner", id(open), null, "TYPO");
        var rows = list("reviewer2");
        assertThat(all(rows.data(), "id")).containsExactly(flag);
        assertThat(rows.body().path("meta").path("total").asInt()).isEqualTo(1);
        assertThat(mine("reviewer", test).data()).hasSize(1);
    }

    @Test
    void contentKnowsEveryReasonOfPractice() {
        assertThat(FlagReason.values())
                .extracting(Enum::name)
                .containsExactlyInAnyOrderElementsOf(
                        Arrays.stream(
                                        com.bandup.modules.content.review.enumType.FlagReason
                                                .values())
                                .map(Enum::name)
                                .toList());
    }
}
