package com.bandup.modules.content.review;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.CatalogApiTestBase;
import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.node.ObjectNode;

import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

class TestReviewTest extends CatalogApiTestBase {
    private static final String NOTE = "{\"note\":\"  Question 3 has two right answers.  \"}";

    private static ObjectNode reading() {
        return json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)));
    }

    private String written(String user) {
        var reply = api.send("POST", TESTS, user, reading().toString());
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return reply.data().path("id").asString();
    }

    private String submitted(String user) {
        String id = written(user);
        assertThat(submit(id, user).status()).isEqualTo(200);
        return id;
    }

    private Reply submit(String id, String user) {
        return api.send("POST", TESTS + "/" + id + "/submit", user, null);
    }

    private Reply review(String id, String step, String user, String body) {
        return api.send("POST", ADMIN_TESTS + "/" + id + "/" + step, user, body);
    }

    private Reply publish(String id, String user) {
        return review(id, "publish", user, approving(submission(id)));
    }

    private Reply sendBack(String id, String user) {
        return review(id, "request-changes", user, returning(submission(id), NOTE));
    }

    private Reply withdraw(String id, String user) {
        return api.send("POST", TESTS + "/" + id + "/withdraw", user, null);
    }

    /** A body with a note, for the submission the reviewer read. */
    private static String returning(String submissionId, String body) {
        return body == null
                ? null
                : ((ObjectNode) JSON.readTree(body)).put("submissionId", submissionId).toString();
    }

    /** The id of the newest submission, which the reviewer is supposed to have read. */
    private String submission(String id) {
        return jdbc
                .queryForList(
                        "SELECT id::text FROM content.test_review"
                                + " WHERE test_id = ?::uuid AND action = 'SUBMIT' ORDER BY id DESC",
                        String.class,
                        id)
                .stream()
                .findFirst()
                .orElse(unknownId());
    }

    private static String approving(String submissionId) {
        return "{\"submissionId\":\"" + submissionId + "\"}";
    }

    private String status(String id) {
        return jdbc.queryForObject(
                "SELECT status FROM content.test WHERE id = ?::uuid", String.class, id);
    }

    private List<String> actions() {
        return jdbc.queryForList(
                "SELECT action FROM content.test_review ORDER BY id", String.class);
    }

    private boolean listed(String id) {
        return api.send("GET", "/tests", "learner2", null)
                .data()
                .valueStream()
                .anyMatch(t -> t.path("id").asString().equals(id));
    }

    @Test
    void draftToPublished() {
        String id = submitted("learner");
        var returned = sendBack(id, "reviewer");
        assertThat(returned.status()).as(returned.body().toString()).isEqualTo(200);
        assertThat(status(id)).isEqualTo("DRAFT");
        String mine = TESTS + "/" + id + "/reviews";
        var last = api.send("GET", mine, "learner", null).data().get(1);
        assertThat(last).isEqualTo(returned.data());
        assertThat(last.path("actorName").isNull()).isTrue();
        assertThat(last.path("note").asString()).isEqualTo("Question 3 has two right answers.");
        var fixed = reading().put("title", "Fixed").toString();
        assertThat(api.send("PUT", version(id, 0), "learner", fixed).status()).isEqualTo(200);
        assertThat(submit(id, "learner").status()).isEqualTo(200);
        assertThat(listed(id)).isFalse();
        assertThat(publish(id, "reviewer2").status()).isEqualTo(200);
        assertThat(listed(id)).isTrue();

        var history = api.send("GET", mine, "learner", null);
        assertThat(history.data().valueStream().map(r -> r.path("action").asString()))
                .containsExactly("SUBMIT", "REQUEST_CHANGES", "SUBMIT", "PUBLISH");
        String learner = userId("learner");
        assertThat(history.data().valueStream().map(r -> r.path("actorId").asString()))
                .containsExactly(learner, userId("reviewer"), learner, userId("reviewer2"));
        assertThat(history.data().valueStream().map(r -> r.path("note").isNull()))
                .containsExactly(true, false, true, true);
    }

    @Test
    void authorsNeverSeeReviewerNames() {
        String id = submitted("learner");
        sendBack(id, "reviewer");
        submit(id, "learner");
        var mine = api.send("GET", TESTS + "/" + id + "/reviews", "learner", null).data();
        assertThat(mine.valueStream().map(r -> r.path("actorName").isNull()))
                .containsExactly(true, true, true);
        var theirs = api.send("GET", ADMIN_TESTS + "/" + id + "/reviews", "reviewer2", null).data();
        assertThat(theirs.valueStream().map(r -> r.path("actorName").asString()))
                .containsExactly("learner", "reviewer", "learner");
        for (var row : theirs) ((ObjectNode) row).putNull("actorName");
        assertThat(theirs).isEqualTo(mine);
    }

    @Test
    void listsShowTheLastStep() {
        String untouched = written("learner");
        String id = submitted("learner");
        sendBack(id, "reviewer");
        var rows = api.send("GET", TESTS, "learner", null).data();
        assertThat(rows.at("/0/id").asString()).isEqualTo(id);
        assertThat(rows.at("/0/lastReview/action").asString()).isEqualTo("REQUEST_CHANGES");
        assertThat(rows.at("/0/lastReview/note").asString())
                .isEqualTo("Question 3 has two right answers.");
        assertThat(rows.at("/0/lastReview/createdAt").asString()).isNotBlank();
        assertThat(rows.at("/1/id").asString()).isEqualTo(untouched);
        assertThat(rows.at("/1/lastReview").isNull()).isTrue();

        submit(id, "learner");
        for (String path : List.of(TESTS, ADMIN_TESTS)) {
            var row = api.send("GET", path, path.equals(TESTS) ? "learner" : "reviewer", null);
            assertThat(row.data().at("/0/lastReview/action").asString()).isEqualTo("SUBMIT");
            assertThat(row.data().at("/0/lastReview/note").isNull()).isTrue();
        }
    }

    @Test
    void authorCannotApprove() {
        String id = submitted("reviewer");
        assertThat(publish(id, "reviewer").status()).isEqualTo(409);
        assertThat(publish(id, "reviewer").error()).isEqualTo("OWN_TEST");
        assertThat(actions()).containsExactly("SUBMIT");
        assertThat(publish(id, "reviewer2").status()).isEqualTo(200);
    }

    @Test
    void onlyAFullAdminPublishesTheirOwn() {
        grant("admin", "ADMIN");
        String id = submitted("admin");
        String approval = approving(submission(id));
        // Without MFA or with an old sign-in the role is worth nothing.
        for (String session : List.of("admin.nomfa", "admin.old"))
            assertThat(review(id, "publish", session, approval).status()).isEqualTo(403);
        grant("admin", "CONTENT_REVIEWER");
        for (String session : List.of("admin.nomfa", "admin.old")) {
            var refused = review(id, "publish", session, approval);
            assertThat(refused.status()).as(session).isEqualTo(409);
            assertThat(refused.error()).isEqualTo("OWN_TEST");
        }
        assertThat(review(id, "publish", "admin", approving(unknownId())).error())
                .isEqualTo("SUBMISSION_OUTDATED");
        assertThat(status(id)).isEqualTo("IN_REVIEW");
        assertThat(review(id, "publish", "admin", approval).status()).isEqualTo(200);
        assertThat(status(id)).isEqualTo("PUBLISHED");
        assertThat(actions()).containsExactly("SUBMIT", "PUBLISH");

        String draft = written("admin");
        assertThat(publish(draft, "admin").error()).isEqualTo("TEST_NOT_EDITABLE");
    }

    @Test
    void publishApprovesOnlyWhatWasRead() {
        String id = submitted("learner");
        String read = submission(id);
        assertThat(sendBack(id, "reviewer2").status()).isEqualTo(200);
        String changed = reading().put("title", "Not what you read").toString();
        assertThat(api.send("PUT", version(id, 0), "learner", changed).status()).isEqualTo(200);
        assertThat(submit(id, "learner").status()).isEqualTo(200);

        var stale = review(id, "publish", "reviewer", approving(read));
        assertThat(stale.status()).isEqualTo(409);
        assertThat(stale.error()).isEqualTo("SUBMISSION_OUTDATED");
        String elsewhere = submission(submitted("learner2"));
        assertThat(review(id, "publish", "reviewer", approving(elsewhere)).error())
                .isEqualTo("SUBMISSION_OUTDATED");
        for (String missing : new String[] {null, "{}", approving("x")})
            assertThat(review(id, "publish", "reviewer", missing).status()).isEqualTo(400);
        assertThat(status(id)).isEqualTo("IN_REVIEW");
        assertThat(actions()).doesNotContain("PUBLISH");
        assertThat(publish(id, "reviewer").status()).isEqualTo(200);
    }

    @Test
    void onlyReviewersPass() {
        String id = submitted("learner");
        String path = ADMIN_TESTS + "/" + id;
        for (String[] call :
                new String[][] {
                    {"POST", "/request-changes", returning(unknownId(), NOTE)},
                    {"POST", "/publish", approving(unknownId())},
                    {"POST", "/archive", NOTE},
                    {"GET", "/reviews", null}
                }) {
            assertThat(api.send(call[0], path + call[1], null, call[2]).status()).isEqualTo(401);
            assertThat(api.send(call[0], path + call[1], "learner", call[2]).status())
                    .as(call[1])
                    .isEqualTo(403);
        }
        String draft = written("learner");
        String mine = TESTS + "/" + draft;
        assertThat(submit(draft, null).status()).isEqualTo(401);
        assertThat(withdraw(id, null).status()).isEqualTo(401);
        assertThat(withdraw(id, "learner2")).isEqualTo(withdraw(unknownId(), "learner2"));
        assertThat(withdraw(id, "reviewer").status()).isEqualTo(404);
        forbidWriting("outsider");
        assertThat(withdraw(id, "outsider").status()).isEqualTo(403);
        assertThat(api.send("GET", mine + "/reviews", null, null).status()).isEqualTo(401);
        assertThat(submit(draft, "learner2").status()).isEqualTo(404);
        assertThat(api.send("GET", mine + "/reviews", "learner2", null).status()).isEqualTo(404);
        assertThat(
                        api.send("GET", ADMIN_TESTS + "/" + draft + "/reviews", "reviewer", null)
                                .status())
                .isEqualTo(404);
        assertThat(status(id)).isEqualTo("IN_REVIEW");
        assertThat(actions()).containsExactly("SUBMIT");
    }

    @Test
    void publishingNeedsItsOwnPermission() {
        jdbc.update(
                "INSERT INTO identity.role (id, code, name, created_at)"
                        + " VALUES (gen_random_uuid(), 'READER', 'Reader', now())");
        try {
            jdbc.update(
                    "INSERT INTO identity.role_permission (role_id, permission_id, created_at)"
                            + " SELECT r.id, p.id, now() FROM identity.role r, identity.permission p"
                            + " WHERE r.code = 'READER' AND p.code = 'content:review'");
            grant("reader", "READER");
            String own = submitted("reader");
            String id = submitted("learner");
            for (String step : List.of("publish", "archive"))
                assertThat(
                                review(
                                                id,
                                                step,
                                                "reader",
                                                step.equals("publish")
                                                        ? approving(submission(id))
                                                        : NOTE)
                                        .status())
                        .as(step)
                        .isEqualTo(403);
            assertThat(status(id)).isEqualTo("IN_REVIEW");
            assertThat(status(own)).isEqualTo("IN_REVIEW");
            assertThat(sendBack(id, "reader").status()).isEqualTo(200);
        } finally {
            jdbc.update(
                    "DELETE FROM identity.user_role WHERE role_id IN"
                            + " (SELECT id FROM identity.role WHERE code = 'READER')");
            jdbc.update(
                    "DELETE FROM identity.role_permission WHERE role_id IN"
                            + " (SELECT id FROM identity.role WHERE code = 'READER')");
            jdbc.update("DELETE FROM identity.role WHERE code = 'READER'");
        }
    }

    @Test
    void failedStepLeavesNoHistory() {
        var broken = reading().put("kind", "SKILL");
        String id =
                api.send("POST", TESTS, "learner", broken.toString()).data().path("id").asString();
        assertThat(submit(id, "learner").status()).isEqualTo(422);
        assertThat(submit(id, "learner").error()).isEqualTo("TEST_INVALID");
        assertThat(submit(id, "learner").body().at("/error/details/problems").size()).isPositive();
        assertThat(publish(id, "reviewer").status()).isEqualTo(409);
        assertThat(publish(unknownId(), "reviewer").status()).isEqualTo(404);
        assertThat(submit(unknownId(), "learner").status()).isEqualTo(404);
        assertThat(actions()).isEmpty();
    }

    @Test
    void concurrentPublishHappensOnce() throws Exception {
        String id = submitted("learner");
        List<Callable<Integer>> calls =
                List.of(
                        () -> publish(id, "reviewer").status(),
                        () -> publish(id, "reviewer2").status());
        try (var pool = Executors.newFixedThreadPool(2)) {
            var results = pool.invokeAll(calls);
            assertThat(List.of(results.get(0).get(), results.get(1).get()))
                    .containsExactlyInAnyOrder(200, 409);
        }
        assertThat(actions()).containsExactly("SUBMIT", "PUBLISH");
    }

    @Test
    void noteIsRequired() {
        String id = submitted("learner");
        for (String step : List.of("request-changes", "archive")) {
            for (String note :
                    new String[] {
                        null,
                        "{}",
                        "{\"note\":\"\"}",
                        "{\"note\":\" \\n \"}",
                        "{\"note\":\"a\\u0000b\"}",
                        "{\"note\":\"" + "a".repeat(1001) + "\"}"
                    })
                assertThat(
                                review(
                                                id,
                                                step,
                                                "reviewer",
                                                step.equals("archive")
                                                        ? note
                                                        : returning(submission(id), note))
                                        .status())
                        .as(step + " " + note)
                        .isEqualTo(400);
        }
        assertThat(status(id)).isEqualTo("IN_REVIEW");
        String longest = "{\"note\":\"Dòng 1\\n" + "a".repeat(993) + "\"}";
        assertThat(
                        review(
                                        id,
                                        "request-changes",
                                        "reviewer",
                                        returning(submission(id), longest))
                                .status())
                .isEqualTo(200);
    }

    @Test
    void archiveRemovesFromTheCatalog() {
        String id = submitted("learner");
        assertThat(publish(id, "reviewer").status()).isEqualTo(200);
        assertThat(review(id, "archive", "reviewer", NOTE).status()).isEqualTo(200);
        assertThat(listed(id)).isFalse();
        var last = api.send("GET", TESTS + "/" + id + "/reviews", "learner", null).data().get(2);
        assertThat(last.path("action").asString()).isEqualTo("ARCHIVE");
        assertThat(last.path("note").asString()).isEqualTo("Question 3 has two right answers.");
    }

    @Test
    void returnsOnlyWhatWasRead() {
        String id = submitted("learner");
        String read = submission(id);
        assertThat(withdraw(id, "learner").status()).isEqualTo(200);
        assertThat(submit(id, "learner").status()).isEqualTo(200);
        var stale = review(id, "request-changes", "reviewer", returning(read, NOTE));
        assertThat(stale.status()).isEqualTo(409);
        assertThat(stale.error()).isEqualTo("SUBMISSION_OUTDATED");
        assertThat(review(id, "request-changes", "reviewer", NOTE).status()).isEqualTo(400);
        assertThat(status(id)).isEqualTo("IN_REVIEW");
        assertThat(actions()).containsExactly("SUBMIT", "WITHDRAW", "SUBMIT");
        assertThat(sendBack(id, "reviewer").status()).isEqualTo(200);
    }

    @Test
    void withdrawnTestLeavesTheQueue() {
        String id = submitted("learner");
        String read = submission(id);
        var step = withdraw(id, "learner");
        assertThat(step.status()).as(step.body().toString()).isEqualTo(200);
        assertThat(step.data().path("action").asString()).isEqualTo("WITHDRAW");
        assertThat(status(id)).isEqualTo("DRAFT");
        assertThat(api.send("GET", ADMIN_TESTS, "reviewer", null).data().isEmpty()).isTrue();
        for (var decision :
                List.of(
                        review(id, "publish", "reviewer", approving(read)),
                        review(id, "request-changes", "reviewer", returning(read, NOTE)))) {
            assertThat(decision.status()).isEqualTo(409);
            assertThat(decision.error()).isEqualTo("TEST_WITHDRAWN");
        }

        String fixed = reading().put("title", "Fixed").toString();
        assertThat(api.send("PUT", version(id, 0), "learner", fixed).status()).isEqualTo(200);
        assertThat(submit(id, "learner").status()).isEqualTo(200);
        assertThat(publish(id, "reviewer").status()).isEqualTo(200);
        assertThat(actions()).containsExactly("SUBMIT", "WITHDRAW", "SUBMIT", "PUBLISH");
        assertThat(
                        api.send("GET", ADMIN_TESTS + "/" + id + "/reviews", "reviewer", null)
                                .data()
                                .at("/1/actorName")
                                .asString())
                .isEqualTo("learner");
    }

    @Test
    void withdrawsOnlyWhatWaits() {
        String id = written("learner");
        assertThat(withdraw(id, "learner").error()).isEqualTo("TEST_NOT_EDITABLE");
        submit(id, "learner");
        sendBack(id, "reviewer");
        assertThat(withdraw(id, "learner").status()).isEqualTo(409);
        // Sent back is not taken back.
        assertThat(publish(id, "reviewer").error()).isEqualTo("TEST_NOT_EDITABLE");
        submit(id, "learner");
        publish(id, "reviewer");
        assertThat(withdraw(id, "learner").status()).isEqualTo(409);
        assertThat(actions()).containsExactly("SUBMIT", "REQUEST_CHANGES", "SUBMIT", "PUBLISH");
    }

    @Test
    void withdrawAndPublishDoNotMix() throws Exception {
        try (var pool = Executors.newFixedThreadPool(2)) {
            for (int round = 0; round < 10; round++) {
                String id = submitted("learner" + round);
                String author = "learner" + round;
                String read = submission(id);
                List<Callable<Reply>> calls =
                        List.of(
                                () -> withdraw(id, author),
                                () -> review(id, "publish", "reviewer", approving(read)));
                var results = pool.invokeAll(calls);
                var withdrawn = results.get(0).get();
                var published = results.get(1).get();
                assertThat(List.of(withdrawn.status(), published.status()))
                        .containsExactlyInAnyOrder(200, 409);
                boolean back = withdrawn.status() == 200;
                assertThat(back ? published.error() : withdrawn.error())
                        .isEqualTo(back ? "TEST_WITHDRAWN" : "TEST_NOT_EDITABLE");
                assertThat(status(id)).isEqualTo(back ? "DRAFT" : "PUBLISHED");
                assertThat(actions()).hasSize(2 * (round + 1));
            }
        }
    }
}
