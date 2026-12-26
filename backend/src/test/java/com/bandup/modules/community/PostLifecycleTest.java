package com.bandup.modules.community;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

class PostLifecycleTest extends PostTestBase {
    private static final String[] EVERYBODY = {null, "an", "binh", "reviewer", "boss"};

    /** Statuses for a visitor, the author, another learner, a reviewer and an administrator. */
    private List<Integer> each(String method, String path) {
        return Arrays.stream(EVERYBODY)
                .map(user -> api.send(method, path, user, null).status())
                .toList();
    }

    @Test
    void everyStateIsShownToTheRightPeople() {
        String id = create("an");
        ok(save("an", id, article("Ba tuần cuối trước ngày thi")));
        String slug = "ba-tuan-cuoi-truoc-ngay-thi";

        assertThat(each("GET", MY + id)).as("draft").containsExactly(401, 200, 404, 404, 404);
        assertThat(each("GET", ADMIN + id)).containsExactly(401, 403, 403, 404, 404);
        assertThat(each("GET", "/blog/posts/" + slug)).containsOnly(404);

        String submission = submit("an", id);
        assertThat(each("GET", MY + id)).as("review").containsExactly(401, 200, 404, 404, 404);
        assertThat(each("GET", ADMIN + id)).containsExactly(401, 403, 403, 200, 200);
        assertThat(each("GET", "/blog/posts/" + slug)).containsOnly(404);

        ok(publish("reviewer", id, submission));
        assertThat(each("GET", ADMIN + id)).as("public").containsExactly(401, 403, 403, 200, 200);
        assertThat(each("GET", "/blog/posts/" + slug)).containsOnly(200);

        ok(note("reviewer", id, "remove"));
        assertThat(each("GET", MY + id)).as("removed").containsExactly(401, 200, 404, 404, 404);
        assertThat(each("GET", ADMIN + id)).containsExactly(401, 403, 403, 200, 200);
        assertThat(each("GET", "/blog/posts/" + slug)).containsOnly(404);
    }

    @Test
    void onlyTheAuthorChangesAnArticleAndOnlyReviewersDecide() {
        String id = create("an");
        ok(save("an", id, article("Ba tuần cuối trước ngày thi")));
        for (String user : new String[] {"binh", "reviewer", "boss"}) {
            assertThat(save(user, id, 1, article("Của người khác rồi")).status()).isEqualTo(404);
            assertThat(act(user, id, "submit").status()).isEqualTo(404);
            assertThat(api.send("DELETE", MY + id, user, null).status()).isEqualTo(404);
            assertThat(api.send("POST", MY + id + "/images/uploads", user, null).status())
                    .isEqualTo(404);
        }
        String submission = submit("an", id);
        assertThat(publish("an", id, submission).status()).isEqualTo(403);
        assertThat(publish(null, id, submission).status()).isEqualTo(401);
        assertThat(note("binh", id, "return").status()).isEqualTo(403);
        forbidWriting("binh");
        assertThat(api.send("POST", "/my/posts", "binh", null).status()).isEqualTo(403);
    }

    @Test
    void nobodyButAnAdministratorPublishesTheirOwn() {
        for (String author : List.of("reviewer", "boss")) {
            String id = create(author);
            ok(save(author, id, article("Bài của người duyệt " + author)));
            String submission = submit(author, id);
            var reply = publish(author, id, submission);
            if (author.equals("boss")) {
                ok(reply);
                continue;
            }
            assertThat(reply.error()).isEqualTo("OWN_POST");
            assertThat(note(author, id, "return").error()).isEqualTo("OWN_POST");
            ok(publish("reviewer2", id, submission));
            assertThat(note(author, id, "remove").error()).isEqualTo("OWN_POST");
        }
    }

