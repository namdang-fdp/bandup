package com.bandup.modules.intake;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.event.TestPublishedEvent;
import com.bandup.modules.intake.job.PackageActionJob;
import com.bandup.modules.intake.job.PackageUpkeepJob;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.function.Predicate;

class PackageReviewTest extends IntakeTestBase {
    private static final String REVIEWS = "/admin/intake/packages";
    private static final String NOTE = "Sai nguồn";

    @Autowired PackageUpkeepJob upkeep;
    @Autowired PackageActionJob actionJob;
    @Autowired ApplicationEventPublisher events;
    @Autowired TransactionTemplate transaction;

    @BeforeEach
    void forgetNotes() {
        NoteHandler.NOTES.clear();
        NoteHandler.TRIES.clear();
        NoteHandler.COPIED.clear();
        jdbc.update("DELETE FROM engagement.notification");
        jdbc.update("DELETE FROM platform.event_publication");
    }

    @AfterEach
    void openTheGate() {
        NoteHandler.gate.countDown();
    }

    /** Sends it as {@code sender} and returns its id. */
    private String notes(String sender, String... texts) {
        var request = submitted(packageOf("NOTE", "a"));
        for (int i = 0; i < texts.length; i++)
            with(request, "n" + i, JSON.createObjectNode().put("text", texts[i]));
        return sent(token(sender, false), request).path("id").asString();
    }

