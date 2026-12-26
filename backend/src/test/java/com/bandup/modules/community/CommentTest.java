package com.bandup.modules.community;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.Stream;

class CommentTest extends PostTestBase {
    private String post;

    @BeforeEach
    void write() {
        jdbc.update("DELETE FROM community.comment");
        post = published("an", article("Bài để mọi người bình luận"));
    }

    private Reply comment(String user, String text, String parent) {
        var request = JSON.createObjectNode().put("text", text);
        if (parent != null) request.put("parentId", parent);
        return api.send("POST", "/blog/posts/" + post + "/comments", user, request.toString());
    }

    private String commented(String user, String text, String parent) {
        return ok(comment(user, text, parent)).path("id").asString();
    }

    private JsonNode thread(String user) {
        return ok(api.send("GET", "/blog/posts/" + post + "/comments?order=OLDEST", user, null));
    }

    /** What a reader sees: "state text" of every comment, answers with a dash. */
    private List<String> seen(String user) {
        return thread(user)
                .path("comments")
                .valueStream()
                .flatMap(comment ->
                        Stream.concat(
                                Stream.of(line(comment)),
                                comment.path("answers").valueStream().map(a -> "- " + line(a))))
                .toList();
    }

    private static String line(JsonNode comment) {
        String state = comment.path("state").asString();
        return (state.equals("VISIBLE") ? "" : state + " ") + comment.path("text").asString("");
    }

    private void block(String user, String other) {
        ok(api.send("PUT", "/friends/" + userId(other) + "/block", user, null));
    }

    private int publicCount() {
        return ok(open(null, slug(post))).at("/summary/commentCount").asInt();
    }

    @Test
    void commentAnswerEditAndSort() {
        String first = commented("binh", "Bình luận đầu tiên", null);
        String second = commented("chi", "Bình luận thứ hai", null);
        String answer = commented("an", "Cảm ơn bạn", first);
        assertThat(seen("binh"))
                .containsExactly("Bình luận đầu tiên", "- Cảm ơn bạn", "Bình luận thứ hai");
        var newest = ok(api.send("GET", "/blog/posts/" + post + "/comments", "binh", null));
        assertThat(newest.at("/comments/0/id").asString()).isEqualTo(second);
        assertThat(comment("chi", "Tầng thứ ba", answer).status()).isEqualTo(404);

        var edited =
                ok(
                        api.send(
                                "PUT",
                                "/comments/" + first,
                                "binh",
                                "{\"text\":\"  Đã sửa lại\\r\\n\\n\\n\\nxong \"}"));
        assertThat(edited.path("text").asString()).isEqualTo("Đã sửa lại\n\nxong");
        assertThat(edited.path("editedAt").isNull()).isFalse();
        assertThat(edited.path("own").asBoolean()).isTrue();
        assertThat(edited.path("answerCount").asInt()).isEqualTo(1);
        assertThat(publicCount()).isEqualTo(3);
    }

    @Test
    void visitorsReadWhatIsBelowAnArticleButOnlyNames() {
        String first = commented("binh", "Bài hay", null);
        commented("chi", "Mình cũng thấy vậy", first);
        String hidden = commented("chi", "Quảng cáo", null);
        ok(api.send("PUT", "/admin/comments/" + hidden + "/hidden", "reviewer", "{\"on\":true}"));

        assertThat(seen(null)).containsExactly("Bài hay", "- Mình cũng thấy vậy");
        var thread = thread(null);
        assertThat(thread.path("open").asBoolean()).isTrue();
        assertThat(thread.at("/comments/0/own").asBoolean()).isFalse();
        var author = thread.at("/comments/0/author");
        assertThat(author.path("displayName").asString()).isEqualTo("binh");
        for (String more : List.of("id", "handle", "avatarUrl"))
            assertThat(author.path(more).isNull()).as(more).isTrue();
        assertThat(thread.toString()).doesNotContain(userId("binh"), userId("chi"), "Quảng cáo");
        var answers = ok(api.send("GET", "/comments/" + first + "/replies", null, null));
        assertThat(answers).hasSize(1);
        assertThat(answers.at("/0/author/id").isNull()).isTrue();

        // Everything else needs an account.
        assertThat(comment(null, "Khách", null).status()).isEqualTo(401);
        for (String path : List.of("/comments/" + first, "/blog/posts/" + post + "/reaction"))
            assertThat(api.send("DELETE", path, null, null).status()).as(path).isEqualTo(401);
        assertThat(
                        api.send(
                                        "POST",
                                        "/comments/" + first + "/reports",
                                        null,
                                        "{\"reason\":\"SPAM\"}")
                                .status())
                .isEqualTo(401);
        ok(api.send("PUT", ADMIN + post + "/comments-locked", "reviewer", "{\"on\":true}"));
        assertThat(thread(null).path("open").asBoolean()).isFalse();
        // What is no longer public takes its comments along.
        ok(note("reviewer", post, "remove"));
        assertThat(api.send("GET", "/blog/posts/" + post + "/comments", null, null).status())
                .isEqualTo(404);
        assertThat(api.send("GET", "/comments/" + first + "/replies", null, null).status())
                .isEqualTo(404);
    }

