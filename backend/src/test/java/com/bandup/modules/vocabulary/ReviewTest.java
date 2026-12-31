package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.CommittedEvents;
import com.bandup.modules.vocabulary.event.WordsReviewedEvent;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ConfigurableApplicationContext;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.function.Consumer;
import java.util.stream.Stream;

class ReviewTest extends DeckApiTestBase {
    @Autowired ConfigurableApplicationContext context;

    private static final String LOG =
            "SELECT activity, rating, typed_answer, confused_item_id::text, duration_ms"
                    + " FROM vocabulary.review_log ORDER BY id";

    private static String item(JsonNode deck, int index) {
        return id(deck.path("items").get(index));
    }

    /** A flashcard answer, with an id of its own. */
    private static ObjectNode answer(String item, String direction, String rating) {
        return JSON.createObjectNode()
                .put("answerId", UUID.randomUUID().toString())
                .put("itemId", item)
                .put("direction", direction)
                .put("activity", "FLASHCARD")
                .put("rating", rating);
    }

    private static ObjectNode batch(JsonNode... answers) {
        var request = JSON.createObjectNode();
        request.putArray("reviews").addAll(Arrays.asList(answers));
        return request;
    }

    private Reply review(String user, JsonNode deck, JsonNode... answers) {
        return call("POST", user, DECKS + "/" + id(deck) + "/reviews", batch(answers));
    }

