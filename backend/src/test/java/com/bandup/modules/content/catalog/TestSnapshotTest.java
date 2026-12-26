package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.List;

/** "reviewer" writes the tests and "reviewer2" decides about them. */
class TestSnapshotTest extends CatalogApiTestBase {
    private static ObjectNode listening(String title) {
        return json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.LISTENING)))
                .put("title", title);
    }

    private ObjectNode listening(String title, String sound) throws IOException {
        var request = listening(title);
        attach(
                request.at("/sections/0"),
                "AUDIO",
                upload("reviewer", "AUDIO", "audio/mpeg", sound));
        return request;
    }

    /** Saves the draft again with another title, and its file or another one. */
    private void change(String id, String title, String sound) throws IOException {
        var request = sound == null ? listening(title) : listening(title, sound);
        if (sound == null)
            media(request.at("/sections/0"))
                    .addObject()
                    .put("kind", "AUDIO")
                    .put("id", read(id).at("/sections/0/media/0/id").asString());
        var reply = put(id, request);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
    }

    private void author(String id, String step) {
        var reply = api.send("POST", TESTS + "/" + id + "/" + step, "reviewer", null);
        assertThat(reply.status()).as(step + reply.body()).isEqualTo(200);
    }

    private void decide(String id, String step) {
        String submission =
                jdbc.queryForObject(
                        "SELECT id::text FROM content.test_review WHERE test_id = ?::uuid"
                                + " AND action = 'SUBMIT' ORDER BY id DESC LIMIT 1",
                        String.class,
                        id);
        var reply =
                api.send(
                        "POST",
                        ADMIN_TESTS + "/" + id + "/" + step,
                        "reviewer2",
                        "{\"submissionId\":\"" + submission + "\",\"note\":\"Fix it\"}");
        assertThat(reply.status()).as(step + reply.body()).isEqualTo(200);
    }

    private JsonNode previous(String id) {
        var reply = api.send("GET", ADMIN_TESTS + "/" + id + "/previous", "reviewer2", null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    private static String sound(JsonNode version) throws IOException {
        return ObjectStorageTest.get(version.at("/sections/0/media/0/url").asString()).text();
    }

    @Test
    void showsTheSubmissionBefore() throws IOException {
        var files = stored();
        String id = draft(listening("One", "first sound")).path("id").asString();
        author(id, "submit");
        var none = previous(id);
        assertThat(none.path("submission").isNull()).isTrue();
        assertThat(none.path("original").isNull()).isTrue();
        var submitted = api.send("GET", ADMIN_TESTS + "/" + id, "reviewer2", null).data();

        decide(id, "request-changes");
        change(id, "Draft in between", "sound nobody submitted");
        change(id, "Two", "second sound");
        author(id, "submit");
        var before = previous(id).path("submission");
        assertThat(before.path("title").asString()).isEqualTo("One");
        assertThat(before.path("at").asString()).isNotBlank();
        for (String same : List.of("groups", "content", "instructions", "partCode", "skill"))
            assertThat(before.at("/sections/0").path(same))
                    .as(same)
                    .isEqualTo(submitted.at("/sections/0").path(same));
        assertThat(sound(before)).isEqualTo("first sound");
        assertThat(before.toString()).doesNotContain("objectKey", "answerKey");
        assertThat(stored()).as("the draft in between left nothing").hasSize(files.size() + 2);
    }

    @Test
    void keepsTwoSubmissionsUntilPublished() throws IOException {
        var before = stored();
        String id = draft(listening("One", "1")).path("id").asString();
        author(id, "submit");
        decide(id, "request-changes");
        change(id, "Two", "2");
        author(id, "submit");
        decide(id, "request-changes");
        assertThat(count("test_snapshot")).isEqualTo(2);
        change(id, "Three", "3");
        author(id, "submit");
        assertThat(count("test_snapshot")).isEqualTo(2);
        assertThat(previous(id).at("/submission/title").asString()).isEqualTo("Two");
        assertThat(stored()).as("the first file is gone").hasSize(before.size() + 2);

        decide(id, "publish");
        assertThat(count("test_snapshot")).isZero();
        assertThat(count("test_snapshot_file")).isZero();
        assertThat(stored()).hasSize(before.size() + 1);
        assertThat(sound(read(id))).isEqualTo("3");
        assertThat(previous(id).path("submission").isNull()).isTrue();
    }

    @Test
    void withdrawingCannotHideAChange() throws IOException {
        String id = draft(listening("Returned", "1")).path("id").asString();
        author(id, "submit");
        decide(id, "request-changes");
        change(id, "Nobody read this", null);
        author(id, "submit");
        author(id, "withdraw");
        author(id, "submit");
        assertThat(previous(id).at("/submission/title").asString()).isEqualTo("Returned");
    }

    @Test
    void comparesWithAWithdrawnSubmissionWhenThereIsNoOther() throws IOException {
        String id = draft(listening("Withdrawn", "1")).path("id").asString();
        author(id, "submit");
        author(id, "withdraw");
        change(id, "Again", null);
        author(id, "submit");
        assertThat(previous(id).at("/submission/title").asString()).isEqualTo("Withdrawn");
    }

    @Test
    void newVersionIsComparedWithTheOriginal() throws IOException {
        String original = draft(listening("Original", "old")).path("id").asString();
        author(original, "submit");
        decide(original, "publish");
        String id =
                api.send("POST", TESTS + "/" + original + "/revisions", "reviewer", null)
                        .data()
                        .path("id")
                        .asString();
        change(id, "Better", "new");
        author(id, "submit");
        var versions = previous(id);
        assertThat(versions.path("submission").isNull()).isTrue();
        assertThat(versions.at("/original/title").asString()).isEqualTo("Original");
        assertThat(sound(versions.path("original"))).isEqualTo("old");

        decide(id, "request-changes");
        change(id, "Best", null);
        author(id, "submit");
        versions = previous(id);
        assertThat(versions.at("/submission/title").asString()).isEqualTo("Better");
        assertThat(versions.at("/original/title").asString()).isEqualTo("Original");
        decide(id, "publish");
        assertThat(sound(read(original))).isEqualTo("old");
    }

    @Test
    void deletingTheDraftDeletesFilesOnlySnapshotsUsed() throws IOException {
        var before = stored();
        String id = draft(listening("One", "1")).path("id").asString();
        author(id, "submit");
        author(id, "withdraw");
        change(id, "Two", "2");
        assertThat(stored()).hasSize(before.size() + 2);
        assertThat(api.send("DELETE", TESTS + "/" + id, "reviewer", null).status()).isEqualTo(200);
        assertThat(count("test_snapshot")).isZero();
        assertThat(count("test_snapshot_file")).isZero();
        assertThat(stored()).isEqualTo(before);
    }

    @Test
    void failedSubmissionLeavesNoSnapshot() {
        String id = draft(listening("No audio")).path("id").asString();
        assertThat(api.send("POST", TESTS + "/" + id + "/submit", "reviewer", null).status())
                .isEqualTo(422);
        assertThat(count("test_snapshot")).isZero();
    }

    @Test
    void onlyReviewersCompare() throws IOException {
        String id = draft(listening("One", "1")).path("id").asString();
        String path = ADMIN_TESTS + "/" + id + "/previous";
        assertThat(api.send("GET", path, "reviewer2", null).status()).isEqualTo(404);
        author(id, "submit");
        assertThat(api.send("GET", path, null, null).status()).isEqualTo(401);
        assertThat(api.send("GET", path, "learner", null).status()).isEqualTo(403);
        assertThat(api.send("GET", path, "reviewer2", null).status()).isEqualTo(200);
        String unknown = ADMIN_TESTS + "/" + unknownId() + "/previous";
        assertThat(api.send("GET", unknown, "reviewer2", null).status()).isEqualTo(404);
    }
}
