package com.bandup.modules.content.lesson;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.infrastructure.storage.StorageStack;
import com.bandup.infrastructure.storage.UploadPolicy;
import com.bandup.modules.content.api.dto.ListeningSource;
import com.bandup.modules.content.lesson.enumType.LessonFileKind;
import com.bandup.modules.content.lesson.service.impl.LessonServiceImpl;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

class LessonTest extends LessonApiTestBase {
    private static final String TEXT = "Bob can't go to the coast.";

    @Test
    void everyRouteAsksForPermission() throws IOException {
        AI.answer = call -> AiServer.ok(Map.of("durationMs", 1, "text", TEXT));
        for (String user : new String[] {null, "learner", "reviewer", "boss"}) {
            boolean allowed = "reviewer".equals(user) || "boss".equals(user);
            int refused = user == null ? 401 : 403;
            String id = lesson(TEXT);
            String drafted = lesson(TEXT);
            var creation =
                    creation(
                            TEXT,
                            "AUDIO",
                            sent(allowed ? user : "reviewer", "AUDIO", "audio/mp4", "sound"));
            record Route(String method, String path, String body, int success) {}
            for (var route :
                    List.of(
                            new Route("GET", "", null, 200),
                            new Route("POST", "/uploads", form("POSTER", "image/png"), 200),
                            new Route("POST", "", creation.toString(), 201),
                            new Route("GET", "/" + id, null, 200),
                            new Route("PUT", "/" + id, details(TEXT).toString(), 200),
                            new Route("POST", "/" + id + "/publish", null, 200),
                            new Route("POST", "/" + id + "/archive", null, 200),
                            new Route("POST", "/" + drafted + "/transcript-draft", null, 202)))
                assertThat(
                                api.send(route.method(), LESSONS + route.path(), user, route.body())
                                        .status())
                        .as(user + " " + route)
                        .isEqualTo(allowed ? route.success() : refused);
        }
        // Leaves no job behind that would call the AI service of the next test.
        await().atMost(Duration.ofSeconds(30))
                .until(() ->
                        jdbc.queryForObject(
                                        "SELECT count(*) FROM content.lesson WHERE transcript_status = 'DRAFTING'",
                                        Integer.class)
                                == 0);
    }

    @Test
    void keepsTheUploadedFiles() throws IOException {
        var request =
                creation("", "VIDEO", sent("reviewer", "VIDEO", "video/mp4", "moving"))
                        .put("posterUploadKey", sent("reviewer", "POSTER", "image/webp", "still"));
        var reply = create("reviewer", request);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        var lesson = reply.data();
        assertThat(lesson.path("status").asString()).isEqualTo("DRAFT");
        assertThat(lesson.path("transcriptStatus").asString()).isEqualTo("IDLE");
        assertThat(lesson.path("publishedAt").isNull()).isTrue();
        assertThat(lesson.path("burnedInCaptions").asBoolean()).isTrue();
        assertThat(ObjectStorageTest.get(lesson.path("mediaUrl").asString()).text())
                .isEqualTo("moving");
        assertThat(ObjectStorageTest.get(lesson.path("posterUrl").asString()).text())
                .isEqualTo("still");
        assertThat(lesson.toString()).doesNotContain("objectKey", "ObjectKey", "tmp/");
        assertThat(
                        jdbc.queryForMap(
                                "SELECT media_object_key, poster_object_key, created_by::text FROM content.lesson"))
                .hasEntrySatisfying(
                        "media_object_key",
                        key -> assertThat(key.toString()).startsWith("media/lesson-video/"))
                .hasEntrySatisfying(
                        "poster_object_key",
                        key -> assertThat(key.toString()).startsWith("media/lesson-poster/"))
                .containsEntry("created_by", userId("reviewer"));
    }

    @Test
    void refusesFilesThatDoNotFit() throws IOException {
        for (String form :
                List.of(
                        form("VIDEO", "video/webm"),
                        form("AUDIO", "video/mp4"),
                        form("VIDEO", "audio/mpeg"),
                        form("POSTER", "image/svg+xml"),
                        form("IMAGE", "image/png"),
                        "{\"kind\":\"VIDEO\"}"))
            assertThat(api.send("POST", LESSONS + "/uploads", "reviewer", form).status())
                    .as(form)
                    .isEqualTo(400);

        var tooLarge = signed("reviewer", "POSTER", "image/png");
        assertThat(ObjectStorageTest.post(tooLarge, new byte[(5 << 20) + 1]).status())
                .isEqualTo(400);
        // Larger files take too long to send here; the poster shows that the limit is applied.
        @SuppressWarnings("unchecked")
        var policies =
                (Map<LessonFileKind, UploadPolicy>)
                        ReflectionTestUtils.getField(LessonServiceImpl.class, "UPLOADS");
        assertThat(policies.get(LessonFileKind.VIDEO).maxBytes()).isEqualTo(100 << 20);
        assertThat(policies.get(LessonFileKind.AUDIO).maxBytes()).isEqualTo(50 << 20);
    }

