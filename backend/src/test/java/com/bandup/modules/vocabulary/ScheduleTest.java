package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.vocabulary.service.ReviewService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

/** Which words come back when, over the API. The rules themselves are in SchedulePolicyTest. */
class ScheduleTest extends DeckApiTestBase {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final String SCHEDULES =
            "SELECT id, state, due_at, stability, difficulty, reps, lapses, last_reviewed_at,"
                    + " schedule_version FROM vocabulary.review_state ORDER BY id";

    @Autowired ReviewService reviews;

    /** An answer given some time ago; the cards of these tests are a year old. */
    private static ObjectNode answer(JsonNode deck, int item, String way, Duration ago) {
        var parts = way.split(" ");
        return JSON.createObjectNode()
                .put("answerId", UUID.randomUUID().toString())
                .put("itemId", id(deck.path("items").get(item)))
                .put("direction", parts[0])
                .put("activity", parts[1])
                .put("rating", parts[2])
                .put("answeredAt", Instant.now().minus(ago).toString());
    }

    private void send(JsonNode deck, ObjectNode... answers) {
        var request = JSON.createObjectNode();
        request.putArray("reviews").addAll(List.of(answers));
        var reply = call("POST", "learner", DECKS + "/" + id(deck) + "/reviews", request);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
    }

    private JsonNode old(ObjectNode request) {
        var deck = created("learner", request);
        jdbc.update("UPDATE vocabulary.vocab_item SET created_at = now() - interval '1 year'");
        return deck;
    }

    /** Due, new and waiting of EN_VI and VI_EN. */
    private List<String> today(String user) {
        return call("GET", user, "/reviews/today", null)
                .data()
                .valueStream()
                .map(d ->
                        String.join(
                                " ",
                                d.path("direction").asString(),
                                d.path("dueCount").asString(),
                                d.path("newCount").asString(),
                                d.path("waitingCount").asString()))
                .toList();
    }

    private JsonNode due(String user, String direction) {
        return call("GET", user, "/reviews/due?direction=" + direction, null).data();
    }

    private List<String> asked(JsonNode due) {
        return due.valueStream().map(word -> word.at("/card/term").asString()).toList();
    }

    private JsonNode words(String user, String query) {
        return call("GET", user, "/reviews/words" + query, null).data();
    }

    private static List<String> names(JsonNode words) {
        return words.valueStream().map(word -> word.path("term").asString()).toList();
    }

    private void dueAt(String term, String direction, Instant at) {
        jdbc.update(
                "UPDATE vocabulary.review_state s SET due_at = ?::timestamptz"
                        + " FROM vocabulary.vocab_item i WHERE i.id = s.vocab_item_id"
                        + " AND i.term = ? AND s.direction = ?",
                at.toString(),
                term,
                direction);
    }

    private static Instant midnight() {
        return LocalDate.now(VIETNAM).plusDays(1).atStartOfDay(VIETNAM).toInstant();
    }

    @Test
    void gathersTodaysWordsFromEveryDeck() {
        var first = old(deck("First", "commute", "đi lại", "take up", "bắt đầu"));
        var second = old(deck("Second", "landfill", "bãi rác"));
        assertThat(today("learner")).containsExactly("EN_VI 3 3 0", "VI_EN 3 3 0");
        assertThat(asked(due("learner", "EN_VI")))
                .containsExactly("commute", "take up", "landfill");

        send(first, answer(first, 0, "EN_VI FLASHCARD GOOD", Duration.ofDays(3)));
        send(second, answer(second, 0, "EN_VI FLASHCARD GOOD", Duration.ofDays(30)));
        send(first, answer(first, 1, "EN_VI FLASHCARD GOOD", Duration.ZERO));
        assertThat(today("learner")).containsExactly("EN_VI 2 0 0", "VI_EN 3 3 0");
        var due = due("learner", "EN_VI");
        assertThat(asked(due)).containsExactly("landfill", "commute");
        assertThat(due.at("/0/deckId").asString()).isEqualTo(id(second));
        assertThat(due.at("/0/hardDays").asInt()).isGreaterThan(2);
        assertThat(due.at("/0/goodDays").asInt()).isGreaterThan(due.at("/0/hardDays").asInt());

        send(second, answer(second, 0, "EN_VI FLASHCARD AGAIN", Duration.ZERO));
        assertThat(asked(due("learner", "EN_VI"))).containsExactly("commute", "landfill");
        send(second, answer(second, 0, "EN_VI FLASHCARD GOOD", Duration.ZERO));
        assertThat(asked(due("learner", "EN_VI"))).containsExactly("commute");
    }

