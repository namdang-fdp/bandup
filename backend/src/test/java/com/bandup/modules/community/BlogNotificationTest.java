package com.bandup.modules.community;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.modules.community.event.PostPublishedEvent;
import com.bandup.modules.community.event.PostRemovedEvent;
import com.bandup.modules.community.event.PostReturnedEvent;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.engagement.enumType.NotificationType;
import com.bandup.modules.engagement.service.NotificationService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.lang.reflect.RecordComponent;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** What learners hear about their articles and comments. */
class BlogNotificationTest extends PostTestBase {
    @Autowired NotificationService notifications;

    @BeforeEach
    void forget() {
        settle();
        jdbc.update("DELETE FROM engagement.notification");
        jdbc.update("DELETE FROM engagement.notification_comment");
        jdbc.update("DELETE FROM community.comment");
    }

    /** Waits until every listener is done. */
    void settle() {
        await().atMost(Duration.ofSeconds(10))
                .until(() ->
                        jdbc.queryForObject(
                                        "SELECT count(*) FROM platform.event_publication"
                                                + " WHERE listener_id LIKE '%BlogListener%'"
                                                + " AND completion_date IS NULL",
                                        Integer.class)
                                == 0);
    }

    JsonNode list(String user) {
        settle();
        return ok(api.send("GET", "/notifications", user, null));
    }

    /** "TYPE amount" of every one, newest first. */
    List<String> news(String user) {
        return list(user)
                .valueStream()
                .map(n -> n.path("type").asString() + " " + n.path("amount").asInt())
                .toList();
    }

    String comment(String user, String post, String parent) {
        var body = JSON.createObjectNode().put("text", "Cảm ơn bạn");
        if (parent != null) body.put("parentId", parent);
        return ok(api.send("POST", "/blog/posts/" + post + "/comments", user, body.toString()))
                .path("id")
                .asString();
    }

    void readAll(String user) {
        settle();
        ok(api.send("POST", "/notifications/read", user, null));
    }

    /** Tells an about a comment, the way the listener does. */
    void tell(UUID commentId, String post) {
        notifications.addComment(
                commentId,
                UUID.fromString(userId("an")),
                NotificationType.POST_COMMENTED,
                UUID.fromString(post),
                "bai",
                null,
                "Bài",
                Instant.now());
    }

    @Test
    void theAuthorHearsWhatBecameOfAnArticle() {
        String id = create("an");
        ok(save("an", id, article("Bài gửi lần đầu")));
        submit("an", id);
        assertThat(note("reviewer", id, "return").status()).isEqualTo(200);
        ok(publish("reviewer", id, submit("an", id)));
        // A title nobody else has seen yet must not get into the news.
        ok(save("an", id, article("Tiêu đề đang sửa dở")));
        ok(note("reviewer", id, "remove"));

        assertThat(news("an"))
                .containsExactly("POST_REMOVED 1", "POST_PUBLISHED 1", "POST_RETURNED 1");
        var list = list("an");
        for (var one : list) {
            assertThat(one.path("postId").asString()).isEqualTo(id);
            assertThat(one.path("title").asString()).isEqualTo("Bài gửi lần đầu");
        }
        assertThat(list.at("/0/note").asString()).isEqualTo("Thiếu nguồn");
        assertThat(list.at("/0/postSlug").isNull()).isTrue();
        assertThat(list.at("/1/postSlug").asString()).isEqualTo("bai-gui-lan-dau");
        assertThat(list.at("/1/note").isNull()).isTrue();
        assertThat(news("reviewer")).isEmpty();
    }

    @Test
    void neverSaysWhoReviewedOrWhoWrote() {
        // A new field here must be thought through: everybody who listens gets it.
        for (var event :
                List.of(PostPublishedEvent.class, PostReturnedEvent.class, PostRemovedEvent.class))
            assertThat(Stream.of(event.getRecordComponents()).map(RecordComponent::getName))
                    .as(event.getSimpleName())
                    .isSubsetOf(
                            "id",
                            "postId",
                            "authorId",
                            "title",
                            "slug",
                            "note",
                            "byAuthor",
                            "packageId",
                            "publishedAt",
                            "returnedAt",
                            "removedAt");
        String post = published("an", article("Bài để bình luận"));
        comment("binh", post, null);
        assertThat(list("an").toString())
                .contains("POST_COMMENTED", "POST_PUBLISHED")
                .doesNotContain(userId("reviewer"), userId("binh"), "Cảm ơn");
    }

    @Test
    void whatPeopleDoThemselvesIsNoNews() {
        String post = create("boss");
        ok(save("boss", post, article("Bài của quản trị viên")));
        ok(publish("boss", post, submit("boss", post)));
        String own = comment("boss", post, null);
        comment("boss", post, own);
        ok(note("boss", post, "remove"));
        assertThat(news("boss")).isEmpty();
    }