    @Test
    void whoMayNotWriteStillReads() {
        forbidWriting("chi");
        assertThat(comment("chi", "Không có quyền", null).status()).isEqualTo(403);
        assertThat(thread("chi").path("open").asBoolean()).isFalse();
    }

    @Test
    void onlyTheOwnerChangesAComment() {
        String id = commented("binh", "Của Bình", null);
        for (String user : List.of("an", "chi", "reviewer")) {
            assertThat(api.send("PUT", "/comments/" + id, user, "{\"text\":\"x\"}").status())
                    .isEqualTo(404);
            assertThat(api.send("DELETE", "/comments/" + id, user, null).status()).isEqualTo(404);
        }
        assertThat(seen("an")).containsExactly("Của Bình");
    }

    @Test
    void aDeletedCommentKeepsItsPlaceOnlyForAnswers() {
        String first = commented("binh", "Sẽ xoá, có trả lời", null);
        String answer = commented("chi", "Trả lời", first);
        String alone = commented("binh", "Sẽ xoá, không ai trả lời", null);
        ok(api.send("DELETE", "/comments/" + first, "binh", null));
        ok(api.send("DELETE", "/comments/" + alone, "binh", null));
        assertThat(seen("an")).containsExactly("DELETED ", "- Trả lời");
        assertThat(thread("an").at("/comments/0/author").isNull()).isTrue();
        assertThat(jdbc.queryForList("SELECT content FROM community.comment", String.class))
                .as("the words are gone")
                .containsExactlyInAnyOrder("", "Trả lời");
        assertThat(comment("an", "Trả lời chỗ trống", first).status()).isEqualTo(404);
        assertThat(api.send("DELETE", "/comments/" + first, "binh", null).status()).isEqualTo(404);
        assertThat(publicCount()).isEqualTo(1);

        ok(api.send("DELETE", "/comments/" + answer, "chi", null));
        assertThat(seen("an")).isEmpty();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM community.comment", Integer.class))
                .isZero();
    }

    @Test
    void answeringAndDeletingAtOnceNeverFails() throws Exception {
        for (int round = 0; round < 8; round++) {
            String parent = commented("user" + round, "Vòng " + round, null);
            String user = "user" + round;
            List<Callable<Integer>> both =
                    List.of(
                            () -> comment("chi" + user, "Trả lời", parent).status(),
                            () -> api.send("DELETE", "/comments/" + parent, user, null).status());
            try (var pool = Executors.newFixedThreadPool(2)) {
                var results = pool.invokeAll(both);
                assertThat(results.get(0).get()).isIn(201, 404);
                assertThat(results.get(1).get()).isEqualTo(200);
            }
        }
    }

    @Test
    void whoeverBlocksAndWhoeverIsBlockedDoNotMeet() {
        String fromBinh = commented("binh", "Của Bình", null);
        commented("chi", "Chi trả lời Bình", fromBinh);
        String fromChi = commented("chi", "Của Chi", null);
        commented("binh", "Bình trả lời Chi", fromChi);
        block("chi", "binh");
        assertThat(seen("chi")).containsExactly("Của Chi");
        assertThat(seen("binh")).containsExactly("Của Bình");
        assertThat(seen("an")).hasSize(4);
        assertThat(comment("binh", "Trả lời người chặn", fromChi).status()).isEqualTo(404);
        assertThat(comment("chi", "Trả lời người bị chặn", fromBinh).status()).isEqualTo(404);
        assertThat(api.send("GET", "/comments/" + fromChi + "/replies", "binh", null).status())
                .isEqualTo(404);
        assertThat(
                        api.send(
                                        "POST",
                                        "/comments/" + fromChi + "/reports",
                                        "binh",
                                        "{\"reason\":\"SPAM\"}")
                                .status())
                .isEqualTo(404);
    }