    @Test
    void theLearnersMidnightDecides() {
        var deck = old(deck("Mine", "commute", "đi lại"));
        send(deck, answer(deck, 0, "EN_VI FLASHCARD GOOD", Duration.ofDays(1)));
        dueAt("commute", "EN_VI", midnight());
        assertThat(today("learner").getFirst()).isEqualTo("EN_VI 0 0 0");
        assertThat(words("learner", "").at("/0/directions/0/dueInDays").asInt(-1)).isEqualTo(1);
        dueAt("commute", "EN_VI", midnight().minusMillis(1));
        assertThat(today("learner").getFirst()).isEqualTo("EN_VI 1 0 0");
        assertThat(words("learner", "").at("/0/directions/0/dueInDays").asInt(-1)).isZero();
    }

    /** The same moment, for a learner whose day has just begun and one whose day is ending. */
    @Test
    void theDayIsTheLearnersOwn() {
        var deck = old(deck("Mine", "commute", "đi lại"));
        send(deck, answer(deck, 0, "EN_VI FLASHCARD GOOD", Duration.ofDays(1)));
        dueAt("commute", "EN_VI", Instant.now().plus(Duration.ofHours(12)));
        liveWhereItIs(3);
        assertThat(today("learner").getFirst()).isEqualTo("EN_VI 1 0 0");
        liveWhereItIs(18);
        assertThat(today("learner").getFirst()).isEqualTo("EN_VI 0 0 0");
    }

    private void liveWhereItIs(int hour) {
        int offset = Math.floorMod(hour - Instant.now().atZone(ZoneOffset.UTC).getHour(), 24);
        var zone = ZoneOffset.ofHours(offset > 14 ? offset - 24 : offset);
        jdbc.update("DELETE FROM identity.learner_profile");
        jdbc.update(
                "INSERT INTO identity.learner_profile"
                        + " (user_id, explanation_locale, timezone, created_at, updated_at)"
                        + " VALUES (?::uuid, 'vi', ?, now(), now())",
                userId("learner"),
                zone.getId());
    }

    @Test
    void limitsADay() {
        var deck = old(deck("Mine", 130));
        assertThat(today("learner").getFirst()).isEqualTo("EN_VI 10 10 0");
        assertThat(due("learner", "EN_VI")).hasSize(10);

        for (int from = 0; from < 120; from += 60) {
            int start = from;
            send(
                    deck,
                    Stream.iterate(start, i -> i < start + 60, i -> i + 1)
                            .map(i -> answer(deck, i, "EN_VI CHOICE GOOD", Duration.ofDays(20)))
                            .toArray(ObjectNode[]::new));
        }
        assertThat(today("learner").getFirst()).isEqualTo("EN_VI 100 0 20");
        assertThat(due("learner", "EN_VI")).hasSize(20);
        send(deck, answer(deck, 0, "EN_VI FLASHCARD GOOD", Duration.ZERO));
        assertThat(today("learner").getFirst()).isEqualTo("EN_VI 99 0 20");
        // Wrong is not done, so it takes no room of its own.
        send(deck, answer(deck, 1, "EN_VI FLASHCARD AGAIN", Duration.ZERO));
        assertThat(today("learner").getFirst()).isEqualTo("EN_VI 99 0 20");
    }

    @Test
    void newWordsOfTodayCountWhereverTheyWereStudied() {
        var deck = old(deck("Mine", 30));
        send(
                deck,
                answer(deck, 0, "EN_VI CHOICE GOOD", Duration.ZERO),
                answer(deck, 1, "EN_VI CHOICE AGAIN", Duration.ZERO),
                answer(deck, 2, "EN_VI CHOICE GOOD", Duration.ofDays(40)));
        // Two new words are begun; one of them and the old one are due.
        assertThat(today("learner")).containsExactly("EN_VI 10 8 0", "VI_EN 10 10 0");
    }

    private static ObjectNode heard(ObjectNode answer) {
        return answer.put("heard", true);
    }

    @Test
    void aWordThatWasHeardIsKnownButComesBackSooner() {
        var deck = old(deck("Mine", "commute", "đi lại", "landfill", "bãi rác", "crop", "cây"));
        send(
                deck,
                answer(deck, 0, "VI_EN TYPING GOOD", Duration.ZERO),
                heard(answer(deck, 1, "VI_EN TYPING GOOD", Duration.ZERO)),
                answer(deck, 2, "VI_EN CHOICE GOOD", Duration.ZERO));
        var stability =
                jdbc.queryForList(
                        "SELECT stability FROM vocabulary.review_log ORDER BY id",
                        BigDecimal.class);
        assertThat(stability.get(1)).isLessThan(stability.get(0)).isEqualTo(stability.get(2));
        assertThat(call("GET", "learner", DECKS, null).data().at("/0/knownCount").asInt())
                .isEqualTo(3);
    }

