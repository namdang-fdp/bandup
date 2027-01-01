package com.bandup.modules.community;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.storage.JpegCleanerTest;
import com.bandup.modules.community.dto.request.SendPostRequest;
import com.bandup.modules.intake.McpTestBase;
import com.bandup.modules.intake.api.IntakeEditor;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.UUID;

/** Articles with pictures that an AI sends, reads back, changes and deletes. */
class PostPictureIntakeTest extends McpTestBase {
    private static final String WORDS = "Mỗi ngày một phần đề. ".repeat(20).strip();

    @Autowired IntakeEditor<SendPostRequest> posts;

    @BeforeEach
    void emptyBlog() {
        jdbc.update("DELETE FROM community.post");
    }

    private String upload(String token) throws IOException {
        return upload(token, JpegCleanerTest.photo(120, 80, false));
    }

    private String upload(String token, byte[] file) throws IOException {
        var asked =
                JSON.createObjectNode()
                        .put("type", "POST")
                        .put("kind", "IMAGE")
                        .put("contentType", "image/jpeg");
        return send(used(token, "prepare_upload", asked), file);
    }

    private static ObjectNode article(String title, String markdown) {
        var post = JSON.createObjectNode().put("title", title).put("markdown", markdown);
        post.putArray("tags").add("vstep");
        return post;
    }

    private static String picture(String key) {
        return WORDS + "\n\n![Trang chủ](" + key + " \"Hình 1\")\n\nHết.";
    }

    private static ObjectNode packageOf(String ref) {
        return packageOf("POST", ref);
    }

    private List<String> pictures() {
        return jdbc.queryForList(
                "SELECT id::text FROM community.post_image ORDER BY id", String.class);
    }

    private int opened(String picture) throws Exception {
        var address = "http://localhost:" + api.port() + "/api/v1/blog/images/" + picture;
        return HttpClient.newHttpClient()
                .send(
                        HttpRequest.newBuilder(URI.create(address)).build(),
                        HttpResponse.BodyHandlers.discarding())
                .statusCode();
    }

    private JsonNode rejected(String token, String ref, ObjectNode post) {
        var item = item(sent(token, submitted(with(packageOf(ref), "one", post))), "one");
        assertThat(item.path("state").asString()).isEqualTo("REJECTED");
        return item;
    }

    @Test
    void visitorsSeeThePicturesOnceItIsPublished() throws Exception {
        String token = token("learner", false);
        String shown = upload(token);
        var post = article("Ba cách luyện nghe", picture(shown)).put("cover", upload(token));
        String id = sentOne(token, submitted(with(packageOf("a"), "one", post)));
        assertThat(pictures()).hasSize(2);
        for (var picture : pictures()) assertThat(opened(picture)).isEqualTo(404);
        publish(posts, id);
        for (var picture : pictures()) assertThat(opened(picture)).isEqualTo(302);
        var card = api.send("GET", "/blog/posts", null, null).data().path(0);
        assertThat(pictures()).contains(card.at("/cover/id").asString());
        assertThat(card.at("/cover/width").asInt()).isEqualTo(120);
        var refused = update(used(token, "get_item", id(id))).put("version", "1");
        assertThat(refused(token, "update_item", refused)).startsWith("ITEM_NOT_EDITABLE");
    }

    @Test
    void refusesWhatIsNoPictureOfTheSender() throws Exception {
        String token = token("learner", false);
        String foreign = upload(token("learner2", false));
        assertThat(finding(rejected(token, "a", article("Ba cách luyện nghe", picture(foreign)))))
                .isEqualTo("UPLOAD_MISSING");
        String text = upload(token, "no picture".getBytes());
        assertThat(finding(rejected(token, "b", article("Ba cách luyện nghe", picture(text)))))
                .isEqualTo("PICTURE_REFUSED");
        var covered = article("Ba cách luyện nghe", WORDS).put("cover", "https://example.org/x");
        assertThat(rejected(token, "c", covered).at("/findings/0/text").asString())
                .startsWith("cover");
        String stranger = UUID.randomUUID().toString();
        assertThat(finding(rejected(token, "d", article("Ba cách nghe", picture(stranger)))))
                .isEqualTo("CONTENT_REFUSED");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM community.post", Integer.class))
                .isZero();
    }

    @Test
    void aWaitingArticleIsChangedAndWaitsAgain() throws Exception {
        String token = token("learner", false);
        var post = article("Ba cách luyện nghe", picture(upload(token)));
        String id =
                sentOne(
                        token,
                        submitted(with(packageOf("a"), "one", post.put("cover", upload(token)))));
        var seen = revision(posts, id);
        var before = pictures();
        var read = used(token, "get_item", id(id));
        assertThat(read.at("/data/markdown").asString()).contains("Hình 1", "Trang chủ");

        var request = update(read);
        var data = (ObjectNode) request.path("data");
        String kept = data.path("cover").asString();
        assertThat(before).contains(kept);
        data.put("markdown", picture(upload(token)) + "\n\n![Bìa](" + kept + ")");
        var changed = used(token, "update_item", request);
        assertThat(changed.path("state").asString()).isEqualTo("IN_REVIEW");
        assertThat(revision(posts, id)).isNotEqualTo(seen);
        assertThat(pictures()).hasSize(2).contains(kept).isNotEqualTo(before);
        assertThat(refused(token, "update_item", request)).startsWith("ITEM_OUTDATED");
        assertThat(pictures()).as("nothing of the refused change stays").hasSize(2);

        publish(posts, id);
        for (var picture : pictures()) assertThat(opened(picture)).isEqualTo(302);
    }

    @Test
    void aDraftIsChangedOrDeleted() {
        String token = token("learner", false);
        String id = sentOne(token, with(packageOf("a"), "one", article("Nháp", "Ngắn.")));
        var request = update(used(token, "get_item", id(id)));
        ((ObjectNode) request.path("data")).put("title", "Nháp khác");
        var changed = used(token, "update_item", request);
        assertThat(changed.path("state").asString()).isEqualTo("DRAFT");
        assertThat(changed.at("/data/title").asString()).isEqualTo("Nháp khác");

        // A callout has no Markdown, so changing the rest here would lose it.
        jdbc.update(
                """
                UPDATE community.post SET content = '{"type":"doc","content":[{"type":"callout",
                "attrs":{"tone":"TIP"},"content":[{"type":"paragraph"}]}]}'
                """);
        var read = used(token, "get_item", id(id));
        assertThat(read.path("version").isNull()).isTrue();
        assertThat(read.path("current").asBoolean()).isFalse();
        assertThat(refused(token, "update_item", request)).startsWith("ITEM_NOT_EDITABLE");

        assertThat(used(token, "delete_draft", id(id)).path("state").asString())
                .isEqualTo("DELETED");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM community.post", Integer.class))
                .isZero();
    }
}