    private JsonNode review(String user, String id) {
        var reply = api.send("GET", REVIEWS + "/" + id, user, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    private Reply view(String user, String id, JsonNode item) {
        return api.send(
                "POST",
                REVIEWS + "/" + id + "/items/" + item.path("id").asString() + "/view",
                user,
                JSON.createObjectNode().set("revision", item.path("revision")).toString());
    }

    private void readSamples(String user, String id) {
        for (var item : review(user, id).path("items"))
            if (item.path("sample").asBoolean())
                assertThat(view(user, id, item).status()).isEqualTo(200);
    }

    /** With the revisions of {@code seen}. */
    private Reply act(String user, String id, String action, JsonNode seen, String note) {
        var body = JSON.createObjectNode();
        if (note != null) body.put("note", note);
        if (seen != null)
            for (var item : seen.path("items"))
                if (!item.path("revision").isNull())
                    body.withArray("items")
                            .addObject()
                            .put("id", item.path("id").asString())
                            .put("revision", item.path("revision").asString());
        return api.send("POST", REVIEWS + "/" + id + "/" + action, user, body.toString());
    }

    private JsonNode finished(String user, String id) {
        return await().atMost(Duration.ofSeconds(60))
                .pollInterval(Duration.ofMillis(100))
                .until(
                        () -> review(user, id),
                        found -> !found.at("/action/status").asString().equals("RUNNING"));
    }

    private JsonNode acted(String user, String id, String action, JsonNode seen, String note) {
        var reply = act(user, id, action, seen, note);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(202);
        // The queue looks every five seconds. Whoever takes the job out of it runs it, never both.
        int taken =
                jdbc.update(
                        "DELETE FROM platform.jobrunr_jobs"
                                + " WHERE state = 'ENQUEUED' AND jobasjson LIKE ?",
                        "%" + reply.data().path("id").asString() + "%");
        if (taken == 1) actionJob.run(UUID.fromString(reply.data().path("id").asString()));
        var found = finished(user, id);
        assertThat(found.at("/action/status").asString()).isEqualTo("COMPLETED");
        return found;
    }

    private JsonNode published(String user, String id) {
        readSamples(user, id);
        return acted(user, id, "publish", review(user, id), null);
    }

    private static long count(JsonNode review, String state) {
        return review.path("items")
                .valueStream()
                .filter(item -> item.at("/content/state").asString("").equals(state))
                .count();
    }

    private static String reason(JsonNode review, String ref) {
        String id = item(review, ref).path("id").asString();
        return review.at("/action/results")
                .valueStream()
                .filter(result -> result.path("itemId").asString().equals(id))
                .findFirst()
                .orElseThrow()
                .path("reason")
                .asString("");
    }

    private static UUID uuid(JsonNode item) {
        return UUID.fromString(item.path("id").asString());
    }

    @Test
    void sortsItemsForTheReviewer() {
        String id = notes("sender", "one", NoteHandler.DOUBTFUL, NoteHandler.REFUSED);
        var found = review("reviewer", id);
        assertThat(item(found, "n0").path("group").asString()).isEqualTo("PASSED");
        assertThat(item(found, "n1").path("group").asString()).isEqualTo("NEEDS_REVIEW");
        assertThat(item(found, "n2").path("group").asString()).isEqualTo("REJECTED");
        assertThat(found.at("/source/name").asString()).isEqualTo("A book");
        assertThat(found.path("tokenName").asString()).isEqualTo("sender script");
        assertThat(found.path("senderName").asString()).isEqualTo("sender");
        assertThat(found.path("mayPublish").asBoolean()).isTrue();

        var row = api.send("GET", REVIEWS, "reviewer", null).data().get(0);
        assertThat(row.path("id").asString()).isEqualTo(id);
        assertThat(row.path("total").asInt()).isEqualTo(3);
        assertThat(row.path("passed").asInt()).isEqualTo(1);
        assertThat(row.path("needsReview").asInt()).isEqualTo(1);
        assertThat(row.path("rejected").asInt()).isEqualTo(1);
        assertThat(row.path("published").asInt()).isZero();
    }

    @Test
    void onlyReviewersSeeOnlyWhatWasSubmitted() {
        String own =
                sent(token("sender", false), with(packageOf("NOTE", "b"), "n0", note()))
                        .path("id")
                        .asString();
        assertThat(api.send("GET", REVIEWS + "/" + own, "reviewer", null).status()).isEqualTo(404);
        assertThat(api.send("GET", REVIEWS, "reviewer", null).data()).isEmpty();
        String id = notes("sender", "one");
        for (String path : List.of("", "/" + id)) {
            assertThat(api.send("GET", REVIEWS + path, "sender", null).status()).isEqualTo(403);
            assertThat(call("GET", REVIEWS + path, token("reviewer", false), null).status())
                    .as("a token never reviews")
                    .isEqualTo(401);
        }
        assertThat(act("sender", id, "publish", review("reviewer", id), null).status())
                .isEqualTo(403);
    }

    private static JsonNode note() {
        return JSON.createObjectNode().put("text", "a note");
    }

    @Test
    void needsEverySampleOfThisReviewer() {
        String id = notes("sender", "one", "two", "three", "four", "five");
        var seen = review("reviewer", id);
        assertThat(seen.at("/samples/needed").asInt()).isEqualTo(3);
        var refused = act("reviewer", id, "publish", seen, null);
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.error()).isEqualTo("SAMPLES_UNREAD");

        readSamples("reviewer", id);
        assertThat(review("reviewer", id).at("/samples/read").asInt()).isEqualTo(3);
        assertThat(review("reviewer2", id).at("/samples/read").asInt()).isZero();
        assertThat(act("reviewer2", id, "publish", seen, null).error()).isEqualTo("SAMPLES_UNREAD");

        // Sent again: what the reviewer read is not what waits now.
        var sample =
                seen.path("items")
                        .valueStream()
                        .filter(item -> item.path("sample").asBoolean())
                        .findFirst()
                        .orElseThrow();
        NoteHandler.change(uuid(sample), "IN_REVIEW", UUID.randomUUID(), 0);
        assertThat(act("reviewer", id, "publish", seen, null).error()).isEqualTo("SAMPLES_UNREAD");
        assertThat(view("reviewer", id, sample).status()).isEqualTo(409);

        var found = published("reviewer", id);
        assertThat(count(found, "PUBLISHED")).isEqualTo(5);
    }

    @Test
    void aSamplePublishedOnItsOwnStillCounts() {
        String id = notes("sender", "one", "two", "three", "four", "five");
        readSamples("reviewer", id);
        for (var item : review("reviewer", id).path("items"))
            if (item.path("sample").asBoolean())
                NoteHandler.change(uuid(item), "PUBLISHED", null, 0);
        assertThat(review("reviewer", id).at("/samples/read").asInt()).isEqualTo(3);
        assertThat(review("reviewer2", id).at("/samples/needed").asInt()).isEqualTo(2);
        assertThat(review("reviewer2", id).at("/samples/read").asInt()).isZero();
    }

    @Test
    void needsReviewItemsStayBehind() {
        String id = notes("sender", "one", NoteHandler.DOUBTFUL);
        var found = published("reviewer", id);
        assertThat(item(found, "n0").at("/content/state").asString()).isEqualTo("PUBLISHED");
        assertThat(item(found, "n1").at("/content/state").asString()).isEqualTo("IN_REVIEW");
        assertThat(reason(found, "n1")).isEqualTo("NEEDS_REVIEW");
    }

    @Test
    void editedOrWithdrawnItemsAreSkippedWithAReason() {
        String id = notes("sender", "one", "two", "three", "four", "five", "six");
        readSamples("reviewer", id);
        var seen = review("reviewer", id);
        var others =
                seen.path("items")
                        .valueStream()
                        .filter(item -> !item.path("sample").asBoolean())
                        .toList();
        NoteHandler.change(uuid(others.get(0)), "IN_REVIEW", UUID.randomUUID(), 1);
        NoteHandler.change(uuid(others.get(1)), "DRAFT", null, 0);
        NoteHandler.NOTES.remove(uuid(others.get(2)));
        var found = acted("reviewer", id, "publish", seen, null);
        assertThat(reason(found, others.get(0).path("ref").asString())).isEqualTo("CHANGED");
        assertThat(reason(found, others.get(1).path("ref").asString())).isEqualTo("NOT_WAITING");
        assertThat(reason(found, others.get(2).path("ref").asString())).isEqualTo("DELETED");
        assertThat(count(found, "PUBLISHED")).isEqualTo(3);
        assertThat(item(found, others.get(0).path("ref").asString()).path("group").asString())
                .as("edited since the machine looked")
                .isEqualTo("NEEDS_REVIEW");
    }

    @Test
    void singlePublishMeanwhileIsNotAnError() {
        String id = notes("sender", "one", "two");
        readSamples("reviewer", id);
        var seen = review("reviewer", id);
        NoteHandler.change(uuid(item(seen, "n1")), "PUBLISHED", null, 0);
        var found = acted("reviewer", id, "publish", seen, null);
        assertThat(count(found, "PUBLISHED")).isEqualTo(2);
        assertThat(found.at("/action/results")).allMatch(result -> result.path("done").asBoolean());
        assertThat(reason(found, "n1")).isEqualTo("ALREADY_PUBLISHED");
    }

    @Test
    void reviewersCannotPublishTheirOwnPackage() {
        String id = notes("reviewer", "one");
        assertThat(review("reviewer", id).path("mayPublish").asBoolean()).isFalse();
        readSamples("reviewer", id);
        var refused = act("reviewer", id, "publish", review("reviewer", id), null);
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.error()).isEqualTo("OWN_PACKAGE");
        assertThat(count(published("reviewer2", id), "PUBLISHED")).isEqualTo(1);
    }

