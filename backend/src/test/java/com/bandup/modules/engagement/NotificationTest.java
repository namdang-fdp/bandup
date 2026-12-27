package com.bandup.modules.engagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient;
import com.bandup.ApiClient.Reply;
import com.bandup.modules.billing.event.PlanEndingEvent;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.event.TestArchivedEvent;
import com.bandup.modules.content.event.TestPublishedEvent;
import com.bandup.modules.content.event.TestReturnedEvent;
import com.bandup.modules.engagement.service.NotificationService;
import com.bandup.modules.vocabulary.event.DeckArchivedEvent;
import com.bandup.modules.vocabulary.event.DeckPublishedEvent;
import com.bandup.modules.vocabulary.event.DeckReturnedEvent;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.databind.JsonNode;

import java.lang.reflect.RecordComponent;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

class NotificationTest extends HabitTestBase {
    static final String PATH = "/notifications";
    static final String NOTE = "Question 3 has two right answers.";

    @Autowired ApplicationEventPublisher events;
    @Autowired TransactionTemplate transaction;
    @Autowired NotificationService notifications;

    @BeforeEach
    void forgetEventsOfOtherTests() {
        jdbc.update("DELETE FROM platform.event_publication");
    }

    /** The way a module publishes, waiting until every listener is done. */
    void publish(Object event) {
        transaction.executeWithoutResult(status -> events.publishEvent(event));
        settle();
    }

    void settle() {
        await().atMost(Duration.ofSeconds(10))
                .until(() ->
                        jdbc.queryForObject(
                                        "SELECT count(*) FROM platform.event_publication"
                                                + " WHERE listener_id LIKE '%engagement%'",
                                        Integer.class)
                                == 0);
    }

    String submitted(String author) {
        var reply =
                api.send(
                        "POST",
                        TESTS,
                        author,
                        vstep(TestKind.PART, Skill.READING).put("title", "Reading A").toString());
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        String id = id(reply.data());
        submit(id, author);
        return id;
    }

    void submit(String test, String author) {
        assertThat(api.send("POST", TESTS + "/" + test + "/submit", author, null).status())
                .isEqualTo(200);
    }

    Reply decide(String test, String step, String user) {
        String submission =
                jdbc.queryForObject(
                        "SELECT id::text FROM content.test_review WHERE test_id = ?::uuid"
                                + " AND action = 'SUBMIT' ORDER BY id DESC LIMIT 1",
                        String.class,
                        test);
        var body = JSON.createObjectNode().put("submissionId", submission).put("note", NOTE);
        if (step.equals("publish")) body.remove("note");
        if (step.equals("archive")) body.remove("submissionId");
        return api.send("POST", ADMIN_TESTS + "/" + test + "/" + step, user, body.toString());
    }

    void decided(String test, String step, String user) {
        var reply = decide(test, step, user);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        settle();
    }

    JsonNode list(String user) {
        return api.send("GET", PATH, user, null).data();
    }

    List<String> types(String user) {
        return list(user).valueStream().map(n -> n.path("type").asString()).toList();
    }

    int unread(String user) {
        return api.send("GET", PATH + "/unread-count", user, null).data().path("unread").asInt();
    }

    TestReturnedEvent returned(Instant at) {
        return new TestReturnedEvent(
                UUID.randomUUID(), UUID.randomUUID(), learner, "Reading A", NOTE, false, at, null);
    }

    @Test
    void tellsTheAuthorWhatBecameOfTheTest() {
        String test = submitted("learner");
        decided(test, "request-changes", "reviewer");
        submit(test, "learner");
        decided(test, "publish", "reviewer2");
        decided(test, "archive", "reviewer");

        assertThat(types("learner"))
                .containsExactly("TEST_ARCHIVED", "TEST_PUBLISHED", "TEST_RETURNED");
        assertThat(unread("learner")).isEqualTo(3);
        var archived = list("learner").get(0);
        assertThat(archived.path("testId").asString()).isEqualTo(test);
        assertThat(archived.path("title").asString()).isEqualTo("Reading A");
        assertThat(archived.path("note").asString()).isEqualTo(NOTE);
        assertThat(archived.path("read").asBoolean()).isFalse();
        assertThat(list("learner").at("/1/note").isNull()).isTrue();
        for (String other : List.of("reviewer", "reviewer2", "stranger")) {
            assertThat(list(other)).as(other).isEmpty();
            assertThat(unread(other)).isZero();
        }
    }