    @Test
    void aRefusedLessonLeavesNoFile() throws IOException {
        var before = files();
        String video = sent("reviewer", "VIDEO", "video/mp4", "moving");
        String foreign = sent("reviewer2", "POSTER", "image/png", "theirs");
        String missing = video.substring(0, video.lastIndexOf('/') + 1) + UUID.randomUUID();

        assertThat(create("boss", creation(TEXT, "VIDEO", video)).status()).isEqualTo(403);
        assertThat(create("reviewer", creation(TEXT, "AUDIO", video)).status()).isEqualTo(403);
        assertThat(create("reviewer", creation(TEXT, "VIDEO", missing)).status()).isEqualTo(404);
        // The video is copied, then the picture is refused.
        var request = creation(TEXT, "VIDEO", video).put("posterUploadKey", foreign);
        assertThat(create("reviewer", request).status()).isEqualTo(403);
        // Both are copied, then the database refuses the row.
        jdbc.execute(
                "ALTER TABLE content.lesson ADD CONSTRAINT ck_refuse CHECK (title <> 'Refused')");
        try {
            request =
                    creation(TEXT, "VIDEO", video)
                            .put(
                                    "posterUploadKey",
                                    sent("reviewer", "POSTER", "image/png", "still"))
                            .put("title", "Refused");
            assertThat(create("reviewer", request).status()).isGreaterThanOrEqualTo(400);
        } finally {
            jdbc.execute("ALTER TABLE content.lesson DROP CONSTRAINT ck_refuse");
        }

        assertThat(count("lesson")).isZero();
        assertThat(files()).isEqualTo(before);
        assertThat(create("reviewer", creation(TEXT, "VIDEO", video)).status()).isEqualTo(201);
        assertThat(files()).hasSize(before.size() + 1);
    }

    @Test
    void refusesTextTheDatabaseCannotHold() throws IOException {
        String id = lesson(TEXT);
        var before = files();
        String video = sent("reviewer", "VIDEO", "video/mp4", "moving");
        for (String field : List.of("title", "sourceName", "sourceUrl", "transcript")) {
            String text = "https://example.test/\0";
            var update = details(TEXT).put(field, text).toString();
            assertThat(api.send("PUT", LESSONS + "/" + id, "reviewer", update).status())
                    .as(field)
                    .isEqualTo(400);
            assertThat(create("reviewer", creation(TEXT, "VIDEO", video).put(field, text)).status())
                    .as(field)
                    .isEqualTo(400);
        }
        assertThat(files()).isEqualTo(before);
    }

    @Test
    void goesUpAndComesDown() throws IOException {
        String id = lesson(" ");
        assertThat(act(id, "publish").error()).isEqualTo("LESSON_INCOMPLETE");
        var edited = edit(id, TEXT);
        assertThat(edited.status()).isEqualTo(200);
        assertThat(edited.data().path("transcript").asString()).isEqualTo(TEXT);

        // The author publishes it, unlike a test.
        var published = act(id, "publish");
        assertThat(published.data().path("status").asString()).isEqualTo("PUBLISHED");
        assertThat(published.data().path("publishedAt").asString())
                .isEqualTo(lessonOf(id).path("publishedAt").asString())
                .isNotBlank();
        for (var refused :
                List.of(act(id, "publish"), act(id, "transcript-draft"), edit(id, "Changed."))) {
            assertThat(refused.status()).isEqualTo(409);
            assertThat(refused.error()).isEqualTo("LESSON_PUBLISHED");
        }
        assertThat(lessonOf(id).path("transcript").asString()).isEqualTo(TEXT);

        for (int i = 0; i < 2; i++)
            assertThat(act(id, "archive").data().path("status").asString()).isEqualTo("ARCHIVED");
        assertThat(edit(id, "Changed.").data().path("status").asString()).isEqualTo("ARCHIVED");
        assertThat(act(id, "publish").status()).isEqualTo(200);

        for (String action : List.of("publish", "archive", "transcript-draft"))
            assertThat(act(unknownId(), action).status()).isEqualTo(404);
        assertThat(edit(unknownId(), TEXT).status()).isEqualTo(404);
        assertThat(api.send("GET", LESSONS + "/" + unknownId(), "reviewer", null).status())
                .isEqualTo(404);
    }