    private JsonNode reviewed(JsonNode deck, JsonNode... answers) {
        var reply = review("learner", deck, answers);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    /** Direction, state, reps and lapses of both directions, as one line each. */
    private static List<String> progress(JsonNode item) {
        return item.path("reviews")
                .valueStream()
                .map(r ->
                        String.join(
                                " ",
                                r.path("direction").asString(),
                                r.path("state").asString(),
                                r.path("reps").asString(),
                                r.path("lapses").asString()))
                .toList();
    }

    private JsonNode summary(JsonNode deck) {
        return call("GET", "learner", DECKS, null)
                .data()
                .valueStream()
                .filter(found -> id(found).equals(id(deck)))
                .findFirst()
                .orElseThrow();
    }

    @Test
    void newCardsAreNotReviewed() {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        var later = JSON.createObjectNode();
        later.putArray("items").add(card("take up", "bắt đầu"));
        call("POST", "learner", DECKS + "/" + id(deck) + "/items", later);
        for (var item : opened("learner", id(deck)).path("items")) {
            assertThat(progress(item)).containsExactly("EN_VI NEW 0 0", "VI_EN NEW 0 0");
            assertThat(item.at("/reviews/0/lastReviewedAt").isNull()).isTrue();
        }
        assertThat(rows("review_state")).isEqualTo(4);
        assertThat(rows("review_log")).isZero();
    }

    @Test
    void remembersEachDirection() {
        var deck = created("learner", deck("Mine", "commute", "đi lại", "take up", "bắt đầu"));
        String item = item(deck, 0);
        var reply = reviewed(deck, answer(item, "EN_VI", "GOOD"), answer(item, "VI_EN", "AGAIN"));
        assertThat(reply).hasSize(1);
        assertThat(progress(reply.get(0)))
                .containsExactly("EN_VI REVIEW 1 0", "VI_EN LEARNING 1 0");
        assertThat(reply.at("/0/reviews/0/lastReviewedAt").asString()).isNotBlank();
        var after = opened("learner", id(deck));
        assertThat(after.at("/items/0")).isEqualTo(reply.get(0));
        assertThat(after.at("/items/1")).isEqualTo(deck.at("/items/1"));
    }

    @Test
    void keepsHowEachAnswerWasGiven() {
        var deck = created("learner", deck("Mine", "commute", "đi lại", "take up", "bắt đầu"));
        String item = item(deck, 0);
        String other = item(deck, 1);
        reviewed(
                deck,
                answer(item, "VI_EN", "AGAIN")
                        .put("activity", "TYPING")
                        .put("typedAnswer", "comute")
                        .put("durationMs", 4200),
                answer(item, "EN_VI", "AGAIN")
                        .put("activity", "CHOICE")
                        .put("confusedItemId", other),
                answer(item, "EN_VI", "GOOD"),
                answer(item, "VI_EN", "HARD")
                        .put("activity", "CLOZE")
                        .put("typedAnswer", "commute"));

        var log = jdbc.queryForList(LOG);
        assertThat(log.stream().map(Map::toString))
                .containsExactly(
                        "{activity=TYPING, rating=AGAIN, typed_answer=comute, confused_item_id=null, duration_ms=4200}",
                        "{activity=CHOICE, rating=AGAIN, typed_answer=null, confused_item_id="
                                + other
                                + ", duration_ms=null}",
                        "{activity=FLASHCARD, rating=GOOD, typed_answer=null, confused_item_id=null, duration_ms=null}",
                        "{activity=CLOZE, rating=HARD, typed_answer=commute, confused_item_id=null, duration_ms=null}");

        String path = DECKS + "/" + id(deck) + "/items/" + other;
        assertThat(call("DELETE", "learner", path, null).status()).isEqualTo(200);
        assertThat(jdbc.queryForList(LOG))
                .hasSize(4)
                .allSatisfy(row -> assertThat(row.get("confused_item_id")).isNull());
    }

    @Test
    void keepsWhetherTheWordWasHeard() {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        String item = item(deck, 0);
        var heard = typed(item).put("heard", true).put("typedAnswer", "comute");
        var first =
                reviewed(
                        deck,
                        heard,
                        with(typed(item), a -> a.put("heard", true).put("rating", "HARD")),
                        with(typed(item), a -> a.put("heard", true).put("rating", "GOOD")),
                        typed(item),
                        typed(item).putNull("heard"),
                        answer(item, "EN_VI", "EASY").put("heard", false));
        assertThat(reviewed(deck, heard)).isEqualTo(first);
        assertThat(
                        jdbc.queryForList(
                                "SELECT heard FROM vocabulary.review_log ORDER BY id",
                                Boolean.class))
                .containsExactly(true, true, true, false, false, false);
    }

    /** Screens collect answers, so a batch may arrive long after they were given. */
    @Test
    void keepsWhenEachAnswerWasGiven() {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        String item = item(deck, 0);
        jdbc.update("UPDATE vocabulary.vocab_item SET created_at = now() - interval '2 days'");
        var added =
                jdbc.queryForObject("SELECT created_at FROM vocabulary.vocab_item", Instant.class);
        var yesterday = Instant.now().minus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.MICROS);
        var sent = Instant.now().truncatedTo(ChronoUnit.MICROS);
        var reply =
                reviewed(
                        deck,
                        answer(item, "EN_VI", "GOOD").put("answeredAt", yesterday.toString()),
                        answer(item, "VI_EN", "GOOD").put("answeredAt", "2001-01-01T00:00:00Z"),
                        answer(item, "VI_EN", "GOOD").put("answeredAt", "2999-01-01T00:00:00Z"),
                        answer(item, "VI_EN", "GOOD"));

        var times =
                jdbc.queryForList(
                        "SELECT reviewed_at FROM vocabulary.review_log ORDER BY id", Instant.class);
        assertThat(times.subList(0, 2)).containsExactly(yesterday, added);
        assertThat(times.subList(2, 4))
                .allSatisfy(time -> assertThat(time).isBetween(sent, Instant.now()));
        assertThat(Instant.parse(reply.at("/0/reviews/0/lastReviewedAt").asString()))
                .isEqualTo(yesterday);
    }