    @Test
    void administratorsMay() {
        grant("admin", "ADMIN");
        String id = notes("admin", "one");
        assertThat(count(published("admin", id), "PUBLISHED")).isEqualTo(1);
        assertThat(notifications("admin")).isEmpty();
    }

    @Test
    void twoReviewersStartOneAction() {
        String id = notes("sender", "one");
        readSamples("reviewer", id);
        readSamples("reviewer2", id);
        var seen = review("reviewer", id);
        NoteHandler.gate = new CountDownLatch(1);
        assertThat(act("reviewer", id, "publish", seen, null).status()).isEqualTo(202);
        for (String action : List.of("publish", "return", "retract")) {
            var second =
                    act(
                            "reviewer2",
                            id,
                            action,
                            action.equals("retract") ? null : seen,
                            action.equals("publish") ? null : NOTE);
            assertThat(second.status()).as(action).isEqualTo(409);
            assertThat(second.error()).as(action).isEqualTo("PACKAGE_BUSY");
        }
        NoteHandler.gate.countDown();
        assertThat(count(finished("reviewer2", id), "PUBLISHED")).isEqualTo(1);
    }

    @Test
    void aLostActionFreesThePackage() {
        String id = notes("sender", "one");
        published("reviewer", id);
        jdbc.update(
                "UPDATE intake.package_action SET status = 'RUNNING',"
                        + " updated_at = now() - interval '29 minutes'");
        upkeep.run();
        assertThat(review("reviewer", id).at("/action/status").asString()).isEqualTo("RUNNING");
        jdbc.update("UPDATE intake.package_action SET updated_at = now() - interval '31 minutes'");
        upkeep.run();
        assertThat(review("reviewer", id).at("/action/status").asString()).isEqualTo("FAILED");
        acted("reviewer", id, "retract", null, NOTE);
    }