    @Test
    void theAuthorsBlockLooksLikeALock() {
        String before = commented("binh", "Trước khi bị chặn", null);
        block("an", "binh");
        assertThat(thread("binh").path("open").asBoolean()).isFalse();
        assertThat(comment("binh", "Bị chặn", null).error()).isEqualTo("COMMENTS_CLOSED");
        assertThat(api.send("PUT", "/comments/" + before, "binh", "{\"text\":\"Sửa\"}").error())
                .isEqualTo("COMMENTS_CLOSED");
        assertThat(thread("chi").path("open").asBoolean()).isTrue();

        ok(api.send("PUT", ADMIN + post + "/comments-locked", "reviewer", "{\"on\":true}"));
        assertThat(thread("chi").path("open").asBoolean()).isFalse();
        assertThat(comment("chi", "Đã khoá", null).error()).isEqualTo("COMMENTS_CLOSED");
        ok(api.send("DELETE", "/comments/" + before, "binh", null));
        ok(api.send("PUT", ADMIN + post + "/comments-locked", "reviewer", "{\"on\":false}"));
        commented("chi", "Mở lại rồi", null);
    }

    @Test
    void refusesWhatIsNoComment() {
        assertThat(comment("binh", "  \n ", null).status()).isEqualTo(400);
        assertThat(comment("binh", "a".repeat(2001), null).status()).isEqualTo(400);
        assertThat(comment("binh", "a\u0000b", null).status()).isEqualTo(400);
        assertThat(comment("binh", "https://a.test http://b.test www.c.test", null).error())
                .isEqualTo("TOO_MANY_LINKS");
        assertThat(comment("binh", "Lạc chỗ", UUID.randomUUID().toString()).status())
                .isEqualTo(404);
        commented("binh", "<script>alert(1)</script>\nhai dòng", null);
        assertThat(seen("an")).containsExactly("<script>alert(1)</script>\nhai dòng");
        for (int i = 0; i < 5; i++) commented("binh", "Nhanh quá " + i, null);
        assertThat(comment("binh", "Lần thứ bảy trong một phút", null).error())
                .isEqualTo("RATE_LIMITED");
    }

    @Test
    void longThreadsComeInPages() {
        String parent = commented("binh", "Nhiều trả lời", null);
        for (int i = 0; i < 5; i++) commented("u" + i, "Trả lời " + i, parent);
        var shown = thread("an").at("/comments/0");
        assertThat(shown.path("answerCount").asInt()).isEqualTo(5);
        assertThat(shown.path("answers").findValuesAsString("text"))
                .containsExactly("Trả lời 0", "Trả lời 1", "Trả lời 2");
        var second = api.send("GET", "/comments/" + parent + "/replies?size=3&page=1", "an", null);
        assertThat(ok(second).findValuesAsString("text")).containsExactly("Trả lời 3", "Trả lời 4");
        assertThat(second.body().at("/meta/total").asInt()).isEqualTo(5);
    }

    // Below tests

    private Reply onTest(String user, String test, String text, String part, String parent) {
        var request = JSON.createObjectNode().put("text", text);
        if (part != null) request.put("partCode", part);
        if (parent != null) request.put("parentId", parent);
        return api.send("POST", "/tests/" + test + "/comments", user, request.toString());
    }

    private Reply below(String user, String test) {
        return api.send("GET", "/tests/" + test + "/comments?order=OLDEST", user, null);
    }

    private List<String> texts(String user, String test) {
        return ok(below(user, test)).path("comments").valueStream().map(CommentTest::line).toList();
    }

    private void submitParts(String user, String test, String prefix) {
        String attempt = id(started(user, test, prefix));
        assertThat(post(user, attempt, "submit").status()).isEqualTo(200);
    }

