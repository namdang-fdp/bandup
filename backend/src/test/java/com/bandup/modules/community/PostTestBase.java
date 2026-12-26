package com.bandup.modules.community;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.storage.JpegCleanerTest;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.modules.practice.PracticeApiTestBase;

import org.junit.jupiter.api.BeforeEach;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.StreamSupport;

/**
 * Shares the catalog tests' application. "an" and "binh" are learners, "reviewer" and "reviewer2"
 * review, "boss" is an administrator, and null is a visitor without a session.
 */
abstract class PostTestBase extends PracticeApiTestBase {
    static final String MY = "/my/posts/";
    static final String ADMIN = "/admin/blog/posts/";
    static final String EXPERIENCE = "00000000-0000-7000-8000-000000000901";
    static final String VSTEP = "00000000-0000-7000-8000-000000000902";

    @BeforeEach
    void emptyBlog() {
        jdbc.update("DELETE FROM community.block");
        jdbc.update("DELETE FROM community.friendship");
        jdbc.update("DELETE FROM community.post");
        jdbc.update("DELETE FROM community.tag WHERE id::text NOT LIKE '00000000%'");
        grant("boss", "ADMIN");
        for (String user : List.of("an", "binh"))
            jdbc.update(
                    "UPDATE identity.app_user SET display_name = ? WHERE id = ?::uuid",
                    user,
                    userId(user));
    }

    static String words(int count) {
        return "Mỗi ngày một phần đề. ".repeat(count).strip();
    }

    static ObjectNode article(String title, String text) {
        var post = JSON.createObjectNode().put("title", title).put("visibility", "EVERYONE");
        post.putArray("tagIds").add(EXPERIENCE);
        var doc = post.putObject("content").put("type", "doc");
        doc.putArray("content")
                .addObject()
                .put("type", "paragraph")
                .putArray("content")
                .addObject()
                .put("type", "text")
                .put("text", text);
        return post;
    }

    static ObjectNode article(String title) {
        return article(title, words(20));
    }

    JsonNode ok(Reply reply) {
        assertThat(reply.status()).as(reply.body().toString()).isIn(200, 201);
        return reply.data();
    }

    String create(String author) {
        return ok(api.send("POST", "/my/posts", author, null)).path("id").asString();
    }

    Reply save(String author, String id, ObjectNode post) {
        int version = ok(api.send("GET", MY + id, author, null)).path("editVersion").asInt();
        return save(author, id, version, post);
    }

    Reply save(String author, String id, int version, ObjectNode post) {
        return api.send("PUT", MY + id + "?editVersion=" + version, author, post.toString());
    }

    Reply act(String author, String id, String action) {
        return api.send("POST", MY + id + "/" + action, author, null);
    }

    /** Submits the draft and returns the id of the submission. */
    String submit(String author, String id) {
        var steps = ok(act(author, id, "submit")).path("steps");
        return steps.get(steps.size() - 1).path("id").asString();
    }

    Reply publish(String reviewer, String id, String submissionId) {
        return api.send(
                "POST",
                ADMIN + id + "/publish",
                reviewer,
                "{\"submissionId\":\"" + submissionId + "\"}");
    }

    Reply note(String reviewer, String id, String action) {
        return api.send("POST", ADMIN + id + "/" + action, reviewer, "{\"note\":\"Thiếu nguồn\"}");
    }

    /** A public article; returns its id. */
    String published(String author, ObjectNode post) {
        String id = create(author);
        ok(save(author, id, post));
        ok(publish("reviewer", id, submit(author, id)));
        return id;
    }

    String slug(String id) {
        return jdbc.queryForObject(
                "SELECT slug FROM community.post WHERE id = ?::uuid", String.class, id);
    }

    Reply open(String user, String slug) {
        return api.send("GET", "/blog/posts/" + slug, user, null);
    }

    List<String> titles(String query) {
        return StreamSupport.stream(
                        ok(api.send("GET", "/blog/posts" + query, null, null)).spliterator(), false)
                .map(post -> post.path("title").asString())
                .toList();
    }

    /** Sends a photo with its place in it and returns the picture. */
    JsonNode picture(String author, String id, byte[] file) throws Exception {
        return ok(add(author, id, uploaded(author, id, file)));
    }

    Reply add(String author, String id, String uploadKey) {
        return api.send(
                "POST", MY + id + "/images", author, "{\"uploadKey\":\"" + uploadKey + "\"}");
    }

    String uploaded(String author, String id, byte[] file) throws Exception {
        var form = ok(api.send("POST", MY + id + "/images/uploads", author, null));
        Map<String, String> fields = new HashMap<>();
        form.path("fields")
                .properties()
                .forEach(f -> fields.put(f.getKey(), f.getValue().asString()));
        var upload =
                new ObjectStorage.Upload(
                        form.path("key").asString(),
                        form.path("url").asString(),
                        fields,
                        Instant.parse(form.path("expiresAt").asString()));
        assertThat(ObjectStorageTest.post(upload, file).status()).isEqualTo(204);
        return upload.key();
    }

    static byte[] photo() throws Exception {
        return JpegCleanerTest.photo(120, 80, false);
    }

    /** Opens the address of a picture as a visitor, without following it. */
    HttpResponse<String> image(String imageId) throws Exception {
        return HttpClient.newHttpClient()
                .send(
                        HttpRequest.newBuilder(
                                        URI.create(
                                                "http://localhost:"
                                                        + api.port()
                                                        + "/api/v1/blog/images/"
                                                        + imageId))
                                .build(),
                        HttpResponse.BodyHandlers.ofString());
    }
}