    @Test
    void twoEditorsPublishOnce() throws Exception {
        String id = lesson(TEXT);
        Callable<Reply> publish = () -> act(id, "publish");
        try (var pool = Executors.newFixedThreadPool(6)) {
            var replies = pool.invokeAll(List.of(publish, publish, publish, publish, publish));
            int published = 0;
            for (var reply : replies)
                if (reply.get().status() == 200) published++;
                else assertThat(reply.get().error()).isEqualTo("LESSON_PUBLISHED");
            assertThat(published).isEqualTo(1);
        }
    }

    @Test
    void listsTheNewestFirst() throws IOException {
        String first = lesson(TEXT);
        String second = lesson(TEXT);
        act(first, "publish");
        var all = api.send("GET", LESSONS + "?size=1", "reviewer", null);
        assertThat(all.data().size()).isEqualTo(1);
        assertThat(all.data().at("/0/id").asString()).isEqualTo(second);
        assertThat(all.body().at("/meta/total").asInt()).isEqualTo(2);
        var published = api.send("GET", LESSONS + "?status=PUBLISHED", "reviewer", null);
        assertThat(published.body().at("/meta/total").asInt()).isEqualTo(1);
        assertThat(published.data().at("/0/id").asString()).isEqualTo(first);
    }

    @Test
    void otherModulesSeeOnlyPublishedLessons() throws IOException {
        var request =
                creation(TEXT, "VIDEO", sent("reviewer", "VIDEO", "video/mp4", "moving"))
                        .put("posterUploadKey", sent("reviewer", "POSTER", "image/png", "still"));
        String lesson = create("reviewer", request).data().path("id").asString();
        UUID id = UUID.fromString(lesson);
        UUID plain = UUID.fromString(lesson(TEXT));
        assertHidden(id);

        act(lesson, "publish");
        act(plain.toString(), "publish");
        assertThat(content.listeningSources())
                .extracting(ListeningSource::id)
                .containsExactlyInAnyOrder(id, plain);
        var clip = content.listeningClips(id).getFirst();
        assertThat(clip.id()).isEqualTo(id);
        assertThat(clip.source()).isEqualTo("LESSON");
        assertThat(clip.title()).isEqualTo("A Clean Slate");
        assertThat(clip.testTitle()).isNull();
        assertThat(clip.partCode()).isNull();
        assertThat(clip.topic()).isEqualTo("IDIOM");
        assertThat(clip.level()).isEqualTo("B1");
        assertThat(clip.sourceName()).isEqualTo("VOA Learning English");
        assertThat(clip.mediaKind()).isEqualTo("VIDEO");
        assertThat(clip.burnedInCaptions()).isTrue();
        assertThat(clip.publishedAt()).isNotNull();
        assertThat(clip.transcript()).isEqualTo(TEXT);
        var media = content.clipMedia(id, id);
        assertThat(ObjectStorageTest.get(media.urls().getFirst()).text()).isEqualTo("moving");
        assertThat(ObjectStorageTest.get(media.posterUrl()).text()).isEqualTo("still");
        assertThat(content.clipMedia(plain, plain).posterUrl()).isNull();
        assertThat(content.clipMediaForAi(id, id).orElseThrow())
                .startsWith(StorageStack.endpoint());
        assertThat(content.clipPosters(List.of(id, plain, UUID.randomUUID()))).containsOnlyKeys(id);
        var version = version(id);

        act(lesson, "archive");
        assertHidden(id);
        edit(lesson, "Changed.");
        act(lesson, "publish");
        assertThat(version(id)).isAfter(version);
        assertThat(content.listeningClips(id).getFirst().transcript()).isEqualTo("Changed.");
    }

    private Instant version(UUID id) {
        return content.listeningSources().stream()
                .filter(source -> source.id().equals(id))
                .findFirst()
                .orElseThrow()
                .version();
    }

    private void assertHidden(UUID id) {
        assertThat(content.listeningSources()).extracting(ListeningSource::id).doesNotContain(id);
        assertThat(content.listeningClips(id)).isEmpty();
        assertThat(content.clipMediaForAi(id, id)).isEmpty();
        assertThat(content.clipPosters(List.of(id))).isEmpty();
        assertThatThrownBy(() -> content.clipMedia(id, id)).isInstanceOf(ApiException.class);
    }
}
