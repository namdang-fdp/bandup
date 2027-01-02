package com.bandup.modules.intake;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.intake.api.IntakeEditor;
import com.bandup.modules.intake.api.IntakeItemApi;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

/**
 * A published test changed over MCP: a new version waits for a review, and learners see the old.
 */
class PublishedItemTest extends McpTestBase {
    private static final String QUESTION = "/data/sections/0/groups/0/questions/0";

    @Autowired IntakeEditor<SaveTestRequest> tests;
    @Autowired IntakeItemApi sent;

    String token;
    String id;

    @BeforeEach
    void publishATest() {
        token = token("learner", false);
        id = sentOne(token, submitted(with(packageOf("TEST", "a"), "one", reading())));
        publish(tests, id);
    }

    private JsonNode read() {
        return used(token, "get_item", id(id));
    }

    private static ObjectNode explained(JsonNode read, String text) {
        var change = update(read);
        ((ObjectNode) change.at(QUESTION + "/explanation")).put("vi", text);
        return change;
    }

    /** Every row of one version, as text. */
    private List<String> rows(String test) {
        return jdbc.queryForList(
                """
                SELECT t::text FROM content.test t WHERE id = ?1::uuid
                UNION ALL SELECT s::text FROM content.section s WHERE test_id = ?1::uuid
                UNION ALL SELECT g::text FROM content.question_group g
                    JOIN content.section s ON s.id = g.section_id WHERE test_id = ?1::uuid
                UNION ALL SELECT q::text FROM content.question q
                    JOIN content.question_group g ON g.id = q.group_id
                    JOIN content.section s ON s.id = g.section_id WHERE test_id = ?1::uuid
                UNION ALL SELECT m::text FROM content.media_asset m
                    LEFT JOIN content.question_group g ON g.id = m.group_id
                    JOIN content.section s ON s.id = COALESCE(m.section_id, g.section_id)
                    WHERE test_id = ?1::uuid
                """
                        .replace("?1", "'" + test + "'"),
                String.class);
    }

    private String version(String status) {
        return jdbc.queryForObject(
                "SELECT id::text FROM content.test WHERE status = ?", String.class, status);
    }

    private List<String> statuses() {
        return jdbc.queryForList("SELECT status FROM content.test ORDER BY id", String.class);
    }

    private String submission(String test) {
        return jdbc.queryForObject(
                "SELECT id::text FROM content.test_review WHERE test_id = ?::uuid"
                        + " AND action = 'SUBMIT' ORDER BY id DESC LIMIT 1",
                String.class,
                test);
    }

    /** On the web, as for every other test. */
    private void decide(String test, String step) {
        var body = JSON.createObjectNode().put("submissionId", submission(test)).put("note", "No");
        if (step.equals("publish")) body.remove("note");
        var reply =
                api.send(
                        "POST", ADMIN_TESTS + "/" + test + "/" + step, "reviewer", body.toString());
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
    }

    private String uploaded(String kind, String type, String text) throws IOException {
        var asked = JSON.createObjectNode().put("type", "TEST").put("kind", kind);
        return send(used(token, "prepare_upload", asked.put("contentType", type)), text);
    }

    private Map<String, String> files(String test) {
        Map<String, String> found = new TreeMap<>();
        jdbc.query(
                "SELECT m.kind, m.object_key FROM content.media_asset m"
                        + " LEFT JOIN content.question_group g ON g.id = m.group_id"
                        + " JOIN content.section s ON s.id = COALESCE(m.section_id, g.section_id)"
                        + " WHERE s.test_id = ?::uuid",
                row -> {
                    found.put(row.getString(1), row.getString(2));
                },
                test);
        return found;
    }