    @Test
    void secondCopyIsNotPublished() {
        String id = notes("sender", "one", "two");
        readSamples("reviewer", id);
        NoteHandler.COPIED.add("two");
        var found = acted("reviewer", id, "publish", review("reviewer", id), null);
        assertThat(count(found, "PUBLISHED")).isEqualTo(1);
        assertThat(reason(found, "n1")).isEqualTo("DUPLICATE");
        assertThat(item(found, "n1").path("group").asString()).isEqualTo("NEEDS_REVIEW");
        assertThat(finding(item(found, "n1"))).isEqualTo("DUPLICATE");
    }

    @Test
    void returnsManyWithOneNote() {
        String id = notes("sender", "one", NoteHandler.DOUBTFUL, "three");
        var seen = review("reviewer", id);
        assertThat(act("reviewer", id, "return", seen, null).status()).isEqualTo(400);
        assertThat(act("reviewer", id, "return", seen, " ").status()).isEqualTo(400);
        var foreign = (ObjectNode) seen.deepCopy();
        ((ObjectNode) foreign.at("/items/0")).put("id", unknownId());
        assertThat(act("reviewer", id, "return", foreign, NOTE).status()).isEqualTo(404);
        var found = acted("reviewer", id, "return", seen, NOTE);
        assertThat(count(found, "DRAFT")).isEqualTo(3);
        var told = notifications("sender");
        assertThat(told).hasSize(1);
        assertThat(told.at("/0/type").asString()).isEqualTo("PACKAGE_RETURNED");
        assertThat(told.at("/0/note").asString()).isEqualTo(NOTE);
        assertThat(told.at("/0/itemCount").asInt()).isEqualTo(3);
        assertThat(told.at("/0/packageId").asString()).isEqualTo(id);
        assertThat(told.toString()).doesNotContain("reviewer");
    }

    private JsonNode notifications(String user) {
        await().atMost(Duration.ofSeconds(10))
                .until(() ->
                        jdbc.queryForObject(
                                        "SELECT count(*) FROM platform.event_publication"
                                                + " WHERE listener_id LIKE '%engagement%'",
                                        Integer.class)
                                == 0);
        return api.send("GET", "/notifications?size=50", user, null).data();
    }

