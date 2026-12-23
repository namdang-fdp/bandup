package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

class DeleteDraftTest extends CatalogApiTestBase {
    private static final List<String> TABLES =
            List.of(
                    "test",
                    "section",
                    "question_group",
                    "question",
                    "media_asset",
                    "test_review",
                    "import_job");

    private static ObjectNode listening() {
        return json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.LISTENING)));
    }

    private Reply delete(String id, String user) {
        return api.send("DELETE", TESTS + "/" + id, user, null);
    }

    private List<Integer> rows() {
        return TABLES.stream().map(this::count).toList();
    }

    private static String url(JsonNode test) {
        return test.at("/sections/0/media/0/url").asString();
    }

    @Test
    void deletesTheTreeAndItsFiles() throws IOException {
        var test = draft(withMedia(listening()));
        String id = test.path("id").asString();
        jdbc.update(
                "INSERT INTO content.test_review (id, test_id, action, actor_id, created_at)"
                        + " VALUES (gen_random_uuid(), ?::uuid, 'SUBMIT', gen_random_uuid(), now())",
                id);
        jdbc.update(
                "INSERT INTO content.import_job (id, source_type, status, test_id, requested_by, created_at, updated_at)"
                        + " VALUES (gen_random_uuid(), 'JSON', 'COMPLETED', ?::uuid, gen_random_uuid(), now(), now())",
                id);
        assertThat(rows()).doesNotContain(0);
        assertThat(ObjectStorageTest.get(url(test)).status()).isEqualTo(200);

        var reply = delete(id, "reviewer");
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        assertThat(reply.data().isNull() || reply.data().isMissingNode()).isTrue();
        assertThat(rows()).containsOnly(0);
        assertThat(ObjectStorageTest.get(url(test)).status()).isEqualTo(404);
        assertThat(delete(id, "reviewer").status()).isEqualTo(404);
    }

    @Test
    void refusesOtherStatesAndOwners() {
        String id = draft(listening()).path("id").asString();
        var before = rows();
        assertThat(delete(id, null).status()).isEqualTo(401);
        assertThat(delete(id, "learner")).isEqualTo(delete(unknownId(), "learner"));
        assertThat(delete(id, "reviewer2").status()).isEqualTo(404);
        forbidWriting("outsider");
        assertThat(delete(id, "outsider").status()).isEqualTo(403);
        for (String status : List.of("IN_REVIEW", "PUBLISHED", "ARCHIVED")) {
            jdbc.update(
                    "UPDATE content.test SET status = ?, published_at = now() WHERE id = ?::uuid",
                    status,
                    id);
            assertThat(delete(id, "reviewer").status()).as(status).isEqualTo(409);
            assertThat(delete(id, "reviewer").error()).isEqualTo("TEST_NOT_EDITABLE");
        }
        assertThat(rows()).isEqualTo(before);
    }

    @Test
    void keepsFilesOfThePublishedVersion() throws IOException {
        var original = draft(withMedia(listening()));
        String id = original.path("id").asString();
        jdbc.update(
                "UPDATE content.test SET status = 'PUBLISHED', published_at = now() WHERE id = ?::uuid",
                id);
        var copy = api.send("POST", TESTS + "/" + id + "/revisions", "reviewer", null).data();
        assertThat(delete(copy.path("id").asString(), "reviewer").status()).isEqualTo(200);
        assertThat(ObjectStorageTest.get(url(read(id))).text()).isEqualTo("sound");
    }

    @Test
    void deleteAndSaveDoNotMix() throws Exception {
        var before = stored();
        try (var pool = Executors.newFixedThreadPool(2)) {
            for (int round = 0; round < 15; round++) {
                String id = draft(listening()).path("id").asString();
                var edit = withMedia(listening());
                List<Callable<Integer>> calls =
                        List.of(
                                () -> delete(id, "reviewer").status(),
                                () -> put(id, edit).status());
                var results = pool.invokeAll(calls);
                assertThat(results.get(0).get()).isEqualTo(200);
                assertThat(results.get(1).get()).isIn(200, 404);
                assertThat(rows()).containsOnly(0);
            }
        }
        assertThat(stored()).as("no file is left behind").isEqualTo(before);
    }
}