    @Test
    void unreadCommentsAtOnePlaceShareARow() {
        String post = published("an", article("Bài thứ nhất nhiều bình luận"));
        String other = published("an", article("Bài thứ hai ít bình luận"));
        readAll("an");
        comment("binh", post, null);
        comment("binh", other, null);
        comment("reviewer", post, null);
        assertThat(news("an").subList(0, 2))
                .containsExactly("POST_COMMENTED 2", "POST_COMMENTED 1");
        assertThat(list("an").at("/0/postSlug").asString()).isEqualTo(slug(post));
        assertThat(
                        ok(api.send("GET", "/notifications/unread-count", "an", null))
                                .path("unread")
                                .asInt())
                .isEqualTo(2);

        // Read means done: what comes later is news again.
        readAll("an");
        comment("binh", post, null);
        assertThat(news("an").subList(0, 3))
                .containsExactly("POST_COMMENTED 1", "POST_COMMENTED 2", "POST_COMMENTED 1");
    }

    @Test
    void anAnswerReachesWhoWasAnsweredAndTheAuthorOnce() {
        String post = published("an", article("Bài có người hỏi đáp"));
        readAll("an");
        String question = comment("binh", post, null);
        readAll("an");
        // The author answers: only the one who asked hears of it.
        comment("an", post, question);
        assertThat(news("binh")).containsExactly("COMMENT_ANSWERED 1");
        assertThat(list("an").at("/0/read").asBoolean()).isTrue();
        // Somebody else answers: both do.
        comment("reviewer", post, question);
        assertThat(news("binh")).containsExactly("COMMENT_ANSWERED 2");
        assertThat(news("an").getFirst()).isEqualTo("POST_COMMENTED 1");
        // The author was answered: one row about it, not two.
        readAll("an");
        String mine = comment("an", post, null);
        comment("binh", post, mine);
        assertThat(news("an").getFirst()).isEqualTo("COMMENT_ANSWERED 1");
        assertThat(
                        ok(api.send("GET", "/notifications/unread-count", "an", null))
                                .path("unread")
                                .asInt())
                .isEqualTo(1);
    }

    @Test
    void anAnswerBelowATestNamesTheTestAndItsAuthorHearsNothing() {
        jdbc.update("DELETE FROM engagement.notification");
        String test = published(vstep(TestKind.SKILL, Skill.READING));
        for (String user : List.of("binh", "chi"))
            assertThat(post(user, id(started(user, test, "READING_PASSAGE_1")), "submit").status())
                    .isEqualTo(200);
        String path = "/tests/" + test + "/comments";
        var asked =
                ok(
                        api.send(
                                "POST",
                                path,
                                "binh",
                                "{\"text\":\"Câu 5?\",\"partCode\":\"READING_PASSAGE_1\"}"));
        String question = asked.path("id").asString();
        ok(
                api.send(
                        "POST",
                        path,
                        "chi",
                        "{\"text\":\"Đáp án B\",\"parentId\":\"" + question + "\"}"));

        assertThat(news("binh")).containsExactly("COMMENT_ANSWERED 1");
        var answered = list("binh").get(0);
        assertThat(answered.path("testId").asString()).isEqualTo(test);
        assertThat(answered.path("postId").isNull()).isTrue();
        assertThat(answered.path("title").asString()).isNotBlank();
        String author =
                jdbc.queryForObject(
                        "SELECT created_by::text FROM content.test WHERE id = ?::uuid",
                        String.class,
                        test);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM engagement.notification"
                                        + " WHERE user_id = ?::uuid AND type = 'POST_COMMENTED'",
                                Integer.class,
                                author))
                .isZero();
    }

    @Test
    void anEventThatComesTwiceCountsOnce() {
        String post = published("an", article("Bài có sự kiện lặp lại"));
        readAll("an");
        var first = UUID.randomUUID();
        tell(first, post);
        tell(first, post);
        assertThat(news("an").getFirst()).isEqualTo("POST_COMMENTED 1");
        readAll("an");
        tell(first, post);
        assertThat(
                        ok(api.send("GET", "/notifications/unread-count", "an", null))
                                .path("unread")
                                .asInt())
                .isZero();
    }

    @Test
    void manyAtOnceAreAllCountedInOneRow() throws Exception {
        String post = published("an", article("Bài được bàn sôi nổi"));
        readAll("an");
        try (var threads = Executors.newFixedThreadPool(8)) {
            Callable<Void> add =
                    () -> {
                        tell(UUID.randomUUID(), post);
                        return null;
                    };
            for (var done : threads.invokeAll(IntStream.range(0, 24).mapToObj(i -> add).toList()))
                done.get();
        }
        assertThat(news("an").getFirst()).isEqualTo("POST_COMMENTED 24");
        assertThat(news("an")).hasSize(2);
    }

    @Test
    void forgetsAfterNinetyDays() {
        String post = published("an", article("Bài từ ba tháng trước"));
        comment("binh", post, null);
        assertThat(news("an")).hasSize(2);
        notifications.clear(Instant.now().plus(Duration.ofDays(91)));
        assertThat(news("an")).isEmpty();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM engagement.notification_comment",
                                Integer.class))
                .isZero();
    }
}