    @Test
    void commentsBelowATestNeverSpoilAnotherPart() {
        String test = published(vstep(TestKind.SKILL, Skill.READING));
        assertThat(below("binh", test).error()).isEqualTo("COMMENTS_NEED_ATTEMPT");
        String attempt = id(started("binh", test, "READING_PASSAGE_1"));
        assertThat(below("binh", test).error())
                .as("not submitted yet")
                .isEqualTo("COMMENTS_NEED_ATTEMPT");
        assertThat(onTest("binh", test, "Đoán thử", "READING_PASSAGE_1", null).error())
                .isEqualTo("COMMENTS_NEED_ATTEMPT");
        assertThat(post("binh", attempt, "submit").status()).isEqualTo(200);
        submitParts("chi", test, "READING");

        String first =
                ok(onTest("binh", test, "Câu 5 đáp án B", "READING_PASSAGE_1", null))
                        .path("id")
                        .asString();
        String third =
                ok(onTest("chi", test, "Câu 25 đáp án C", "READING_PASSAGE_3", null))
                        .path("id")
                        .asString();
        assertThat(texts("binh", test)).containsExactly("Câu 5 đáp án B");
        assertThat(texts("chi", test)).containsExactly("Câu 5 đáp án B", "Câu 25 đáp án C");
        assertThat(ok(below("binh", test)).path("partCodes").toString())
                .isEqualTo("[\"READING_PASSAGE_1\"]");
        assertThat(onTest("binh", test, "Phần chưa làm", "READING_PASSAGE_3", null).error())
                .isEqualTo("COMMENTS_NEED_ATTEMPT");
        assertThat(onTest("binh", test, "Trả lời lén", null, third).error())
                .isEqualTo("COMMENTS_NEED_ATTEMPT");
        assertThat(api.send("GET", "/comments/" + third + "/replies", "binh", null).error())
                .isEqualTo("COMMENTS_NEED_ATTEMPT");
        assertThat(onTest("chi", test, "Không nói phần nào", null, null).status()).isEqualTo(400);
        var answer = ok(onTest("chi", test, "Đúng rồi", null, first));
        assertThat(answer.path("partCode").asString()).isEqualTo("READING_PASSAGE_1");
        assertThat(below("binh", unknownId()).status()).isEqualTo(404);
        assertThat(below(null, test).status()).isEqualTo(401);
        assertThat(api.send("GET", "/comments/" + first + "/replies", null, null).error())
                .as("not even with its id")
                .isEqualTo("COMMENTS_NEED_ATTEMPT");
    }

    @Test
    void commentsFollowATestToItsNextVersion() {
        String old = published(vstep(TestKind.SKILL, Skill.READING));
        submitParts("binh", old, "READING");
        ok(onTest("binh", old, "Câu 3 có lỗi chính tả", "READING_PASSAGE_1", null));
        String next =
                ok(api.send("POST", TESTS + "/" + old + "/revisions", "reviewer", null))
                        .path("id")
                        .asString();
        assertThat(below("binh", next).status()).as("a draft").isEqualTo(404);
        jdbc.update("UPDATE content.test SET status = 'ARCHIVED' WHERE id = ?::uuid", old);
        jdbc.update(
                "UPDATE content.test SET status = 'PUBLISHED', published_at = now() WHERE id = ?::uuid",
                next);

        assertThat(texts("binh", next)).containsExactly("Câu 3 có lỗi chính tả");
        assertThat(ok(below("binh", next)).at("/comments/0/otherVersion").asBoolean()).isTrue();
        assertThat(ok(below("binh", old)).at("/comments/0/otherVersion").asBoolean()).isFalse();
        submitParts("chi", next, "READING_PASSAGE_1");
        ok(onTest("chi", next, "Bản mới đã sửa", "READING_PASSAGE_1", null));
        assertThat(texts("chi", old)).hasSize(2);
        assertThat(texts("chi", next)).hasSize(2);
    }

    @Test
    void anArticleAndATestDoNotShareThreads() {
        String test = published(vstep(TestKind.SKILL, Skill.READING));
        submitParts("binh", test, "READING");
        String below =
                ok(onTest("binh", test, "Dưới đề", "READING_PASSAGE_1", null))
                        .path("id")
                        .asString();
        assertThat(comment("chi", "Nhầm chỗ", below).status()).isEqualTo(404);
        assertThat(
                        onTest("binh", test, "Nhầm chỗ", null, commented("binh", "Dưới bài", null))
                                .status())
                .isEqualTo(404);
    }

