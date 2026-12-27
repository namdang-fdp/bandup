package com.bandup.modules.practice.speaking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.infrastructure.storage.StorageStack;
import com.bandup.modules.practice.speaking.job.SpeakingUpkeepJob;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import okhttp3.Request;

class ExaminerTest extends SpeakingTestBase {
    private static final String EXAMINERS = "/speaking/examiners";
    private static final String VOICE = "en-GB-SoniaNeural";

    @Autowired SpeakingUpkeepJob upkeep;

    @BeforeEach
    void resetBlender() {
        AVATARS.reset();
    }

    /** Reads the upload and writes a result, as Blender does. */
    private static AiServer.Reply blender(AiServer.Call call) {
        try {
            var source =
                    HTTP.send(
                            HttpRequest.newBuilder(
                                            URI.create(call.body().path("source").asString()))
                                    .build(),
                            HttpResponse.BodyHandlers.ofString());
            var target =
                    HTTP.send(
                            HttpRequest.newBuilder(
                                            URI.create(call.body().path("target").asString()))
                                    .PUT(
                                            HttpRequest.BodyPublishers.ofString(
                                                    "vrm of " + source.body()))
                                    .build(),
                            HttpResponse.BodyHandlers.discarding());
            if (target.statusCode() != 200) return AiServer.error(503, "TARGET");
        } catch (IOException | InterruptedException e) {
            return AiServer.error(503, "STORAGE");
        }
        return new AiServer.Reply(200, "{\"success\":true,\"data\":{\"bytes\":12}}");
    }

    private Reply send(String user, String method, String path, String body) {
        return api.send(method, EXAMINERS + path, user, body);
    }

    private String uploaded(String user) throws IOException {
        var form = send(user, "POST", "/uploads", null).data();
        Map<String, String> fields = new HashMap<>();
        form.path("fields")
                .properties()
                .forEach(field -> fields.put(field.getKey(), field.getValue().asString()));
        var upload =
                new ObjectStorage.Upload(
                        form.path("key").asString(),
                        form.path("url").asString(),
                        fields,
                        Instant.parse(form.path("expiresAt").asString()));
        assertThat(ObjectStorageTest.post(upload, "glb".getBytes()).status()).isEqualTo(204);
        return upload.key();
    }

    private static String named(String name, String voice, String upload) {
        var body = JSON.createObjectNode().put("name", name).put("voice", voice);
        if (upload != null) body.put("uploadKey", upload);
        return body.toString();
    }

    private JsonNode create(String user, String name) throws IOException {
        var reply = send(user, "POST", "", named(name, VOICE, uploaded(user)));
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(202);
        return reply.data();
    }

    private String ready(String user, String name) throws IOException {
        AVATARS.answer = ExaminerTest::blender;
        String id = id(create(user, name));
        awaitStatus(id, "READY");
        return id;
    }

    private void awaitStatus(String id, String status) {
        await().atMost(Duration.ofSeconds(30))
                .until(() ->
                        jdbc.queryForObject(
                                        "SELECT status FROM practice.examiner WHERE id = ?::uuid",
                                        String.class,
                                        id)
                                .equals(status));
    }

    private JsonNode seen(String user, String id) {
        return send(user, "GET", "", null)
                .data()
                .path("examiners")
                .valueStream()
                .filter(examiner -> id(examiner).equals(id))
                .findFirst()
                .orElse(null);
    }

    private static String heard(String url) throws IOException {
        try (var reply =
                StorageStack.http().newCall(new Request.Builder().url(url).build()).execute()) {
            return reply.code() + " " + reply.body().string();
        }
    }

    @Test
    void anUploadBecomesAFaceForTheRoom() throws Exception {
        String id = ready("learner", "Cô Lan");
        var examiner = seen("learner", id);
        assertThat(examiner.path("name").asString()).isEqualTo("Cô Lan");
        assertThat(examiner.path("mine").asBoolean()).isTrue();
        assertThat(examiner.path("shared").asBoolean()).isFalse();
        assertThat(examiner.path("modelBytes").asLong()).isEqualTo(12);
        assertThat(heard(examiner.path("modelUrl").asString())).isEqualTo("200 vrm of glb");
        assertThat(send("learner", "GET", "", null).data().path("left").asInt()).isEqualTo(4);
        // The export itself is not kept.
        assertThat(jdbc.queryForObject("SELECT source_key FROM practice.examiner", String.class))
                .isNull();
        assertThat(AVATARS.calls.getFirst().authorization()).isEqualTo("Bearer " + AiServer.KEY);

        var request =
                JSON.createObjectNode()
                        .put("testId", published(vstepSpeaking()))
                        .put("mode", "PRACTICE")
                        .put("examinerId", id);
        var session = api.send("POST", SESSIONS, "learner", request.toString()).data();
        assertThat(session.at("/examiner/id").asString()).isEqualTo(id);
        assertThat(entered(id(session)).path("voice").asString()).isEqualTo(VOICE);

        // A deleted face leaves the session alone.
        String model = examiner.path("modelUrl").asString();
        assertThat(send("learner", "DELETE", "/" + id, null).status()).isEqualTo(204);
        assertThat(read(id(session)).path("examiner").isNull()).isTrue();
        assertThat(heard(model)).startsWith("404");
    }

    @Test
    void aFaceGetsItsPicture() throws Exception {
        String id = ready("learner", "Cô Lan");
        await().atMost(Duration.ofSeconds(30))
                .until(() -> !seen("learner", id).path("portraitUrl").isNull());
        assertThat(heard(seen("learner", id).path("portraitUrl").asString()))
                .isEqualTo("200 vrm of vrm of glb");
        String picture = seen("learner", id).path("portraitUrl").asString();
        send("learner", "DELETE", "/" + id, null);
        assertThat(heard(picture)).startsWith("404");
    }