    /** What BAND-25 and BAND-64 stored before there was a schedule. */
    private void forgetSchedules() {
        jdbc.update(
                "UPDATE vocabulary.review_state SET schedule_version = 0, stability = NULL,"
                        + " difficulty = NULL, due_at = now()");
        jdbc.update(
                "UPDATE vocabulary.review_log SET schedule_version = NULL,"
                        + " predicted_recall = NULL, stability = NULL, difficulty = NULL, due_at = NULL");
    }

    private JsonNode studied() {
        var deck = old(deck("Mine", "commute", "đi lại", "take up", "bắt đầu", "x", "y"));
        send(
                deck,
                answer(deck, 0, "EN_VI FLASHCARD GOOD", Duration.ofDays(30)),
                answer(deck, 0, "EN_VI CHOICE GOOD", Duration.ofDays(28)),
                answer(deck, 0, "VI_EN TYPING AGAIN", Duration.ofDays(28)),
                answer(deck, 0, "VI_EN TYPING GOOD", Duration.ofDays(28)),
                heard(answer(deck, 0, "VI_EN TYPING GOOD", Duration.ofDays(20))),
                heard(answer(deck, 0, "VI_EN TYPING HARD", Duration.ofDays(15))),
                heard(answer(deck, 1, "VI_EN TYPING GOOD", Duration.ofDays(9))),
                answer(deck, 1, "EN_VI FLASHCARD EASY", Duration.ofDays(9)));
        send(
                deck,
                answer(deck, 0, "EN_VI FLASHCARD HARD", Duration.ofDays(12)),
                // Late: given before the one above.
                answer(deck, 0, "EN_VI FLASHCARD AGAIN", Duration.ofDays(20)),
                answer(deck, 0, "EN_VI FLASHCARD GOOD", Duration.ofDays(1)));
        return deck;
    }

    @Test
    void theHistoryAloneGivesTheSameSchedule() {
        studied();
        var schedules = jdbc.queryForList(SCHEDULES);
        reviews.rebuild(UUID.fromString(userId("learner")));
        assertThat(jdbc.queryForList(SCHEDULES)).isEqualTo(schedules);

        forgetSchedules();
        var log = jdbc.queryForList("SELECT * FROM vocabulary.review_log ORDER BY id");
        today("learner");
        var rebuilt = jdbc.queryForList(SCHEDULES);
        for (int i = 0; i < schedules.size(); i++) {
            var expected = schedules.get(i);
            // A word without an answer has nothing to compute; only its date was changed above.
            if (expected.get("state").equals("NEW")) continue;
            assertThat(rebuilt.get(i)).isEqualTo(expected);
        }
        assertThat(jdbc.queryForList("SELECT * FROM vocabulary.review_log ORDER BY id"))
                .isEqualTo(log);
    }