    // Reports

    private Reply report(String user, String path) {
        return api.send(
                "POST", path + "/reports", user, "{\"reason\":\"SPAM\",\"note\":\" Quảng cáo \"}");
    }

    private JsonNode reports() {
        return ok(api.send("GET", "/admin/blog/reports", "reviewer", null));
    }

    @Test
    void hidingSettlesTheReportsAndLeavesTheAuthorTheirWords() {
        String id = commented("binh", "Mua khoá học của mình đi", null);
        commented("chi", "Trả lời quảng cáo", id);
        ok(report("chi", "/comments/" + id));
        ok(report("chi", "/comments/" + id));
        ok(report("an", "/comments/" + id));
        assertThat(report("binh", "/comments/" + id).status()).isEqualTo(400);
        assertThat(reports()).hasSize(2);
        assertThat(reports().at("/0/comment/text").asString())
                .isEqualTo("Mua khoá học của mình đi");
        assertThat(reports().at("/0/note").asString()).isEqualTo("Quảng cáo");
        assertThat(reports().at("/0/title").asString()).isEqualTo("Bài để mọi người bình luận");

        String hidden = "/admin/comments/" + id + "/hidden";
        assertThat(api.send("PUT", hidden, "an", "{\"on\":true}").status()).isEqualTo(403);
        ok(api.send("PUT", hidden, "reviewer", "{\"on\":true}"));
        assertThat(reports()).isEmpty();
        assertThat(seen("chi")).containsExactly("HIDDEN ", "- Trả lời quảng cáo");
        assertThat(thread("chi").at("/comments/0/author").isNull()).isTrue();
        assertThat(seen("binh")).startsWith("HIDDEN Mua khoá học của mình đi");
        assertThat(seen("reviewer")).startsWith("HIDDEN Mua khoá học của mình đi");
        assertThat(
                        api.send("PUT", "/comments/" + id, "binh", "{\"text\":\"Sửa để lách\"}")
                                .status())
                .isEqualTo(404);
        ok(api.send("PUT", hidden, "reviewer", "{\"on\":false}"));
        assertThat(seen("chi")).startsWith("Mua khoá học của mình đi");
    }

    @Test
    void reportsAboutArticlesAreClosedOnce() {
        String path = "/blog/posts/" + post;
        assertThat(report("an", path).status()).as("the own article").isEqualTo(400);
        assertThat(report(null, path).status()).isEqualTo(401);
        ok(report("binh", path));
        ok(report("chi", path));
        String first = reports().at("/0/id").asString();
        assertThat(api.send("GET", "/admin/blog/reports", "binh", null).status()).isEqualTo(403);
        ok(api.send("POST", "/admin/blog/reports/" + first + "/dismiss", "reviewer", null));
        assertThat(
                        api.send(
                                        "POST",
                                        "/admin/blog/reports/" + first + "/resolve",
                                        "reviewer2",
                                        null)
                                .error())
                .isEqualTo("REPORT_CLOSED");
        assertThat(reports()).hasSize(1);
        ok(report("binh", path));
        assertThat(reports()).as("a new one after the first was closed").hasSize(2);
        ok(note("reviewer", post, "remove"));
        assertThat(reports()).isEmpty();
    }

    @Test
    void reviewersDoNotDecideAboutThemselves() {
        String own = commented("reviewer", "Bình luận của người duyệt", null);
        ok(report("binh", "/comments/" + own));
        String id = reports().at("/0/id").asString();
        assertThat(
                        api.send(
                                        "PUT",
                                        "/admin/comments/" + own + "/hidden",
                                        "reviewer",
                                        "{\"on\":true}")
                                .error())
                .isEqualTo("OWN_POST");
        assertThat(
                        api.send("POST", "/admin/blog/reports/" + id + "/dismiss", "reviewer", null)
                                .error())
                .isEqualTo("OWN_POST");
        ok(api.send("POST", "/admin/blog/reports/" + id + "/dismiss", "reviewer2", null));
    }
}