    @Test
    void tellsTheOwnerWhatBecameOfADeck() {
        var deck = UUID.randomUUID();
        for (var published :
                List.of(
                        new DeckPublishedEvent(
                                UUID.randomUUID(),
                                deck,
                                learner,
                                "Trees",
                                true,
                                Instant.now(),
                                null),
                        new DeckPublishedEvent(
                                UUID.randomUUID(),
                                deck,
                                learner,
                                "Trees",
                                false,
                                Instant.now(),
                                UUID.randomUUID()))) publish(published);
        assertThat(types("learner")).as("their own doing, or news of its package").isEmpty();

        var at = Instant.now();
        var id = UUID.randomUUID();
        publish(new DeckReturnedEvent(id, deck, learner, "Trees", NOTE, false, at, null));
        id = UUID.randomUUID();
        publish(new DeckPublishedEvent(id, deck, learner, "Trees", false, at.plusSeconds(1), null));
        id = UUID.randomUUID();
        at = at.plusSeconds(2);
        publish(new DeckArchivedEvent(id, deck, learner, "Trees", NOTE, false, at, null));
        assertThat(types("learner"))
                .containsExactly("DECK_ARCHIVED", "DECK_PUBLISHED", "DECK_RETURNED");
        var newest = list("learner").get(0);
        assertThat(newest.path("deckId").asString()).isEqualTo(deck.toString());
        assertThat(newest.path("note").asString()).isEqualTo(NOTE);
    }

    @Test
    void neverSaysWhoReviewed() {
        // A new field here must be thought through: everybody who listens gets it.
        for (var event :
                List.of(TestPublishedEvent.class, TestReturnedEvent.class, TestArchivedEvent.class))
            assertThat(Stream.of(event.getRecordComponents()).map(RecordComponent::getName))
                    .as(event.getSimpleName())
                    .isSubsetOf(
                            "id",
                            "testId",
                            "authorId",
                            "title",
                            "note",
                            "byAuthor",
                            "packageId",
                            "publishedAt",
                            "returnedAt",
                            "archivedAt");
        String test = submitted("learner");
        decided(test, "request-changes", "reviewer");
        submit(test, "learner");
        decided(test, "publish", "reviewer");
        decided(test, "archive", "reviewer");
        assertThat(list("learner")).hasSize(3);
        assertThat(list("learner").toString()).doesNotContain(userId("reviewer"), "\"reviewer");
        assertThat(
                        jdbc.queryForList(
                                        "SELECT n::text FROM engagement.notification n",
                                        String.class)
                                .toString())
                .doesNotContain(userId("reviewer"));
    }

    @Test
    void whatAuthorsDoThemselvesIsNoNews() {
        grant("admin", "ADMIN");
        String own = submitted("admin");
        decided(own, "publish", "admin");
        decided(own, "archive", "admin");
        // A reviewer may do it too, as long as nothing gets published.
        decided(submitted("reviewer"), "request-changes", "reviewer");
        assertThat(list("admin")).isEmpty();
        assertThat(list("reviewer")).isEmpty();
    }

    @Test
    void replacingAVersionIsOnlyNewsAboutTheNewOne() {
        String first = submitted("learner");
        decided(first, "publish", "reviewer");
        String second =
                id(api.send("POST", TESTS + "/" + first + "/revisions", "learner", null).data());
        submit(second, "learner");
        decided(second, "publish", "reviewer");
        assertThat(types("learner")).containsExactly("TEST_PUBLISHED", "TEST_PUBLISHED");
        assertThat(list("learner").at("/0/testId").asString()).isEqualTo(second);
    }

    @Test
    void aSecondCopyChangesNothing() {
        var event = returned(Instant.now());
        publish(event);
        assertThat(api.send("POST", PATH + "/" + event.id() + "/read", "learner", null).status())
                .isEqualTo(200);
        publish(event);
        assertThat(list("learner")).hasSize(1);
        // It must not come back as unread either.
        assertThat(unread("learner")).isZero();
        assertThat(list("learner").at("/0/read").asBoolean()).isTrue();
    }

    @Test
    void lateAndMixedUpEventsAreSortedByWhenTheyHappened() {
        var now = Instant.now();
        var last =
                new TestPublishedEvent(
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        learner,
                        "Reading A",
                        false,
                        now,
                        null);
        publish(last);
        var early = returned(now.minus(Duration.ofDays(2)));
        publish(early);
        assertThat(list("learner").valueStream().map(n -> n.path("id").asString()))
                .containsExactly(last.id().toString(), early.id().toString());
    }