    @Test
    void thePublicVersionStaysUntilTheNewOneIsPublished() {
        String id = published("an", article("Khung bài luận bốn đoạn", words(20)));
        String slug = slug(id);
        var draft = ok(save("an", id, article("Khung bài luận năm đoạn", words(30))));
        assertThat(draft.path("status").asString()).isEqualTo("DRAFT");
        assertThat(draft.path("published").asBoolean()).isTrue();
        assertThat(ok(open(null, slug)).at("/summary/title").asString())
                .isEqualTo("Khung bài luận bốn đoạn");

        String submission = submit("an", id);
        ok(note("reviewer", id, "return"));
        var returned = ok(api.send("GET", MY + id, "an", null));
        assertThat(returned.path("status").asString()).isEqualTo("DRAFT");
        var last = returned.path("steps").get(returned.path("steps").size() - 1);
        assertThat(last.path("note").asString()).isEqualTo("Thiếu nguồn");
        assertThat(last.path("actorName").isNull()).as("authors do not learn who").isTrue();
        assertThat(publish("reviewer", id, submission).error()).isEqualTo("POST_NOT_EDITABLE");

        ok(publish("reviewer", id, submit("an", id)));
        assertThat(slug(id)).isEqualTo("khung-bai-luan-nam-doan");
        var old = ok(open(null, slug));
        assertThat(old.at("/summary/slug").asString()).isEqualTo("khung-bai-luan-nam-doan");
        assertThat(old.at("/summary/title").asString()).isEqualTo("Khung bài luận năm đoạn");
    }

    @Test
    void reviewersPublishWhatTheyRead() {
        String id = create("an");
        ok(save("an", id, article("Bản đầu tiên của bài")));
        String first = submit("an", id);
        assertThat(save("an", id, article("Sửa khi đang chờ")).error())
                .isEqualTo("POST_NOT_EDITABLE");
        ok(act("an", id, "withdraw"));
        ok(save("an", id, article("Bản thứ hai của bài")));
        String second = submit("an", id);
        assertThat(publish("reviewer", id, first).error()).isEqualTo("POST_OUTDATED");
        ok(publish("reviewer", id, second));
        assertThat(publish("reviewer", id, second).error()).isEqualTo("POST_NOT_EDITABLE");
    }

    @Test
    void makingAnArticlePrivateTakesItBackAtOnce() {
        String id = published("an", article("Bài sẽ giữ cho riêng mình"));
        String slug = slug(id);
        var mine = article("Bài sẽ giữ cho riêng mình").put("visibility", "ONLY_ME");
        ok(save("an", id, mine));
        assertThat(open("an", slug).status()).isEqualTo(404);
        assertThat(titles("")).isEmpty();
        assertThat(ok(api.send("GET", "/blog/sitemap", null, null))).isEmpty();
        assertThat(act("an", id, "submit").body().at("/error/details/problems").toString())
                .isEqualTo("[\"NOT_FOR_EVERYONE\"]");
        assertThat(api.send("GET", ADMIN + id, "reviewer", null).status()).isEqualTo(404);

        ok(save("an", id, article("Bài sẽ giữ cho riêng mình")));
        assertThat(open(null, slug).status()).as("needs a review again").isEqualTo(404);
        ok(publish("reviewer", id, submit("an", id)));
        assertThat(slug(id)).isEqualTo(slug);
    }

    @Test
    void discardGoesBackToThePublicVersion() {
        String id = published("an", article("Bản mọi người đang đọc"));
        assertThat(act("an", id, "discard").error()).isEqualTo("POST_NOT_EDITABLE");
        var changed = article("Bản đang sửa dở dang");
        changed.putArray("tagIds").add(VSTEP);
        ok(save("an", id, changed));
        var back = ok(act("an", id, "discard"));
        assertThat(back.path("title").asString()).isEqualTo("Bản mọi người đang đọc");
        assertThat(back.path("tagIds").toString()).isEqualTo("[\"" + EXPERIENCE + "\"]");
        assertThat(back.path("status").asString()).isEqualTo("PUBLISHED");
    }

    @Test
    void aSaveBasedOnAnOldCopyIsRefused() throws Exception {
        String id = create("an");
        ok(save("an", id, 0, article("Tab thứ nhất đã lưu")));
        assertThat(save("an", id, 0, article("Tab thứ hai lưu sau")).error())
                .isEqualTo("POST_CHANGED");
        assertThat(ok(api.send("GET", MY + id, "an", null)).path("title").asString())
                .isEqualTo("Tab thứ nhất đã lưu");

        List<Callable<Reply>> saves = new ArrayList<>();
        for (int i = 0; i < 6; i++)
            saves.add(() -> save("an", id, 1, article("Sáu tab lưu cùng lúc")));
        int saved = 0;
        try (var pool = Executors.newFixedThreadPool(saves.size())) {
            for (var reply : pool.invokeAll(saves)) if (reply.get().status() == 200) saved++;
        }
        assertThat(saved).isEqualTo(1);
    }

