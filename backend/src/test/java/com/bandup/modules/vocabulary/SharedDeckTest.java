package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.Map;
import java.util.UUID;

class SharedDeckTest extends DeckApiTestBase {
    private static final String SHARED = "/shared-decks";

    private List<String> titles(String query) {
        return call("GET", "stranger", SHARED + query, null)
                .data()
                .valueStream()
                .map(deck -> deck.path("title").asString())
                .toList();
    }

    /** One right answer, so that the deck has progress that must not leak. */
    private void answer(String user, JsonNode deck) {
        var review =
                JSON.valueToTree(
                        Map.of(
                                "reviews",
                                List.of(
                                        Map.of(
                                                "answerId", UUID.randomUUID(),
                                                "itemId", deck.at("/items/0/id").asString(),
                                                "direction", "VI_EN",
                                                "activity", "TYPING",
                                                "rating", "GOOD",
                                                "typedAnswer", "secret-typed"))));
        var reply = call("POST", user, DECKS + "/" + id(deck) + "/reviews", review);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
    }

    @Test
    void everybodyReadsASharedDeckAndCopiesItWithoutTheProgress() {
        var full = card("cut down on", "cắt giảm").put("ipa", "/kʌt/").put("exampleEn", "I did.");
        full.putArray("collocations").add("cut down on waste");
        full.putArray("wordFamily").add("cutback");
        full.putArray("synonyms").add("reduce");
        full.putArray("antonyms").add("increase");
        full.put("level", "B2").put("topic", "Environment");
        full.put("sourceSentence", "Cities must cut down on it.").put("sourceRef", "Book X");
        var request = deck("Môi trường", "commute", "đi lại").put("description", "Tuần 1");
        request.withArray("items").add(full);
        var deck = created("reviewer", request);
        answer("reviewer", deck);
        assertThat(deck.path("visibility").asString()).isEqualTo("PRIVATE");
        share("reviewer", id(deck));
        assertThat(opened("reviewer", id(deck)).path("visibility").asString()).isEqualTo("PUBLIC");

        var listed = call("GET", "stranger", SHARED + "?query=môi", null);
        assertThat(listed.data()).hasSize(1);
        assertThat(listed.data().at("/0/itemCount").asInt()).isEqualTo(2);
        assertThat(listed.data().at("/0/coverTerm").asString()).isEqualTo("commute");
        var read = call("GET", "stranger", SHARED + "/" + id(deck), null);
        assertThat(terms(read.data())).containsExactly("commute", "cut down on");
        for (var reply : List.of(listed, read))
            assertThat(reply.body().toString())
                    .doesNotContain(
                            "reviews", "knownCount", "matchBestMs", "owner", "secret-typed");

        var copied = call("POST", "stranger", SHARED + "/" + id(deck) + "/copy", null);
        assertThat(copied.status()).as(copied.body().toString()).isEqualTo(201);
        var copy = copied.data();
        assertThat(id(copy)).isNotEqualTo(id(deck));
        assertThat(copy.path("visibility").asString()).isEqualTo("PRIVATE");
        assertThat(copy.path("description").asString()).isEqualTo("Tuần 1");
        assertThat(copy.at("/items/1/collocations/0").asString()).isEqualTo("cut down on waste");
        assertThat(copy.at("/items/1/ipa").asString()).isEqualTo("/kʌt/");
        for (var card : List.of(read.data().at("/items/1"), copy.at("/items/1"))) {
            assertThat(card.at("/wordFamily/0").asString()).isEqualTo("cutback");
            assertThat(card.at("/synonyms/0").asString()).isEqualTo("reduce");
            assertThat(card.at("/antonyms/0").asString()).isEqualTo("increase");
            assertThat(card.path("level").asString()).isEqualTo("B2");
            assertThat(card.path("topic").asString()).isEqualTo("Environment");
            assertThat(card.path("sourceSentence").asString()).startsWith("Cities must");
            assertThat(card.path("sourceRef").asString()).isEqualTo("Book X");
        }
        for (var item : copy.path("items"))
            for (var progress : item.path("reviews"))
                assertThat(progress.path("state").asString()).isEqualTo("NEW");

        // The original goes, the copy and what was learned in it stay.
        answer("stranger", copy);
        assertThat(call("DELETE", "reviewer", DECKS + "/" + id(deck), null).status())
                .isEqualTo(200);
        assertThat(terms(opened("stranger", id(copy)))).containsExactly("commute", "cut down on");
        assertThat(titles("")).isEmpty();
    }

    @Test
    void aDeckThatIsNotSharedLooksUnknown() {
        String deck = id(created("reviewer", deck("Riêng", "secret", "bí mật")));
        for (boolean wasShared : List.of(false, true)) {
            if (wasShared) {
                share("reviewer", deck);
                // Another member of staff takes it down.
                assertThat(decide("boss", deck, "archive", null, "Sai").status()).isEqualTo(200);
            }
            assertThat(titles("")).isEmpty();
            for (String user : List.of("stranger", "boss", "reviewer")) {
                assertThat(call("GET", user, SHARED + "/" + deck, null).status()).isEqualTo(404);
                assertThat(call("POST", user, SHARED + "/" + deck + "/copy", null).status())
                        .isEqualTo(404);
            }
            assertThat(decide("boss", deck, "archive", null, "Sai").status())
                    .isEqualTo(wasShared ? 409 : 404);
        }
        assertThat(terms(opened("reviewer", deck))).containsExactly("secret");
    }

    @Test
    void onlyTheOwnerTakesADeckOutWithoutAReviewer() {
        String shared = id(created("learner", deck("Chung", "a", "b")));
        share("learner", shared);
        assertThat(titles("")).containsExactly("Chung");
        for (String user : List.of("stranger", "boss")) {
            assertThat(call("DELETE", user, SHARED + "/" + shared, null).status()).isEqualTo(404);
            assertThat(call("GET", user, DECKS + "/" + shared, null).status()).isEqualTo(404);
            assertThat(call("DELETE", user, DECKS + "/" + shared, null).status()).isEqualTo(404);
        }
        assertThat(call("GET", null, SHARED, null).status()).isEqualTo(401);
        assertThat(call("DELETE", "learner", SHARED + "/" + shared, null).status()).isEqualTo(200);
        assertThat(titles("")).isEmpty();
        assertThat(call("DELETE", "learner", SHARED + "/" + shared, null).status()).isEqualTo(409);
        assertThat(terms(opened("learner", shared))).containsExactly("a");
    }
}