    @Test
    void aFaceWithoutAPictureStillWorksAndIsAskedForAFewTimesOnly() throws Exception {
        AVATARS.answer =
                call ->
                        call.path().endsWith("/portraits")
                                ? AiServer.error(503, "BLENDER_KILLED")
                                : blender(call);
        String id = id(create("learner", "Shy"));
        awaitStatus(id, "READY");
        for (int tries = 1; tries <= 3; tries++) {
            int now = tries;
            await().atMost(Duration.ofSeconds(30))
                    .until(() ->
                            jdbc.queryForObject(
                                            "SELECT portrait_tries FROM practice.examiner",
                                            Integer.class)
                                    == now);
            // The one that is on its way is not asked for twice.
            upkeep.run();
            jdbc.update("UPDATE practice.examiner SET updated_at = now() - interval '1 hour'");
            upkeep.run();
        }
        upkeep.run();
        assertThat(AVATARS.calls.stream().filter(call -> call.path().endsWith("/portraits")))
                .hasSize(3);
        assertThat(seen("learner", id).path("portraitUrl").isNull()).isTrue();
    }

    @Test
    void aPrivateFaceIsNobodyElses() throws Exception {
        String id = ready("learner", "Mine");
        assertThat(seen("somebody", id)).isNull();
        assertThat(send("somebody", "PUT", "/" + id, named("Theirs", VOICE, null)).status())
                .isEqualTo(404);
        assertThat(send("somebody", "DELETE", "/" + id, null).status()).isEqualTo(404);
        assertThat(send(null, "GET", "", null).status()).isEqualTo(401);
        subscribe("somebody", "PRO");
        var request =
                JSON.createObjectNode()
                        .put("testId", published(vstepSpeaking()))
                        .put("mode", "EXAM")
                        .put("examinerId", id);
        assertThat(api.send("POST", SESSIONS, "somebody", request.toString()).status())
                .isEqualTo(404);
        var renamed =
                send("learner", "PUT", "/" + id, named("New", "en-US-GuyNeural", null)).data();
        assertThat(renamed.path("name").asString()).isEqualTo("New");
        assertThat(renamed.path("voice").asString()).isEqualTo("en-US-GuyNeural");
    }

    @Test
    void onlyAPublisherSharesAFace() throws Exception {
        String id = ready("reviewer", "House");
        String body = "{\"shared\":true}";
        assertThat(send("learner", "PUT", "/" + id + "/shared", body).status()).isEqualTo(403);
        assertThat(send("reviewer", "PUT", "/" + id + "/shared", body).status()).isEqualTo(200);
        var seen = seen("learner", id);
        assertThat(seen.path("shared").asBoolean()).isTrue();
        assertThat(seen.path("mine").asBoolean()).isFalse();
        // Shared is not owned.
        assertThat(send("learner", "DELETE", "/" + id, null).status()).isEqualTo(404);

        String mine = ready("learner", "Learner's");
        assertThat(send("reviewer", "PUT", "/" + mine + "/shared", body).status()).isEqualTo(404);
    }

    @Test
    void aFileThatIsNoAvatarFailsWithItsReason() throws Exception {
        AVATARS.answer = call -> AiServer.error(422, "NO_FACE_ANIMATION");
        String id = id(create("learner", "Broken"));
        awaitStatus(id, "FAILED");
        assertThat(seen("learner", id).path("error").asString()).isEqualTo("NO_FACE_ANIMATION");
        assertThat(seen("learner", id).path("modelUrl").isNull()).isTrue();
        assertThat(AVATARS.calls).hasSize(1);
        var request =
                JSON.createObjectNode()
                        .put("testId", published(vstepSpeaking()))
                        .put("mode", "EXAM")
                        .put("examinerId", id);
        assertThat(api.send("POST", SESSIONS, "learner", request.toString()).error())
                .isEqualTo("EXAMINER_NOT_READY");
    }

    @Test
    void aConversionThatNeverEndsIsGivenUp() throws Exception {
        String id = id(create("learner", "Slow"));
        await().atMost(Duration.ofSeconds(30)).until(() -> !AVATARS.calls.isEmpty());
        jdbc.update("UPDATE practice.examiner SET created_at = now() - interval '2 hours'");
        upkeep.run();
        assertThat(seen("learner", id).path("error").asString()).isEqualTo("TIMEOUT");
    }

    @Test
    void whatIsRefused() throws Exception {
        String upload = uploaded("learner");
        assertThat(send("learner", "POST", "", named("A", "en-US-Fake", upload)).status())
                .isEqualTo(400);
        assertThat(send("learner", "POST", "", named(" ", VOICE, upload)).status()).isEqualTo(400);
        assertThat(send("learner", "POST", "", named("A\u0007b", VOICE, upload)).status())
                .isEqualTo(400);
        assertThat(send("somebody", "POST", "", named("A", VOICE, upload)).status()).isIn(403, 404);

        for (int i = 0; i < 5; i++)
            jdbc.update(
                    "INSERT INTO practice.examiner (id, owner_id, name, voice, shared, status, error, created_at, updated_at) VALUES (?, ?::uuid, 'x', 'v', false, 'FAILED', 'X', now(), now())",
                    UUID.randomUUID(),
                    userId("learner"));
        assertThat(send("learner", "POST", "/uploads", null).error()).isEqualTo("EXAMINER_LIMIT");
        assertThat(send("learner", "GET", "", null).data().path("left").asInt()).isZero();
    }
}