    @Test
    void theNextAnswerBuildsOnTheOldHistory() {
        var deck = studied();
        forgetSchedules();
        send(deck, answer(deck, 1, "EN_VI FLASHCARD GOOD", Duration.ZERO));
        var last =
                jdbc.queryForMap(
                        "SELECT schedule_version, predicted_recall, stability, difficulty"
                                + " FROM vocabulary.review_log ORDER BY id DESC LIMIT 1");
        assertThat(last).doesNotContainValue(null);
        assertThat(((Number) last.get("predicted_recall")).doubleValue()).isBetween(0.85, 0.92);
        assertThat(((Number) last.get("stability")).doubleValue()).isGreaterThan(20);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM vocabulary.review_state"
                                        + " WHERE reps > 0 AND schedule_version <> 1",
                                Long.class))
                .isZero();
    }

    @Test
    void directionsAndResendsLeaveEachOtherAlone() {
        var deck = old(deck("Mine", "commute", "đi lại"));
        send(deck, answer(deck, 0, "EN_VI FLASHCARD GOOD", Duration.ofDays(5)));
        String other =
                "SELECT due_at, reps, stability FROM vocabulary.review_state WHERE direction = 'EN_VI'";
        var before = jdbc.queryForMap(other);
        var answer = answer(deck, 0, "VI_EN TYPING GOOD", Duration.ofDays(1));
        send(deck, answer);
        var schedules = jdbc.queryForList(SCHEDULES);
        send(deck, answer);
        assertThat(jdbc.queryForList(SCHEDULES)).isEqualTo(schedules);
        assertThat(jdbc.queryForMap(other)).isEqualTo(before);
        assertThat(
                        jdbc.queryForList(
                                "SELECT predicted_recall FROM vocabulary.review_log",
                                BigDecimal.class))
                .containsOnlyNulls();
    }

    @Test
    void aLateBatchDoesNotUndoToday() {
        var deck = old(deck("Mine", "commute", "đi lại"));
        send(deck, answer(deck, 0, "EN_VI FLASHCARD GOOD", Duration.ZERO));
        var before =
                jdbc.queryForObject(
                        "SELECT last_reviewed_at FROM vocabulary.review_state WHERE direction = 'EN_VI'",
                        Instant.class);
        send(deck, answer(deck, 0, "EN_VI FLASHCARD GOOD", Duration.ofDays(3)));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT last_reviewed_at FROM vocabulary.review_state WHERE direction = 'EN_VI'",
                                Instant.class))
                .isEqualTo(before);
        assertThat(today("learner").getFirst()).isEqualTo("EN_VI 0 0 0");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT min(reviewed_at) FROM vocabulary.review_log",
                                Instant.class))
                .isBefore(before.minus(2, ChronoUnit.DAYS));
    }

    @Test
    void offersOtherWordsWithTheSameMeaning() {
        old(deck("First", "begin", "bắt đầu", "stop", "dừng"));
        old(deck("Second", "start", "Bắt đầu"));
        created("stranger", deck("Theirs", "commence", "bắt đầu"));
        var due = due("learner", "VI_EN");
        assertThat(due.at("/0/sameMeaning").valueStream().map(JsonNode::asString))
                .containsExactly("start");
        assertThat(due.at("/1/sameMeaning")).isEmpty();
        assertThat(due("learner", "EN_VI").at("/0/sameMeaning")).isEmpty();
    }

    @Test
    void listsAndFiltersWords() {
        var deck = old(deck("Mine", "commute", "đi lại", "50% off", "giảm nửa giá", "a_b", "x"));
        var other = old(deck("Other", "landfill", "Bãi rác"));
        send(
                deck,
                answer(deck, 0, "EN_VI FLASHCARD GOOD", Duration.ofDays(5)),
                answer(deck, 1, "VI_EN TYPING AGAIN", Duration.ZERO));
        send(other, answer(other, 0, "EN_VI FLASHCARD GOOD", Duration.ZERO));

        var all = words("learner", "");
        assertThat(names(all)).containsExactly("landfill", "a_b", "50% off", "commute");
        assertThat(all.at("/0/deckTitle").asString()).isEqualTo("Other");
        assertThat(all.at("/0/directions/0/dueInDays").asInt()).isEqualTo(2);
        assertThat(all.at("/0/directions/1/dueInDays").isNull()).isTrue();
        assertThat(names(words("learner", "?filter=DUE"))).containsExactly("50% off", "commute");
        assertThat(names(words("learner", "?filter=HARD"))).containsExactly("50% off");
        assertThat(names(words("learner", "?query=B%C3%83I"))).containsExactly("landfill");
        assertThat(names(words("learner", "?query=50%25"))).containsExactly("50% off");
        assertThat(names(words("learner", "?query=_"))).containsExactly("a_b");
        assertThat(names(words("learner", "?query=%5C"))).isEmpty();
        var page = call("GET", "learner", "/reviews/words?page=1&size=3", null);
        assertThat(names(page.data())).containsExactly("commute");
        assertThat(page.body().at("/meta/total").asInt()).isEqualTo(4);
    }

    @Test
    void nobodyElseSeesThem() {
        old(deck("Mine", "commute", "đi lại"));
        for (String user : OTHERS) {
            assertThat(today(user)).containsExactly("EN_VI 0 0 0", "VI_EN 0 0 0");
            assertThat(due(user, "EN_VI")).isEmpty();
            assertThat(words(user, "")).isEmpty();
        }
        for (String path : List.of("today", "due?direction=EN_VI", "words"))
            assertThat(call("GET", null, "/reviews/" + path, null).status()).isEqualTo(401);
        for (String path : List.of("due", "due?direction=UP", "words?filter=X", "words?size=0"))
            assertThat(call("GET", "learner", "/reviews/" + path, null).status())
                    .as(path)
                    .isEqualTo(400);
    }
}