    @Test
    void anUnfinishedArticleCannotBeSubmitted() {
        String id = create("an");
        assertThat(create("an")).as("the empty one again").isEqualTo(id);
        var post = article("Ngắn", "Ít chữ");
        post.putArray("tagIds");
        ok(save("an", id, post));
        assertThat(act("an", id, "submit").body().at("/error/details/problems").toString())
                .isEqualTo("[\"TITLE_LENGTH\",\"TEXT_SHORT\",\"TAG_MISSING\"]");
        assertThat(create("an")).isNotEqualTo(id);
    }

    @Test
    void waitingAndUnpublishedArticlesAreLimited() {
        for (int i = 0; i < 4; i++) {
            String id = create("an");
            ok(save("an", id, article("Bài gửi duyệt số " + i)));
            if (i < 3) submit("an", id);
            else assertThat(act("an", id, "submit").error()).isEqualTo("TOO_MANY_IN_REVIEW");
        }
        for (int i = 4; i < 20; i++) ok(save("an", create("an"), article("Bài nháp số " + i)));
        assertThat(api.send("POST", "/my/posts", "an", null).error()).isEqualTo("TOO_MANY_POSTS");
    }

    @Test
    void deletingTakesEverythingAlong() {
        String id = published("an", article("Bài sẽ bị xoá hẳn"));
        String slug = slug(id);
        ok(api.send("DELETE", MY + id, "an", null));
        assertThat(open(null, slug).status()).isEqualTo(404);
        for (String table :
                List.of("post", "post_publication", "post_slug", "post_review", "post_tag"))
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT count(*) FROM community." + table, Integer.class))
                    .as(table)
                    .isZero();
    }

    /** Sent as they are; none may be stored, and none may fail inside. */
    @ParameterizedTest
    @ValueSource(
            strings = {
                "{\"type\":\"script\",\"content\":[]}",
                "{\"type\":\"paragraph\",\"attrs\":{\"onmouseover\":\"alert(1)\"}}",
                "{\"type\":\"image\",\"attrs\":{\"src\":\"x\",\"onerror\":\"alert(1)\"}}",
                "{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"x\",\"marks\":[{\"type\":\"link\",\"attrs\":{\"href\":\"javascript:alert(1)\"}}]}]}",
                "{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"x\",\"marks\":[{\"type\":\"link\",\"attrs\":{\"href\":\"data:text/html,<script>alert(1)</script>\"}}]}]}",
                "{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"a\\u0000b\"}]}",
                "{\"type\":\"image\",\"attrs\":{\"imageId\":\"00000000-0000-7000-8000-000000000001\"}}"
            })
    void hostileContentIsRefused(String block) {
        String id = create("an");
        var post = article("Bài có nội dung lạ");
        post.putObject("content").put("type", "doc").putArray("content").add(JSON.readTree(block));
        assertThat(save("an", id, post).error()).isEqualTo("CONTENT_REFUSED");
        assertThat(ok(api.send("GET", MY + id, "an", null)).path("editVersion").asInt()).isZero();
    }

    @Test
    void endlessNestingIsRefused() {
        String id = create("an");
        String deep = "{\"type\":\"blockquote\",\"content\":[".repeat(2_000) + "]}".repeat(2_000);
        String body =
                "{\"title\":\"x\",\"visibility\":\"EVERYONE\",\"tagIds\":[],\"content\":{\"type\":\"doc\",\"content\":["
                        + deep
                        + "]}}";
        assertThat(api.send("PUT", MY + id + "?editVersion=0", "an", body).status()).isEqualTo(400);
    }

    @Test
    void htmlInTextStaysText() {
        String id =
                published(
                        "an",
                        article(
                                "Thẻ <b>trong</b> tiêu đề",
                                "<img src=x onerror=alert(1)> " + words(20)));
        var read = ok(open(null, slug(id)));
        assertThat(read.at("/content/content/0/content/0/text").asString())
                .startsWith("<img src=x onerror=alert(1)>");
        assertThat(read.at("/summary/title").asString()).isEqualTo("Thẻ <b>trong</b> tiêu đề");
    }
}