    @Test
    void tellsOtherModulesOnlyWhatWasCounted() {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        String item = item(deck, 0);
        jdbc.update("UPDATE vocabulary.vocab_item SET created_at = now() - interval '2 days'");
        var yesterday = Instant.now().minus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.MICROS);
        var wrong =
                answer(item, "VI_EN", "AGAIN")
                        .put("activity", "TYPING")
                        .put("typedAnswer", "comute")
                        .put("durationMs", 4200)
                        .put("answeredAt", yesterday.toString());
        var right = answer(item, "EN_VI", "GOOD");
        try (var events = new CommittedEvents<>(context, WordsReviewedEvent.class)) {
            reviewed(deck, wrong);
            reviewed(deck, wrong);
            assertThat(review("stranger", deck, right).status()).isEqualTo(404);
            reviewed(deck, wrong, right);

            assertThat(events.all()).hasSize(2);
            var first = events.all().getFirst();
            assertThat(first.userId()).hasToString(userId("learner"));
            assertThat(first.answers())
                    .containsExactly(
                            new WordsReviewedEvent.Answer(
                                    UUID.fromString(wrong.path("answerId").asString()),
                                    UUID.fromString(item),
                                    "VI_EN",
                                    "TYPING",
                                    false,
                                    4200,
                                    yesterday));
            var second = events.all().getLast();
            assertThat(second.id()).isNotEqualTo(first.id());
            assertThat(second.answers())
                    .singleElement()
                    .satisfies(answer -> {
                        assertThat(answer.answerId())
                                .hasToString(right.path("answerId").asString());
                        assertThat(answer.correct()).isTrue();
                    });
        }
    }

    @Test
    void forgettingCountsOnce() {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        String item = item(deck, 0);
        for (String rating : List.of("GOOD", "AGAIN", "AGAIN", "EASY"))
            reviewed(deck, answer(item, "EN_VI", rating));
        assertThat(progress(opened("learner", id(deck)).at("/items/0")))
                .containsExactly("EN_VI REVIEW 4 1", "VI_EN NEW 0 0");
        assertThat(jdbc.queryForList(LOG).stream().map(row -> row.get("rating")))
                .containsExactly("GOOD", "AGAIN", "AGAIN", "EASY");
    }

    @Test
    void appliesABatchInOrder() {
        var deck = created("learner", deck("Mine", "commute", "đi lại", "take up", "bắt đầu"));
        var reply =
                reviewed(
                        deck,
                        answer(item(deck, 1), "EN_VI", "AGAIN"),
                        answer(item(deck, 0), "EN_VI", "AGAIN"),
                        answer(item(deck, 1), "EN_VI", "GOOD"));
        assertThat(reply.valueStream().map(DeckApiTestBase::id))
                .containsExactly(item(deck, 0), item(deck, 1));
        assertThat(progress(reply.get(0)).getFirst()).isEqualTo("EN_VI LEARNING 1 0");
        assertThat(progress(reply.get(1)).getFirst()).isEqualTo("EN_VI REVIEW 2 0");
    }

    @Test
    void countsKnownWords() {
        var deck =
                created("learner", deck("Mine", "a", "1", "b", "2", "c", "3", "d", "4", "e", "5"));
        var fresh = created("learner", deck("Fresh", "a", "1"));
        var empty = created("learner", deck("Empty"));
        reviewed(
                deck,
                answer(item(deck, 1), "EN_VI", "GOOD"),
                answer(item(deck, 2), "EN_VI", "GOOD"),
                answer(item(deck, 2), "VI_EN", "HARD"),
                answer(item(deck, 3), "EN_VI", "GOOD"),
                answer(item(deck, 3), "VI_EN", "AGAIN"),
                answer(item(deck, 4), "EN_VI", "GOOD"),
                answer(item(deck, 4), "EN_VI", "AGAIN"));
        assertThat(summary(deck).path("knownCount").asInt()).isEqualTo(2);
        assertThat(summary(deck).path("itemCount").asInt()).isEqualTo(5);
        assertThat(summary(fresh).path("knownCount").asInt(-1)).isZero();
        assertThat(summary(empty).path("knownCount").asInt(-1)).isZero();
    }

    @Test
    void editingKeepsTheHistory() {
        var deck = created("learner", deck("Mine", "comute", "đi lại"));
        String item = item(deck, 0);
        var before = reviewed(deck, answer(item, "EN_VI", "GOOD")).get(0);
        String path = DECKS + "/" + id(deck) + "/items/" + item;
        var edited = call("PUT", "learner", path, card("commute", "đi lại")).data();
        assertThat(edited.path("term").asString()).isEqualTo("commute");
        assertThat(edited.path("reviews")).isEqualTo(before.path("reviews"));
        assertThat(opened("learner", id(deck)).at("/items/0")).isEqualTo(edited);
    }

    @Test
    void deletesWhatWasReviewed() {
        var deck = created("learner", deck("Mine", "a", "1", "b", "2"));
        var other = created("learner", deck("Other", "c", "3"));
        reviewed(
                deck,
                answer(item(deck, 0), "EN_VI", "GOOD"),
                answer(item(deck, 1), "EN_VI", "GOOD"));
        reviewed(other, answer(item(other, 0), "EN_VI", "GOOD"));
        var kept = opened("learner", id(other));

        String path = DECKS + "/" + id(deck);
        String first = path + "/items/" + item(deck, 0);
        assertThat(call("DELETE", "learner", first, null).status()).isEqualTo(200);
        assertThat(rows("review_state")).isEqualTo(4);
        assertThat(rows("review_log")).isEqualTo(2);
        assertThat(call("DELETE", "learner", path, null).status()).isEqualTo(200);
        assertThat(rows("review_state")).isEqualTo(2);
        assertThat(rows("review_log")).isEqualTo(1);
        assertThat(opened("learner", id(other))).isEqualTo(kept);
    }

    @Test
    void parallelReviewsAllCount() throws Exception {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        Callable<Reply> call =
                () -> review("learner", deck, answer(item(deck, 0), "EN_VI", "GOOD"));
        try (var pool = Executors.newFixedThreadPool(8)) {
            for (var future : pool.invokeAll(Collections.nCopies(8, call)))
                assertThat(future.get().status()).isEqualTo(200);
        }
        assertThat(progress(opened("learner", id(deck)).at("/items/0")).getFirst())
                .isEqualTo("EN_VI REVIEW 8 0");
        assertThat(rows("review_log")).isEqualTo(8);
    }

    /** A browser that lost the reply cannot know whether the answers arrived. */
    @Test
    void countsAnAnswerOnce() {
        var deck = created("learner", deck("Mine", "commute", "đi lại", "take up", "bắt đầu"));
        var wrong = answer(item(deck, 0), "EN_VI", "AGAIN");
        var right = answer(item(deck, 0), "EN_VI", "GOOD");
        var first = reviewed(deck, wrong, right);
        assertThat(progress(first.get(0)).getFirst()).isEqualTo("EN_VI REVIEW 2 0");
        assertThat(reviewed(deck, wrong, right)).isEqualTo(first);
        assertThat(reviewed(deck, wrong)).isEqualTo(first);

        var later = answer(item(deck, 1), "EN_VI", "GOOD");
        var mixed = reviewed(deck, right, later, later);
        assertThat(progress(mixed.get(0)).getFirst()).isEqualTo("EN_VI REVIEW 2 0");
        assertThat(progress(mixed.get(1)).getFirst()).isEqualTo("EN_VI REVIEW 1 0");
        assertThat(rows("review_log")).isEqualTo(3);
    }

    @Test
    void parallelResendsCountOnce() throws Exception {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        var answer = answer(item(deck, 0), "EN_VI", "GOOD");
        Callable<Reply> call = () -> review("learner", deck, answer);
        try (var pool = Executors.newFixedThreadPool(8)) {
            for (var future : pool.invokeAll(Collections.nCopies(8, call)))
                assertThat(future.get().status()).isEqualTo(200);
        }
        assertThat(progress(opened("learner", id(deck)).at("/items/0")).getFirst())
                .isEqualTo("EN_VI REVIEW 1 0");
        assertThat(rows("review_log")).isEqualTo(1);
    }

    private static ObjectNode with(ObjectNode answer, Consumer<ObjectNode> change) {
        change.accept(answer);
        return answer;
    }

    @Test
    void refusesABadBatch() {
        var deck = created("learner", deck("Mine", "a", "1", "b", "2"));
        String item = item(deck, 0);
        String other = item(deck, 1);
        var good = answer(item, "EN_VI", "GOOD");
        var bad =
                List.of(
                        answer("not-an-id", "EN_VI", "GOOD"),
                        answer(item, "SIDEWAYS", "GOOD"),
                        answer(item, "EN_VI", "PERFECT"),
                        with(good.deepCopy(), a -> a.put("activity", "GUESSING")),
                        with(good.deepCopy(), a -> a.remove("answerId")),
                        with(good.deepCopy(), a -> a.put("answerId", "1")),
                        with(good.deepCopy(), a -> a.remove("itemId")),
                        with(good.deepCopy(), a -> a.remove("direction")),
                        with(good.deepCopy(), a -> a.remove("activity")),
                        with(good.deepCopy(), a -> a.remove("rating")),
                        with(good.deepCopy(), a -> a.put("durationMs", -1)),
                        with(good.deepCopy(), a -> a.put("typedAnswer", "a")),
                        with(typed(item), a -> a.put("typedAnswer", "x".repeat(201))),
                        with(typed(item), a -> a.put("typedAnswer", "nul\u0000")),
                        with(typed(item), a -> a.put("confusedItemId", other)),
                        with(chosen(item, other), a -> a.put("rating", "GOOD")),
                        chosen(item, item),
                        with(typed(item), a -> a.put("heard", true).put("rating", "EASY")),
                        with(typed(item), a -> a.put("heard", true).put("direction", "EN_VI")),
                        with(typed(item), a -> a.put("heard", true).put("activity", "CLOZE")),
                        with(good.deepCopy(), a -> a.put("heard", true)),
                        with(typed(item), a -> a.put("heard", "maybe")));
        for (var answer : bad) {
            var reply = review("learner", deck, good, answer);
            assertThat(reply.status()).as(answer.toString()).isEqualTo(400);
            assertThat(reply.error()).isEqualTo("INVALID_REQUEST");
        }
        assertThat(review("learner", deck).status()).isEqualTo(400);
        assertThat(review("learner", deck, good, null).status()).isEqualTo(400);
        var many =
                Stream.generate(() -> answer(item, "EN_VI", "GOOD"))
                        .limit(101)
                        .toArray(JsonNode[]::new);
        assertThat(review("learner", deck, many).status()).isEqualTo(400);
        assertThat(rows("review_log")).isZero();
        assertThat(opened("learner", id(deck))).isEqualTo(deck);
        reviewed(deck, Arrays.copyOf(many, 100));
    }

    /** A card may be deleted on another device while its answers wait to be sent. */
    @Test
    void namesTheCardsThatAreGone() {
        var deck = created("learner", deck("Mine", "a", "1", "b", "2", "c", "3"));
        var other = created("learner", deck("Other", "d", "4"));
        var theirs = created("stranger", deck("Theirs", "e", "5"));
        String gone = item(deck, 1);
        String mistaken = item(deck, 2);
        for (String item : List.of(gone, mistaken))
            call("DELETE", "learner", DECKS + "/" + id(deck) + "/items/" + item, null);
        var before = opened("learner", id(deck));

        var reply =
                review(
                        "learner",
                        deck,
                        answer(item(deck, 0), "EN_VI", "GOOD"),
                        answer(gone, "EN_VI", "GOOD"),
                        answer(gone, "VI_EN", "GOOD"),
                        chosen(item(deck, 0), mistaken),
                        answer(item(other, 0), "EN_VI", "GOOD"),
                        answer(item(theirs, 0), "EN_VI", "GOOD"));

        assertThat(reply.status()).isEqualTo(409);
        assertThat(reply.error()).isEqualTo("CARDS_GONE");
        assertThat(reply.body().at("/error/details/itemIds").valueStream().map(JsonNode::asString))
                .containsExactlyInAnyOrder(gone, mistaken, item(other, 0), item(theirs, 0));
        assertThat(rows("review_log")).isZero();
        assertThat(opened("learner", id(deck))).isEqualTo(before);
    }

    private static ObjectNode typed(String item) {
        return answer(item, "VI_EN", "AGAIN").put("activity", "TYPING");
    }

    private static ObjectNode chosen(String item, String instead) {
        return answer(item, "EN_VI", "AGAIN")
                .put("activity", "CHOICE")
                .put("confusedItemId", instead);
    }

    @Test
    void strangersCannotReview() {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        var answer = answer(item(deck, 0), "EN_VI", "AGAIN");
        String unknown = DECKS + "/" + unknownId() + "/reviews";
        for (String user : OTHERS) {
            var reply = review(user, deck, answer);
            assertThat(reply.status()).as(user).isEqualTo(404);
            assertThat(reply.body()).isEqualTo(call("POST", user, unknown, batch(answer)).body());
        }
        assertThat(review(null, deck, answer).status()).isEqualTo(401);
        assertThat(opened("learner", id(deck))).isEqualTo(deck);
    }

    /** Dates belong to /reviews, which knows the learner's day. */
    @Test
    void keepsTheScheduleOutOfTheDeck() {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        var reply = reviewed(deck, answer(item(deck, 0), "EN_VI", "GOOD"));
        assertThat(reply.toString()).doesNotContain("dueAt", "stability", "difficulty");
    }
}