    @Test
    void tellsWhenAPlanEnds() {
        var ends = Instant.parse("2027-01-04T10:00:00Z");
        var event = new PlanEndingEvent(UUID.randomUUID(), learner, "Pro", ends, false);
        publish(event);
        publish(event);
        assertThat(list("learner")).hasSize(1);
        var notice = list("learner").get(0);
        assertThat(notice.path("type").asString()).isEqualTo("PLAN_ENDING");
        assertThat(notice.path("planName").asString()).isEqualTo("Pro");
        assertThat(Instant.parse(notice.path("endsAt").asString())).isEqualTo(ends);
        assertThat(notice.path("testId").isNull()).isTrue();
    }

    @Test
    void aBrokenListenerDoesNotStopTheReview() {
        String test = submitted("learner");
        jdbc.execute(
                "ALTER TABLE engagement.notification"
                        + " ADD CONSTRAINT ck_broken CHECK (id IS NULL) NOT VALID");
        try {
            assertThat(decide(test, "publish", "reviewer").status()).isEqualTo(200);
            await().atMost(Duration.ofSeconds(10))
                    .until(() ->
                            jdbc.queryForObject(
                                            "SELECT count(*) FROM platform.event_publication"
                                                    + " WHERE status = 'FAILED' AND listener_id LIKE '%engagement%'",
                                            Integer.class)
                                    == 1);
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT status FROM content.test WHERE id = ?::uuid",
                                    String.class,
                                    test))
                    .isEqualTo("PUBLISHED");
            assertThat(list("learner")).isEmpty();
        } finally {
            jdbc.execute("ALTER TABLE engagement.notification DROP CONSTRAINT ck_broken");
            jdbc.update("DELETE FROM platform.event_publication");
        }
    }

    @Test
    void readsOneOrAllButOnlyOwn() {
        var first = returned(Instant.now());
        publish(first);
        publish(returned(Instant.now()));
        publish(returned(Instant.now()));
        String one = PATH + "/" + first.id() + "/read";
        assertThat(api.send("POST", one, "stranger", null))
                .isEqualTo(api.send("POST", PATH + "/" + unknownId() + "/read", "stranger", null));
        assertThat(api.send("POST", one, "stranger", null).status()).isEqualTo(404);
        assertThat(api.send("POST", PATH + "/read", "stranger", null).status()).isEqualTo(200);
        assertThat(unread("learner")).isEqualTo(3);
        for (int twice = 0; twice < 2; twice++)
            assertThat(api.send("POST", one, "learner", null).status()).isEqualTo(200);
        assertThat(unread("learner")).isEqualTo(2);
        assertThat(api.send("POST", PATH + "/read", "learner", null).status()).isEqualTo(200);
        assertThat(unread("learner")).isZero();
        assertThat(list("learner")).hasSize(3);
    }

    @Test
    void comesInPages() {
        for (int day = 0; day < 3; day++)
            publish(returned(Instant.now().minus(Duration.ofDays(day))));
        var page = api.send("GET", PATH + "?page=1&size=2", "learner", null);
        assertThat(page.data()).hasSize(1);
        assertThat(page.body().at("/meta/total").asInt()).isEqualTo(3);
        for (String wrong : List.of("?page=-1", "?size=0", "?size=101"))
            assertThat(api.send("GET", PATH + wrong, "learner", null).status()).isEqualTo(400);
    }

    @Test
    void forgetsAfterNinetyDays() {
        var now = Instant.now();
        publish(returned(now.minus(Duration.ofDays(91))));
        var kept = returned(now.minus(Duration.ofDays(89)));
        publish(kept);
        notifications.clear(now);
        assertThat(list("learner").valueStream().map(n -> n.path("id").asString()))
                .containsExactly(kept.id().toString());
    }

    @Test
    void needsASessionAndAProofOfOrigin() {
        for (String path : List.of(PATH, PATH + "/unread-count"))
            assertThat(api.send("GET", path, null, null).status()).isEqualTo(401);
        for (String path : List.of(PATH + "/read", PATH + "/" + unknownId() + "/read")) {
            assertThat(api.send("POST", path, null, null).status()).isEqualTo(401);
            assertThat(
                            api.send("POST", path, "learner", null, "https://evil.test", "fixture")
                                    .status())
                    .isEqualTo(403);
            assertThat(api.send("POST", path, "learner", null, ApiClient.ORIGIN, null).status())
                    .isEqualTo(403);
        }
    }
}
