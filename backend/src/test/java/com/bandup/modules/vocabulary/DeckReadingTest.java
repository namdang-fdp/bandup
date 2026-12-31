package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.vocabulary.job.DeckLinkJob;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

/** Which reading a deck belongs to, by its source or by what a reviewer says. */
class DeckReadingTest extends ReadingApiTestBase {
    private static final String SHARED = "/shared-decks";

    @Autowired DeckLinkJob job;

    /** "test part" of a row, or "none". */
    private String link(String table, String column, String id) {
        return jdbc.queryForObject(
                "SELECT coalesce(test_id || ' ' || part_code, 'none') FROM vocabulary."
                        + table
                        + " WHERE "
                        + column
                        + " = ?::uuid",
                String.class,
                id);
    }

    private String link(String deck) {
        return link("deck", "id", deck);
    }

    private Reply choose(String user, String deck, String testId, String partCode) {
        var request = JSON.createObjectNode();
        if (testId != null) request.put("testId", testId);
        if (partCode != null) request.put("partCode", partCode);
        return call("PUT", user, "/admin/decks/" + deck + "/reading", request);
    }

    private JsonNode shared(String user, String deck) {
        var reply = call("GET", user, SHARED + "/" + deck, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    private String copy(String user, String deck) {
        var reply = call("POST", user, SHARED + "/" + deck + "/copy", null);
        assertThat(reply.status()).as(reply.body().toString()).isBetween(200, 201);
        return id(reply.data());
    }

    @Test
    void aSourceThatNamesOneTestLinksTheDeckAndItsCopies() {
        String deck =
                id(created("reviewer", readingDeck("Sea", TITLE + " – P1", "tide", "thuỷ triều")));
        String part9 =
                id(
                        created(
                                "reviewer",
                                readingDeck("Sea 9", TITLE + " – P9", "tide", "thuỷ triều")));
        String other =
                id(
                        created(
                                "reviewer",
                                readingDeck("Sea 2", TITLE + " – P1", "tide", "t")
                                        .put("kind", "PARAPHRASE")));
        job.run();
        assertThat(link(deck)).as("no such test yet").isEqualTo("none");

        String test = published("IELTS " + TITLE + " Reading");
        share("reviewer", deck);
        await().atMost(Duration.ofSeconds(60))
                .untilAsserted(() -> assertThat(link(deck)).isEqualTo(test + " " + PASSAGE_1));
        assertThat(link("deck_submission", "deck_id", deck)).isEqualTo(test + " " + PASSAGE_1);
        job.run();
        assertThat(link(deck)).isEqualTo(test + " " + PASSAGE_1);
        assertThat(link(part9)).isEqualTo("none");
        assertThat(link(other)).isEqualTo("none");

        String copy = copy("learner", deck);
        assertThat(link(copy)).isEqualTo(test + " " + PASSAGE_1);
        assertThat(opened("learner", copy).path("source").asString()).isEqualTo(TITLE + " – P1");
    }

    @Test
    void twoTestsWithOneNameAreLeftToAReviewer() {
        published(TITLE);
        published("IELTS " + TITLE);
        String deck = id(created("reviewer", readingDeck("Sea", TITLE + " – P1", "tide", "t")));
        job.run();
        assertThat(link(deck)).isEqualTo("none");
    }

    @Test
    void theOpenVersionIsLinkedAndANewerOneFound() {
        String old = published(TITLE);
        String next = revised(old, TITLE);
        String deck = id(created("reviewer", readingDeck("Sea", TITLE + " – P1", "tide", "t")));
        job.run();
        assertThat(link(deck)).isEqualTo(next + " " + PASSAGE_1);

        String latest = revised(next, "Another name");
        var reading = opened("reviewer", deck).path("reading");
        assertThat(reading.path("testId").asString()).isEqualTo(latest);
        assertThat(reading.path("sectionId").asString()).isEqualTo(section(latest, PASSAGE_1));
        jdbc.update("UPDATE content.test SET status = 'ARCHIVED'");
        reading = opened("reviewer", deck).path("reading");
        assertThat(reading.path("testId").isNull()).isTrue();
        assertThat(reading.path("partCode").asString()).isEqualTo(PASSAGE_1);
    }

    @Test
    void whatAReviewerSaysHoldsEverywhereAndIsNotUndone() {
        String test = published(TITLE);
        String other = published("Another");
        String deck = id(created("reviewer", readingDeck("Sea", TITLE + " – P1", "tide", "t")));
        share("reviewer", deck);
        await().atMost(Duration.ofSeconds(60))
                .untilAsserted(() -> assertThat(link(deck)).startsWith(test));
        String copy = copy("learner", deck);

        assertThat(choose("reviewer", deck, null, null).status()).isEqualTo(200);
        job.run();
        for (String one : List.of(deck, copy)) assertThat(link(one)).isEqualTo("none");
        assertThat(link("deck_submission", "deck_id", deck)).isEqualTo("none");
        assertThat(shared("learner", deck).path("reading").isNull()).isTrue();
        String later = copy("stranger", deck);
        job.run();
        assertThat(link(later)).isEqualTo("none");

        var said = choose("reviewer", deck, other, "READING_PASSAGE_2");
        assertThat(said.status()).as(said.body().toString()).isEqualTo(200);
        assertThat(said.data().path("testTitle").asString()).isEqualTo("Another");
        job.run();
        for (String one : List.of(deck, copy, later))
            assertThat(link(one)).isEqualTo(other + " READING_PASSAGE_2");
        assertThat(submitted("boss", deck).path("partCode").asString())
                .isEqualTo("READING_PASSAGE_2");
    }

    @Test
    void onlyReviewersChooseAndOnlyWhatExists() {
        String test = published(TITLE);
        String deck = id(created("learner", deck("Sea", "tide", "t")));
        assertThat(choose("reviewer", deck, test, PASSAGE_1).status()).as("private").isEqualTo(404);
        submit("learner", deck);
        assertThat(choose(null, deck, test, PASSAGE_1).status()).isEqualTo(401);
        assertThat(choose("learner", deck, test, PASSAGE_1).status()).isEqualTo(403);
        assertThat(choose("reviewer", deck, test, null).status()).isEqualTo(400);
        assertThat(choose("reviewer", deck, null, PASSAGE_1).status()).isEqualTo(400);
        assertThat(choose("reviewer", deck, test, "READING_PASSAGE_9").status()).isEqualTo(400);
        assertThat(choose("reviewer", deck, unknownId(), PASSAGE_1).status()).isEqualTo(400);
        assertThat(choose("reviewer", unknownId(), test, PASSAGE_1).status()).isEqualTo(404);
        String draft = id(draft(reading("Secret")));
        assertThat(choose("reviewer", deck, draft, PASSAGE_1).status()).isEqualTo(400);
        assertThat(link(deck)).isEqualTo("none");
    }

    @Test
    void aNewDeckMayNameItsReading() {
        String test = published(TITLE);
        var deck = deck("Sea", "tide", "t").put("testId", test);
        assertThat(call("POST", "learner", DECKS, deck).status()).isEqualTo(400);
        assertThat(call("POST", "learner", DECKS, deck.put("partCode", "READING_X")).status())
                .isEqualTo(400);
        var reading = created("learner", deck.put("partCode", PASSAGE_1)).path("reading");
        assertThat(reading.path("testId").asString()).isEqualTo(test);
        assertThat(reading.path("last").isNull()).isTrue();
    }

    @Test
    void theDeckShowsMyLastSubmissionOnly() {
        String test = published(TITLE);
        String deck = sharedFor(test, "tide", "thuỷ triều");
        String first = handedIn("learner", test);
        String attempt = handedIn("learner", revised(test, "Second edition"));
        var last = shared("learner", deck).at("/reading/last");
        assertThat(last.path("attemptId").asString()).isEqualTo(attempt).isNotEqualTo(first);
        assertThat(last.path("maxScore").asInt()).isPositive();
        assertThat(shared("stranger", deck).at("/reading/last").isNull()).isTrue();
    }

    @Test
    void theSourceIsInsideTheDeckAndNotOnTheShelf() {
        String deck = id(created("reviewer", readingDeck("Sea", "Own notes", "tide", "t")));
        assertThat(call("GET", "learner", SHARED + "/" + deck, null).status()).isEqualTo(404);
        submit("reviewer", deck);
        assertThat(call("GET", "learner", SHARED + "/" + deck, null).status()).isEqualTo(404);
        String submission = submitted("boss", deck).path("submissionId").asString();
        assertThat(decide("boss", deck, "publish", submission, null).status()).isEqualTo(200);
        assertThat(shared("learner", deck).path("source").asString()).isEqualTo("Own notes");
        assertThat(call("GET", "learner", SHARED, null).body().toString())
                .doesNotContain("Own notes");
        String plain = id(created("reviewer", deck("Plain", "ash", "tro")));
        share("reviewer", plain);
        assertThat(shared("learner", plain).path("source").isNull()).isTrue();
    }

    @Test
    void aDeckOutlivesItsTest() {
        String test = published(TITLE);
        String deck = sharedFor(test, "tide", "t");
        jdbc.update("UPDATE content.test SET status = 'DRAFT' WHERE id = ?::uuid", test);
        assertThat(shared("learner", deck).path("reading").isNull()).isTrue();
        jdbc.update("UPDATE vocabulary.deck SET test_id = ?", UUID.randomUUID());
        jdbc.update("UPDATE vocabulary.deck_submission SET test_id = ?", UUID.randomUUID());
        assertThat(shared("learner", deck).path("reading").isNull()).isTrue();
    }
}