    @Test
    void aListeningTestKeepsItsRecordingAndPicture() throws IOException {
        jdbc.update("UPDATE content.test SET intake_item_id = NULL, status = 'ARCHIVED'");
        var listening =
                json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.LISTENING)));
        attach(listening.at("/sections/0"), "AUDIO", uploaded("AUDIO", "audio/mpeg", "sound"));
        attach(
                listening.at("/sections/0/groups/0"),
                "IMAGE",
                uploaded("IMAGE", "image/png", "pixels"));
        id = sentOne(token, submitted(with(packageOf("TEST", "b"), "one", listening)));
        publish(tests, id);
        String old = version("PUBLISHED");
        var before = rows(old);
        var files = files(old);
        var stored = stored();
        assertThat(files).containsOnlyKeys("AUDIO", "IMAGE");

        var read = read();
        var changed = used(token, "update_item", explained(read, "Vì người nói bảo vậy."));
        String next = version("IN_REVIEW");
        assertThat(files(next)).as("the same stored files").isEqualTo(files);
        assertThat(stored()).as("no copy").isEqualTo(stored);
        assertThat(rows(old)).isEqualTo(before);

        // The ids of the published version still name its files.
        var again = explained(read, "Lần hai.").put("version", changed.path("version").asString());
        used(token, "update_item", again);
        assertThat(files(next)).isEqualTo(files);

        decide(next, "publish");
        assertThat(files(next)).isEqualTo(files);
        assertThat(files(old)).isEqualTo(files);
        assertThat(paper(next).at("/sections/0/media")).hasSize(1);
        assertThat(paper(next).at("/sections/0/groups/0/media")).hasSize(1);
        assertThat(stored()).isEqualTo(stored);
    }

    @Test
    void learnersSeeTheOldVersionUntilAPersonAgrees() {
        String old = version("PUBLISHED");
        // What an administrator set on the published part, which no item carries.
        jdbc.update("UPDATE content.section SET topic = 'WORK' WHERE test_id = ?::uuid", old);
        var before = rows(old);
        var read = read();
        assertThat(read.path("state").asString()).isEqualTo("PUBLISHED");
        assertThat(read.path("version").asString()).isNotEmpty();
        assertThat(read.path("newVersion").isNull()).isTrue();
        String attempt = attempt(old);

        var changed = used(token, "update_item", explained(read, "Lời giải mới."));
        assertThat(changed.path("state").asString()).isEqualTo("PUBLISHED");
        assertThat(changed.path("newVersion").asString()).isEqualTo("IN_REVIEW");
        assertThat(changed.at(QUESTION + "/explanation/vi").asString()).isEqualTo("Lời giải mới.");
        assertThat(changed.path("findings")).as("its own old version is no copy").isEmpty();
        assertThat(rows(old)).isEqualTo(before);
        assertThat(statuses()).containsExactly("PUBLISHED", "IN_REVIEW");
        assertThat(api.send("GET", "/tests", "learner2", null).data()).hasSize(1);

        String next = version("IN_REVIEW");
        decide(next, "publish");
        assertThat(statuses()).containsExactly("ARCHIVED", "PUBLISHED");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT topic FROM content.section WHERE test_id = ?::uuid",
                                String.class,
                                next))
                .isEqualTo("WORK");
        var after = read();
        assertThat(after.path("state").asString()).isEqualTo("PUBLISHED");
        assertThat(after.path("newVersion").isNull()).isTrue();
        assertThat(after.path("data")).isEqualTo(changed.path("data"));
        var submitted = api.send("POST", "/attempts/" + attempt + "/submit", "learner2", null);
        assertThat(submitted.status()).as(submitted.body().toString()).isEqualTo(200);
    }

    private String attempt(String test) {
        String section =
                jdbc.queryForObject(
                        "SELECT id::text FROM content.section WHERE test_id = ?::uuid",
                        String.class,
                        test);
        var body = "{\"testId\":\"%s\",\"sectionIds\":[\"%s\"]}".formatted(test, section);
        var reply = api.send("POST", "/attempts", "learner2", body);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return reply.data().path("id").asString();
    }

    @Test
    void changingAgainChangesTheSameVersion() {
        var first = used(token, "update_item", explained(read(), "Lần một."));
        String next = version("IN_REVIEW");
        String seen = submission(next);
        assertThat(read()).isEqualTo(first);
        used(token, "update_item", explained(first, "Lần hai."));
        assertThat(version("IN_REVIEW")).isEqualTo(next);
        assertThat(statuses()).hasSize(2);
        assertThat(submission(next)).as("nobody approves what they did not see").isNotEqualTo(seen);
        assertThat(read().at(QUESTION + "/explanation/vi").asString()).isEqualTo("Lần hai.");
    }

    @Test
    void twoAtOnceMakeOneVersion() throws Exception {
        var read = read();
        try (var pool = Executors.newFixedThreadPool(2)) {
            var results =
                    pool.invokeAll(
                            List.<Callable<JsonNode>>of(
                                    () -> result(token, call("update_item", explained(read, "A"))),
                                    () ->
                                            result(
                                                    token,
                                                    call("update_item", explained(read, "B")))));
            var texts =
                    List.of(
                            results.get(0).get().at("/content/0/text").asString(),
                            results.get(1).get().at("/content/0/text").asString());
            assertThat(texts).filteredOn(text -> text.startsWith("ITEM_OUTDATED")).hasSize(1);
            assertThat(texts).filteredOn(text -> text.startsWith("{")).hasSize(1);
        }
        assertThat(statuses()).containsExactly("PUBLISHED", "IN_REVIEW");
    }

    @Test
    void aReturnedVersionIsSentAgain() {
        used(token, "update_item", explained(read(), "Lần một."));
        String next = version("IN_REVIEW");
        decide(next, "request-changes");
        var read = read();
        assertThat(read.path("state").asString()).isEqualTo("PUBLISHED");
        assertThat(read.path("newVersion").asString()).isEqualTo("DRAFT");
        assertThat(read.at(QUESTION + "/explanation/vi").asString()).isEqualTo("Lần một.");

        // Sending it for review fails, so the version stays as it was.
        failingReviews(() -> {
            result(token, call("update_item", explained(read, "Mất.")));
            assertThat(read()).isEqualTo(read);
        });
        var changed = used(token, "update_item", explained(read, "Lần hai."));
        assertThat(changed.path("newVersion").asString()).isEqualTo("IN_REVIEW");
        assertThat(version("IN_REVIEW")).isEqualTo(next);
    }

    @Test
    void aVersionMadeOnTheWebIsUsedButNotTheOneOfSomebodyElse() {
        String old = version("PUBLISHED");
        api.send("POST", ADMIN_TESTS + "/" + old + "/revisions", "reviewer2", null);
        assertThat(read().path("newVersion").isNull()).isTrue();
        var mine = api.send("POST", TESTS + "/" + old + "/revisions", "learner", null);
        assertThat(mine.status()).isEqualTo(201);
        var read = read();
        assertThat(read.path("newVersion").asString()).isEqualTo("DRAFT");
        used(token, "update_item", explained(read, "Mới."));
        assertThat(version("IN_REVIEW")).isEqualTo(mine.data().path("id").asString());
        assertThat(statuses()).hasSize(3);
    }

    @Test
    void theSameContentMakesNothing() {
        var read = read();
        var same = update(read);
        same.putArray("notes").addObject().put("text", "Nothing new");
        assertThat(used(token, "update_item", same)).isEqualTo(read);
        assertThat(statuses()).containsExactly("PUBLISHED");
    }

    private void failingReviews(Runnable step) {
        jdbc.execute(
                "ALTER TABLE content.test_review ADD CONSTRAINT broken CHECK (action <> 'SUBMIT')"
                        + " NOT VALID");
        try {
            step.run();
        } finally {
            jdbc.execute("ALTER TABLE content.test_review DROP CONSTRAINT broken");
        }
    }

    @Test
    void failuresLeaveNothingBehind() throws IOException {
        var read = read();
        var stored = stored();
        var broken = update(read);
        ((ObjectNode) broken.path("data")).putArray("sections");
        assertThat(refused(token, "update_item", broken)).startsWith("ITEM_REFUSED");

        var missing = explained(read, "Mới.");
        attach(missing.at("/data/sections/0"), "IMAGE", "tmp/nothing/here");
        assertThat(refused(token, "update_item", missing)).startsWith("UPLOAD_MISSING");

        var foreign = explained(read, "Mới.");
        media(foreign.at("/data/sections/0"))
                .addObject()
                .put("kind", "IMAGE")
                .put("id", unknownId());
        assertThat(refused(token, "update_item", foreign)).startsWith("ITEM_REFUSED");

        var late = explained(read, "Mới.");
        attach(late.at("/data/sections/0"), "AUDIO", uploaded("AUDIO", "audio/mpeg", "never used"));
        failingReviews(() ->
                assertThat(result(token, call("update_item", late)).path("isError").asBoolean())
                        .isTrue());
        assertThat(stored()).as("the new file is gone too").isEqualTo(stored);

        addDrafts("learner", 100);
        assertThat(refused(token, "update_item", explained(read, "Mới.")))
                .startsWith("TOO_MANY_DRAFTS");
        jdbc.update("DELETE FROM content.test WHERE title LIKE 'Draft %'");
        assertThat(statuses()).containsExactly("PUBLISHED");
        assertThat(read()).isEqualTo(read);
    }

    @Test
    void onlyTheSenderWhoMayWriteAndOnlyWhileItIsPublished() {
        var change = explained(read(), "Mới.");
        assertThat(refused(token("learner2", false), "update_item", change))
                .startsWith("NOT_FOUND");
        forbidWriting("learner");
        assertThat(refused(token, "update_item", change)).startsWith("FORBIDDEN");
        assertThat(statuses()).containsExactly("PUBLISHED");
        grant("learner", "USER");

        // Taken down while a new version waits: that one can never be published.
        used(token, "update_item", change);
        String next = version("IN_REVIEW");
        var waiting = read();
        api.send(
                "POST",
                ADMIN_TESTS + "/" + version("PUBLISHED") + "/archive",
                "reviewer",
                "{\"note\":\"Gone\"}");
        assertThat(statuses()).containsExactly("ARCHIVED", "IN_REVIEW");
        var read = read();
        assertThat(read.path("state").asString()).isEqualTo("ARCHIVED");
        assertThat(read.path("version").isNull()).isTrue();
        assertThat(read.path("newVersion").isNull()).isTrue();
        assertThat(read.at(QUESTION + "/explanation/vi").asString()).isNotEqualTo("Mới.");
        assertThat(refused(token, "update_item", explained(waiting, "Nữa.")))
                .startsWith("ITEM_NOT_EDITABLE");
        assertThat(refused(token, "delete_draft", id(id))).startsWith("ITEM_NOT_EDITABLE");
        assertThat(version("IN_REVIEW")).isEqualTo(next);
    }

    @Test
    void deletesOnlyANewVersionThatIsADraft() {
        assertThat(refused(token, "delete_draft", id(id)))
                .startsWith("ITEM_NOT_EDITABLE")
                .contains("PUBLISHED");
        var published = read();
        var change = explained(published, "Mới.");
        change.putArray("notes").addObject().put("text", "Not sure");
        used(token, "update_item", change);
        assertThat(refused(token, "delete_draft", id(id)))
                .startsWith("ITEM_NOT_EDITABLE")
                .contains("IN_REVIEW");
        decide(version("IN_REVIEW"), "request-changes");
        assertThat(used(token, "delete_draft", id(id)).path("state").asString())
                .isEqualTo("PUBLISHED");
        assertThat(statuses()).containsExactly("PUBLISHED");
        assertThat(read()).as("the note went with the version").isEqualTo(published);
    }

    @Test
    void otherModulesDoNotMakeVersions() {
        var learner = UUID.fromString(userId("learner"));
        assertThatThrownBy(() ->
                        sent.change(
                                learner,
                                false,
                                UUID.fromString(id),
                                SaveTestRequest.class,
                                test -> test))
                .hasMessageContaining("changed on the web only");
        assertThat(statuses()).containsExactly("PUBLISHED");
    }

    @Test
    void thePackageShowsBothButCountsOne() {
        String old = version("PUBLISHED");
        var change = explained(read(), "Mới.");
        change.putArray("notes").addObject().put("text", "Not sure");
        used(token, "update_item", change);
        String next = version("IN_REVIEW");
        String sent = jdbc.queryForObject("SELECT package_id::text FROM intake.item", String.class);

        var review = api.send("GET", "/admin/intake/packages/" + sent, "reviewer", null).data();
        assertThat(review.path("items")).hasSize(1);
        var item = review.at("/items/0");
        assertThat(item.at("/content/state").asString()).isEqualTo("PUBLISHED");
        assertThat(item.at("/content/contentId").asString()).isEqualTo(old);
        assertThat(item.at("/content/newVersion/contentId").asString()).isEqualTo(next);
        assertThat(item.at("/content/newVersion/state").asString()).isEqualTo("IN_REVIEW");
        assertThat(item.path("edited").asBoolean()).isFalse();
        assertThat(item.at("/findings/0/text").asString()).isEqualTo("Not sure");
        var row = api.send("GET", "/admin/intake/packages", "reviewer", null).data().get(0);
        assertThat(row.path("total").asInt()).isEqualTo(1);
        assertThat(row.path("published").asInt()).isEqualTo(1);
        assertThat(row.path("needsReview").asInt()).isZero();
        assertThat(
                        call("GET", PACKAGES + "/" + sent, token, null)
                                .data()
                                .at("/items/0/content/newVersion/contentId")
                                .asString())
                .isEqualTo(next);

        decide(next, "publish");
        item =
                api.send("GET", "/admin/intake/packages/" + sent, "reviewer", null)
                        .data()
                        .at("/items/0");
        assertThat(item.at("/content/contentId").asString()).isEqualTo(next);
        assertThat(item.at("/content/newVersion").isNull()).isTrue();
        assertThat(item.path("edited").asBoolean()).isFalse();
    }

    private String bookAndTopic(String test) {
        return jdbc.queryForObject(
                "SELECT concat_ws('|', t.book, t.book_test, s.topic) FROM content.test t"
                        + " JOIN content.section s ON s.test_id = t.id WHERE t.id = ?::uuid",
                String.class,
                test);
    }

    @Test
    void aNewVersionKeepsTheBookAndTheSubjectItIsNotToldAbout() {
        String old = version("PUBLISHED");
        jdbc.update(
                "UPDATE content.test SET book = 'Cambridge IELTS 14', book_test = 2"
                        + " WHERE id = ?::uuid",
                old);
        jdbc.update("UPDATE content.section SET topic = 'WORK' WHERE test_id = ?::uuid", old);
        var change = explained(read(), "Lời giải mới.");
        ((ObjectNode) change.path("data")).remove(List.of("book", "bookTest"));
        ((ObjectNode) change.at("/data/sections/0")).remove("topic");

        used(token, "update_item", change);

        assertThat(bookAndTopic(version("IN_REVIEW"))).isEqualTo("Cambridge IELTS 14|2|WORK");
    }
}
