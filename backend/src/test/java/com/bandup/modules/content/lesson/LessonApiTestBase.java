package com.bandup.modules.content.lesson;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.infrastructure.storage.StorageStack;
import com.bandup.modules.content.catalog.CatalogApiTestBase;

import org.junit.jupiter.api.BeforeEach;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Adds an administrator, "boss", and what tests of lessons share. */
abstract class LessonApiTestBase extends CatalogApiTestBase {
    static final String LESSONS = "/admin/lessons";

    @BeforeEach
    void prepare() {
        AI.reset();
        grant("boss", "ADMIN");
    }

    static String form(String kind, String type) {
        return json(Map.of("kind", kind, "contentType", type)).toString();
    }

    ObjectStorage.Upload signed(String user, String kind, String type) {
        var reply = api.send("POST", LESSONS + "/uploads", user, form(kind, type));
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        var data = reply.data();
        Map<String, String> fields = new HashMap<>();
        data.path("fields")
                .properties()
                .forEach(field -> fields.put(field.getKey(), field.getValue().asString()));
        return new ObjectStorage.Upload(
                data.path("key").asString(),
                data.path("url").asString(),
                fields,
                Instant.parse(data.path("expiresAt").asString()));
    }

    String sent(String user, String kind, String type, String text) throws IOException {
        var upload = signed(user, kind, type);
        assertThat(ObjectStorageTest.post(upload, text.getBytes()).status()).isEqualTo(204);
        return upload.key();
    }

    static ObjectNode details(String transcript) {
        return json(
                Map.of(
                        "title",
                        "A Clean Slate",
                        "topic",
                        "IDIOM",
                        "level",
                        "B1",
                        "sourceName",
                        "VOA Learning English",
                        "sourceUrl",
                        "https://learningenglish.voanews.com/a/1.html",
                        "burnedInCaptions",
                        true,
                        "transcript",
                        transcript));
    }

    static ObjectNode creation(String transcript, String mediaKind, String mediaKey) {
        return details(transcript).put("mediaKind", mediaKind).put("mediaUploadKey", mediaKey);
    }

    Reply create(String user, JsonNode request) {
        return api.send("POST", LESSONS, user, request.toString());
    }

    /** A new draft with a video and no picture. */
    String lesson(String transcript) throws IOException {
        var reply =
                create(
                        "reviewer",
                        creation(
                                transcript,
                                "VIDEO",
                                sent("reviewer", "VIDEO", "video/mp4", "moving")));
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return reply.data().path("id").asString();
    }

    Reply act(String id, String action) {
        return api.send("POST", LESSONS + "/" + id + "/" + action, "reviewer", null);
    }

    Reply edit(String id, String transcript) {
        return api.send("PUT", LESSONS + "/" + id, "reviewer", details(transcript).toString());
    }

    JsonNode lessonOf(String id) {
        return api.send("GET", LESSONS + "/" + id, "reviewer", null).data();
    }

    /** Permanent files of every kind of lesson upload. */
    static List<String> files() {
        return StorageStack.run(
                        "sh",
                        "-c",
                        "ls -d /data/bandup-media/media/lesson-*/* 2>/dev/null || true")
                .lines()
                .sorted()
                .toList();
    }
}
