package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.service.TestCatalogService;
import com.bandup.modules.content.catalog.service.TestPublishingService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.util.ReflectionTestUtils;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

class TestPublishingTest extends CatalogApiTestBase {
    @Autowired TestPublishingService publishing;
    @Autowired TestCatalogService catalog;

    /** Needs no media, so it is complete as it is. */
    private static ObjectNode reading() {
        return json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.SKILL, Skill.READING)));
    }

    /** Empty when it worked, else the error code. */
    private static String code(Runnable step) {
        try {
            step.run();
            return "";
        } catch (ApiException e) {
            return ReflectionTestUtils.getField(e, "code").toString();
        }
    }

    /** As the author, who is "reviewer" in every test here. */
    private String submit(String id) {
        return code(() -> publishing.submit(actor("reviewer"), UUID.fromString(id)));
    }

    private String publish(String id) {
        return code(() -> publishing.publish(actor("reviewer2"), UUID.fromString(id)));
    }

    private UUID actor(String user) {
        return UUID.fromString(userId(user));
    }

    private String published(ObjectNode request) {
        String id = draft(request).path("id").asString();
        assertThat(submit(id)).isEmpty();
        assertThat(publish(id)).isEmpty();
        return id;
    }

    private JsonNode revise(String id) {
        var reply = api.send("POST", TESTS + "/" + id + "/revisions", "reviewer", null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return reply.data();
    }

    private List<String> listed() {
        return api.send("GET", "/tests", "learner", null)
                .data()
                .valueStream()
                .map(t -> t.path("id").asString())
                .toList();
    }

    private String status(String id) {
        return jdbc.queryForObject(
                "SELECT status FROM content.test WHERE id = ?::uuid", String.class, id);
    }

    private JsonNode paper(String id) {
        return JSON.valueToTree(catalog.paper(UUID.fromString(id)));
    }

    private List<Object> tree() {
        return List.of("section", "question_group", "question", "media_asset").stream()
                .<Object>map(table ->
                        jdbc.queryForList(
                                "SELECT t::text FROM content." + table + " t ORDER BY id",
                                String.class))
                .toList();
    }

    @Test
    void publishesCompleteTests() throws IOException {
        for (var test :
                List.of(
                        TestFixtures.vstep(TestKind.FULL, null),
                        TestFixtures.ielts(TestKind.FULL, null))) {
            var saved = draft(withMedia(json(TestFixtures.toRequest(test))));
            assertThat(saved.path("problems")).isEmpty();
            String id = saved.path("id").asString();
            assertThat(submit(id)).isEmpty();
            assertThat(listed()).doesNotContain(id);
            assertThat(publish(id)).isEmpty();
            var after = read(id);
            assertThat(after.path("status").asString()).isEqualTo("PUBLISHED");
            assertThat(after.path("publishedAt").isNull()).isFalse();
            assertThat(after.path("sections").size()).isEqualTo(12);
            assertThat(listed()).contains(id);
        }
    }

    @Test
    void refusesInvalidTests() {
        var request = reading();
        ((ArrayNode) request.path("sections")).remove(3);
        String id = draft(request).path("id").asString();
        assertThatThrownBy(() -> publishing.submit(actor("reviewer"), UUID.fromString(id)))
                .isInstanceOfSatisfying(ApiException.class, TestPublishingTest::expectMissingPart);
        assertThat(status(id)).isEqualTo("DRAFT");
        jdbc.update("UPDATE content.test SET status = 'IN_REVIEW'");
        assertThatThrownBy(() -> publishing.publish(actor("reviewer2"), UUID.fromString(id)))
                .isInstanceOfSatisfying(ApiException.class, TestPublishingTest::expectMissingPart);
        assertThat(status(id)).isEqualTo("IN_REVIEW");
        assertThat(listed()).isEmpty();
        assertThat(publish(unknownId())).isEqualTo("NOT_FOUND");
    }

    private static void expectMissingPart(ApiException e) {
        assertThat(ReflectionTestUtils.getField(e, "code")).hasToString("TEST_INVALID");
        assertThat(JSON.valueToTree(ReflectionTestUtils.getField(e, "details")).toString())
                .isEqualTo(
                        "{\"problems\":[{\"path\":\"READING_PASSAGE_4\",\"code\":\"PART_MISSING\"}]}");
    }

    @Test
    void everyStepNeedsItsState() {
        String id = draft(reading()).path("id").asString();
        UUID test = UUID.fromString(id);
        UUID author = actor("reviewer");
        UUID other = actor("reviewer2");
        record Step(String from, String to, Runnable run) {}
        var steps =
                List.of(
                        new Step("DRAFT", "IN_REVIEW", () -> publishing.submit(author, test)),
                        new Step("IN_REVIEW", "DRAFT", () -> publishing.returnToDraft(test)),
                        new Step("IN_REVIEW", "PUBLISHED", () -> publishing.publish(other, test)),
                        new Step("PUBLISHED", "ARCHIVED", () -> publishing.archive(test)));
        for (var step : steps)
            for (String from : List.of("DRAFT", "IN_REVIEW", "PUBLISHED", "ARCHIVED")) {
                jdbc.update("UPDATE content.test SET status = ?, published_at = now()", from);
                boolean allowed = from.equals(step.from());
                assertThat(code(step.run()))
                        .as(from + " to " + step.to())
                        .isEqualTo(allowed ? "" : "TEST_NOT_EDITABLE");
                assertThat(status(id)).isEqualTo(allowed ? step.to() : from);
            }
        UUID unknown = UUID.randomUUID();
        for (Runnable step :
                List.<Runnable>of(
                        () -> publishing.submit(author, unknown),
                        () -> publishing.submit(other, test),
                        () -> publishing.returnToDraft(unknown),
                        () -> publishing.publish(other, unknown),
                        () -> publishing.archive(unknown)))
            assertThat(code(step)).isEqualTo("NOT_FOUND");
    }

    @Test
    void authorsCannotPublish() {
        String id = draft(reading()).path("id").asString();
        submit(id);
        Runnable own = () -> publishing.publish(actor("reviewer"), UUID.fromString(id));
        assertThat(code(own)).isEqualTo("OWN_TEST");
        assertThat(status(id)).isEqualTo("IN_REVIEW");
        assertThat(publish(id)).isEmpty();

        // The author of a new version is whoever revised, not who wrote the original.
        String copy =
                api.send("POST", ADMIN_TESTS + "/" + id + "/revisions", "reviewer2", null)
                        .data()
                        .path("id")
                        .asString();
        publishing.submit(actor("reviewer2"), UUID.fromString(copy));
        assertThat(publish(copy)).isEqualTo("OWN_TEST");
        assertThat(code(() -> publishing.publish(actor("reviewer"), UUID.fromString(copy))))
                .isEmpty();
    }

    @Test
    void archivedLeavesTheList() {
        String id = published(reading());
        String next = revise(id).path("id").asString();
        assertThat(submit(next)).isEmpty();
        publishing.archive(UUID.fromString(id));
        assertThat(listed()).isEmpty();
        assertThat(paper(id).path("sections").size()).isEqualTo(4);
        assertThat(publish(next)).isEqualTo("TEST_OUTDATED");
        assertThat(status(next)).isEqualTo("IN_REVIEW");
    }

    @Test
    void publishedIsImmutable() {
        String id = published(reading());
        var before = tree();
        for (String status : List.of("PUBLISHED", "ARCHIVED", "IN_REVIEW")) {
            jdbc.update("UPDATE content.test SET status = ? WHERE id = ?::uuid", status, id);
            var reply = put(id, reading().put("title", "Changed"));
            assertThat(reply.status()).as(status).isEqualTo(409);
            assertThat(reply.error()).isEqualTo("TEST_NOT_EDITABLE");
            if (!status.equals("IN_REVIEW"))
                assertThat(publish(id)).as(status).isEqualTo("TEST_NOT_EDITABLE");
        }
        assertThat(tree()).isEqualTo(before);
        assertThat(read(id).path("title").asString()).isNotEqualTo("Changed");
        assertThat(publish(id)).as("a test in review can be published").isEmpty();
    }

    @Test
    void editAndSubmitDoNotMix() throws Exception {
        var broken = reading();
        ((ArrayNode) broken.path("sections")).remove(3);
        try (var pool = Executors.newFixedThreadPool(2)) {
            for (int round = 0; round < 20; round++) {
                String id = draft(reading()).path("id").asString();
                List<Callable<String>> calls =
                        List.of(() -> String.valueOf(put(id, broken).status()), () -> submit(id));
                var results = pool.invokeAll(calls);
                String edit = results.get(0).get();
                String submit = results.get(1).get();
                assertThat(edit + " " + submit).isIn("200 TEST_INVALID", "409 ");
                assertThat(status(id)).isEqualTo(submit.isEmpty() ? "IN_REVIEW" : "DRAFT");
                assertThat(read(id).path("sections").size()).isEqualTo(submit.isEmpty() ? 4 : 3);
                // Frees the author's room for the next round.
                jdbc.update("UPDATE content.test SET status = 'ARCHIVED', published_at = now()");
            }
        }
    }

    @Test
    void revisionCopiesTheTree() throws IOException {
        String id =
                published(
                        withMedia(
                                json(
                                        TestFixtures.toRequest(
                                                TestFixtures.ielts(
                                                        TestKind.SKILL, Skill.LISTENING)))));
        var original = read(id);
        String route = TESTS + "/" + id + "/revisions";
        assertThat(api.send("POST", route, null, null).status()).isEqualTo(401);
        assertThat(api.send("POST", route, "learner", null).status()).isEqualTo(404);
        var copy = revise(id);
        assertThat(copy.path("status").asString()).isEqualTo("DRAFT");
        assertThat(copy.path("derivedFromTestId").asString()).isEqualTo(id);
        assertThat(copy.path("publishedAt").isNull()).isTrue();
        assertThat(copy.path("problems")).isEmpty();
        assertThat(ids(copy))
                .doesNotContainAnyElementsOf(ids(original))
                .hasSameSizeAs(ids(original));
        assertThat(content(copy)).isEqualTo(content(original));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT created_by::text FROM content.test WHERE id = ?::uuid",
                                String.class,
                                copy.path("id").asString()))
                .isEqualTo(userId("reviewer"));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(DISTINCT object_key) * 2 = count(*) FROM content.media_asset",
                                Boolean.class))
                .as("both versions use the same files")
                .isTrue();
        assertThat(content(read(id))).isEqualTo(content(original));

        var refused =
                api.send(
                        "POST",
                        TESTS + "/" + copy.path("id").asString() + "/revisions",
                        "reviewer",
                        null);
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.error()).isEqualTo("TEST_NOT_EDITABLE");
        assertThat(
                        api.send("POST", TESTS + "/" + unknownId() + "/revisions", "reviewer", null)
                                .status())
                .isEqualTo(404);
    }

    private static List<String> ids(JsonNode test) {
        return test.path("sections").findValues("id").stream().map(JsonNode::asString).toList();
    }

    private static JsonNode content(JsonNode test) {
        var copy = test.path("sections").deepCopy();
        for (var node : copy.findParents("id")) ((ObjectNode) node).remove("id");
        for (var node : copy.findParents("id")) ((ObjectNode) node).remove("id");
        for (var node : copy.findParents("id")) ((ObjectNode) node).remove("id");
        for (var node : copy.findParents("url")) ((ObjectNode) node).remove("url");
        return copy;
    }

    @Test
    void revisionMediaDoesNotTouchTheOriginal() throws IOException {
        var request =
                json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.LISTENING)));
        String id = published(withMedia(request));
        var copy = revise(id);
        media(request.at("/sections/0")).removeAll();
        assertThat(put(copy.path("id").asString(), request).status()).isEqualTo(200);
        String url = paper(id).at("/sections/0/media/0/url").asString();
        assertThat(ObjectStorageTest.get(url).text()).isEqualTo("sound");
    }

    @Test
    void newVersionReplacesTheOld() {
        String old = published(reading());
        String next = revise(old).path("id").asString();
        assertThat(put(next, reading().put("title", "Second edition")).status()).isEqualTo(200);
        assertThat(listed()).containsExactly(old);
        assertThat(submit(next)).isEmpty();
        assertThat(publish(next)).isEmpty();
        assertThat(status(old)).isEqualTo("ARCHIVED");
        assertThat(listed()).containsExactly(next);
        assertThat(paper(old).path("title").asString()).isNotEqualTo("Second edition");
        assertThat(api.send("GET", "/tests/" + old, "learner", null).status()).isEqualTo(200);
        assertThat(api.send("POST", TESTS + "/" + old + "/revisions", "reviewer", null).error())
                .isEqualTo("TEST_NOT_EDITABLE");
    }

    @Test
    void secondRevisionIsOutdated() throws Exception {
        String old = published(reading());
        String a = revise(old).path("id").asString();
        String b = revise(old).path("id").asString();
        assertThat(submit(a) + submit(b)).isEmpty();
        List<Callable<String>> calls = List.of(() -> publish(a), () -> publish(b));
        try (var pool = Executors.newFixedThreadPool(2)) {
            var results = pool.invokeAll(calls);
            assertThat(List.of(results.get(0).get(), results.get(1).get()))
                    .containsExactlyInAnyOrder("", "TEST_OUTDATED");
        }
        assertThat(listed()).hasSize(1).isSubsetOf(a, b);
    }
}
