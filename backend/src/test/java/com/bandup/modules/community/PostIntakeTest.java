package com.bandup.modules.community;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.community.dto.request.SendPostRequest;
import com.bandup.modules.intake.IntakeTestBase;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.dto.IntakeActor;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.List;
import java.util.UUID;

/** Articles sent in packages, in Markdown. */
class PostIntakeTest extends IntakeTestBase {
    @Autowired IntakeHandler<SendPostRequest> posts;

    @BeforeEach
    void emptyBlog() {
        jdbc.update("DELETE FROM community.post");
    }

    private static ObjectNode post(String title) {
        var post = JSON.createObjectNode().put("title", title);
        post.put("markdown", "## Bắt đầu\n\n" + "Mỗi ngày một phần đề. ".repeat(20));
        post.putArray("tags").add("vstep");
        return post;
    }

    private static ObjectNode packageOf(String ref) {
        return packageOf("POST", ref);
    }

    private static UUID uuid(JsonNode item) {
        return UUID.fromString(item.path("id").asString());
    }

    private UUID revision(JsonNode item) {
        return posts.contents(List.of(uuid(item))).get(uuid(item)).revision();
    }

    private String state(JsonNode item) {
        return posts.contents(List.of(uuid(item))).get(uuid(item)).state();
    }

    private IntakeActor reviewer() {
        return new IntakeActor(UUID.fromString(userId("reviewer2")), false);
    }

    private long visible(String title) {
        return api.send("GET", "/blog/posts", null, null)
                .data()
                .valueStream()
                .filter(post -> post.path("title").asString().equals(title))
                .count();
    }

    private static List<String> codes(JsonNode item) {
        return item.path("findings").valueStream().map(one -> one.path("code").asString()).toList();
    }

    @Test
    void theExampleIsAccepted() {
        String token = token("learner", false);
        var example = call("GET", "/intake/types/POST", token, null).data().path("example");
        var request = submitted(with(packageOf("a"), "one", example));
        var checked = call("POST", "/intake/check", token, request.toString()).data();
        assertThat(checked.at("/items/0/findings")).isEmpty();
        assertThat(checked.at("/items/0/accepted").asBoolean()).isTrue();
    }

    @Test
    void goesFromThePackageToReadersAndBack() {
        String title = "Ba cách luyện nghe";
        var request = submitted(with(packageOf("a"), "one", post(title)));
        var item = item(sent(token("learner", false), request), "one");
        assertThat(item.path("findings")).isEmpty();
        assertThat(state(item)).isEqualTo("IN_REVIEW");
        assertThat(visible(title)).isZero();
        posts.publish(reviewer(), UUID.randomUUID(), uuid(item), revision(item));
        assertThat(state(item)).isEqualTo("PUBLISHED");
        assertThat(visible(title)).isEqualTo(1);
        posts.retract(reviewer(), UUID.randomUUID(), uuid(item), "Thiếu nguồn");
        assertThat(state(item)).isEqualTo("ARCHIVED");
        assertThat(visible(title)).isZero();
    }

    @Test
    void aReturnedArticleGoesBackToItsAuthor() {
        var request = submitted(with(packageOf("a"), "one", post("Ba cách luyện nghe")));
        var item = item(sent(token("learner", false), request), "one");
        posts.giveBack(reviewer(), UUID.randomUUID(), uuid(item), revision(item), "Ngắn quá");
        assertThat(state(item)).isEqualTo("DRAFT");
        String path = "/my/posts/" + item.at("/content/contentId").asString();
        var mine = api.send("GET", path, "learner", null);
        assertThat(mine.status()).isEqualTo(200);
        assertThat(mine.body().toString()).contains("Ngắn quá");
    }

    @Test
    void saysWhatAnAiHasToRepair() {
        String token = token("learner", false);
        var request = submitted(packageOf("a"));
        with(request, "html", post("Bài có mã HTML").put("markdown", "Một.\n\n<div>Hai</div>"));
        var tagged = post("Bài có nhãn lạ");
        tagged.putArray("tags").add("nau-an");
        with(request, "tag", tagged);
        with(request, "short", post("Ngắn").put("markdown", "Ngắn."));
        var sent = sent(token, request);
        assertThat(finding(item(sent, "html"))).isEqualTo("CONTENT_REFUSED");
        assertThat(item(sent, "html").at("/findings/0/text").asString()).startsWith("line 3: Html");
        assertThat(finding(item(sent, "tag"))).isEqualTo("TAG_UNKNOWN");
        assertThat(item(sent, "tag").at("/findings/0/text").asString()).contains("vstep");
        assertThat(codes(item(sent, "short"))).containsExactly("TITLE_LENGTH", "TEXT_SHORT");

        var draft = with(packageOf("b"), "short", post("Ngắn").put("markdown", "Ngắn."));
        var kept = item(sent(token, draft), "short");
        assertThat(state(kept)).as("a draft may be unfinished").isEqualTo("DRAFT");
    }

    @Test
    void anOrdinaryTokenKeepsTheLimitOfWaitingArticles() {
        var request = submitted(packageOf("a"));
        for (int i = 0; i < 5; i++) with(request, "p" + i, post("Bài viết số " + i));
        var sent = sent(token("learner", false), request);
        assertThat(state(item(sent, "p2"))).isEqualTo("IN_REVIEW");
        assertThat(state(item(sent, "p3"))).isEqualTo("DRAFT");
        assertThat(finding(item(sent, "p3"))).isEqualTo("TOO_MANY_IN_REVIEW");
        for (var item : sent(bulkToken(), request).path("items"))
            assertThat(state(item)).isEqualTo("IN_REVIEW");
    }

    @Test
    void sayingItTwiceGivesOneArticle() {
        String token = token("learner", false);
        var sent = sent(token, submitted(with(packageOf("a"), "one", post("Ba cách luyện nghe"))));
        jdbc.update("UPDATE intake.item SET state = 'PENDING', findings = '[]'");
        packageJob.run(uuid(sent));
        done(token, sent.path("id").asString());
        for (String table : List.of("post", "post_review"))
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT count(*) FROM community." + table, Integer.class))
                    .as(table)
                    .isEqualTo(1);
    }
}