    private static ObjectNode reading(String title) {
        var test = json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)));
        test.put("title", title);
        for (var question : test.at("/sections/0/groups/0/questions"))
            ((ObjectNode) question.path("prompt"))
                    .put(
                            "text",
                            "Question %s of the passage about %s"
                                    .formatted(question.path("number").asString(), title));
        return test;
    }

    private String tests(String token, String senderRef, int count) {
        var request = submitted(packageOf("TEST", senderRef));
        for (int i = 0; i < count; i++) with(request, "t" + i, reading("river " + i));
        return sent(token, request).path("id").asString();
    }

    private String single(String test, String action, String user) {
        String submission =
                jdbc.queryForObject(
                        "SELECT id::text FROM content.test_review WHERE test_id = ?::uuid"
                                + " AND action = 'SUBMIT' ORDER BY id DESC LIMIT 1",
                        String.class,
                        test);
        var reply =
                api.send(
                        "POST",
                        ADMIN_TESTS + "/" + test + "/" + action,
                        user,
                        "{\"submissionId\":\"" + submission + "\"}");
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return test;
    }

    @Test
    void fortyTestsSendOneNotification() {
        String id = tests(bulkToken(), "a", 40);
        assertThat(review("reviewer", id).at("/samples/needed").asInt()).isEqualTo(4);
        assertThat(count(published("reviewer", id), "PUBLISHED")).isEqualTo(40);
        var told = notifications("admin");
        assertThat(told).hasSize(1);
        assertThat(told.at("/0/type").asString()).isEqualTo("PACKAGE_PUBLISHED");
        assertThat(told.at("/0/title").asString()).isEqualTo("Package a");
        assertThat(told.at("/0/itemCount").asInt()).isEqualTo(40);

        // The same content under another name was sent before the first one was published.
        assertThat(count(acted("reviewer", id, "retract", null, NOTE), "ARCHIVED")).isEqualTo(40);
        assertThat(notifications("admin").at("/0/type").asString()).isEqualTo("PACKAGE_RETRACTED");
    }

    @Test
    void theSameTestsInTwoPackagesAreOnlyPublishedOnce() {
        String first = tests(token("sender", false), "a", 3);
        String second = tests(token("sender", false), "b", 3);
        assertThat(count(published("reviewer", first), "PUBLISHED")).isEqualTo(3);
        var found = published("reviewer", second);
        assertThat(count(found, "IN_REVIEW")).isEqualTo(3);
        assertThat(reason(found, "t0")).isEqualTo("DUPLICATE");
        assertThat(item(found, "t0").at("/findings/0/text").asString())
                .isEqualTo("10/10 · river 0");
    }

    @Test
    void singlePublishStillNotifies() {
        String id = tests(token("sender", false), "a", 2);
        String test = item(review("reviewer", id), "t0").at("/content/contentId").asString();
        single(test, "publish", "reviewer");
        assertThat(notifications("sender").at("/0/type").asString()).isEqualTo("TEST_PUBLISHED");
        assertThat(count(review("reviewer", id), "PUBLISHED")).isEqualTo(1);
    }

    @Test
    void oldEventsWithoutAPackageStillWork() {
        String author = userId("sender");
        var old =
                "{\"id\":\"%s\",\"testId\":\"%s\",\"authorId\":\"%s\",\"title\":\"Old\",\"byAuthor\":false,\"publishedAt\":\"%s\"}"
                        .formatted(unknownId(), unknownId(), author, Instant.now());
        var event = JSON.readValue(old, TestPublishedEvent.class);
        assertThat(event.packageId()).isNull();
        transaction.executeWithoutResult(status -> events.publishEvent(event));
        assertThat(notifications("sender")).hasSize(1);
    }

    @Test
    void retractTakesDownTheNewVersionTooAndKeepsAttempts() {
        String token = token("sender", false);
        String id = tests(token, "a", 1);
        String first = item(published("reviewer", id), "t0").at("/content/contentId").asString();
        String attempt = attempt(first);
        String second =
                api.send("POST", TESTS + "/" + first + "/revisions", "sender", null)
                        .data()
                        .path("id")
                        .asString();
        api.send("POST", TESTS + "/" + second + "/submit", "sender", null);
        single(second, "publish", "reviewer");

        assertThat(act("reviewer", id, "retract", null, null).status()).isEqualTo(400);
        var found = acted("reviewer", id, "retract", null, NOTE);
        assertThat(item(found, "t0").at("/content/contentId").asString()).isEqualTo(second);
        assertThat(count(found, "ARCHIVED")).isEqualTo(1);
        assertThat(api.send("GET", "/tests", "learner2", null).data()).isEmpty();
        assertThat(api.send("GET", "/attempts/" + attempt, "learner", null).status())
                .isEqualTo(200);
    }

    private String attempt(String test) {
        String section =
                jdbc.queryForObject(
                        "SELECT id::text FROM content.section WHERE test_id = ?::uuid",
                        String.class,
                        test);
        var reply =
                api.send(
                        "POST",
                        "/attempts",
                        "learner",
                        "{\"testId\":\"%s\",\"sectionIds\":[\"%s\"]}".formatted(test, section));
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return reply.data().path("id").asString();
    }

    @Test
    void flagsNameTheirPackage() {
        String id = tests(token("sender", false), "a", 1);
        String test = item(published("reviewer", id), "t0").at("/content/contentId").asString();
        String other = stored(reading("a lonely hill"), "PUBLISHED");
        for (String flagged : List.of(test, other))
            assertThat(
                            api.send(
                                            "POST",
                                            "/attempts/" + attempt(flagged) + "/flags",
                                            "learner",
                                            "{\"reason\":\"TYPO\"}")
                                    .status())
                    .isEqualTo(200);
        var flags = api.send("GET", "/admin/flags", "reviewer2", null).data();
        Predicate<JsonNode> ours = flag -> flag.path("testId").asString().equals(test);
        assertThat(flags).hasSize(2);
        for (var flag : flags) {
            assertThat(flag.path("packageId").asString(null))
                    .isEqualTo(ours.test(flag) ? id : null);
            assertThat(flag.path("packageTitle").asString(null))
                    .isEqualTo(ours.test(flag) ? "Package a" : null);
        }
    }
}
