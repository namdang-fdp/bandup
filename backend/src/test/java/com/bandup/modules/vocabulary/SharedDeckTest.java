package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.Map;
import java.util.UUID;

class SharedDeckTest extends DeckApiTestBase {
    private static final String SHARED = "/shared-decks";

    private Reply share(String user, String deck) {
        return call("PUT", user, SHARED + "/" + deck, null);
    }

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
        var request = deck("Môi trường", "commute", "đi lại").put("description", "Tuần 1");
        request.withArray("items").add(full);
        var deck = created("reviewer", request);
        answer("reviewer", deck);
        assertThat(deck.path("visibility").asString()).isEqualTo("PRIVATE");
        assertThat(share("reviewer", id(deck)).status()).isEqualTo(200);
        assertThat(share("reviewer", id(deck)).status()).isEqualTo(200);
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
                assertThat(call("DELETE", "boss", SHARED + "/" + deck, null).status())
                        .isEqualTo(200);
            }
            assertThat(titles("")).isEmpty();
            for (String user : List.of("stranger", "boss", "reviewer")) {
                assertThat(call("GET", user, SHARED + "/" + deck, null).status()).isEqualTo(404);
                assertThat(call("POST", user, SHARED + "/" + deck + "/copy", null).status())
                        .isEqualTo(404);
            }
            assertThat(call("DELETE", "boss", SHARED + "/" + deck, null).status()).isEqualTo(404);
        }
        assertThat(terms(opened("reviewer", deck))).containsExactly("secret");
    }

    @Test
    void learnersShareNothingAndTakeNothingDown() {
        String own = id(created("learner", deck("Của tôi", "a", "b")));
        assertThat(share("learner", own).status()).isEqualTo(403);
        assertThat(share("boss", own).status()).isEqualTo(404);

        String shared = id(created("reviewer", deck("Chung", "a", "b")));
        share("reviewer", shared);
        assertThat(call("DELETE", "learner", SHARED + "/" + shared, null).status()).isEqualTo(403);
        assertThat(call("GET", "learner", DECKS + "/" + shared, null).status()).isEqualTo(404);
        assertThat(call("DELETE", "learner", DECKS + "/" + shared, null).status()).isEqualTo(404);
        assertThat(call("GET", null, SHARED, null).status()).isEqualTo(401);
        assertThat(titles("")).containsExactly("Chung");
    }

    @Test
    void anEmptyDeckIsNotShared() {
        var reply = share("reviewer", id(created("reviewer", deck("Trống"))));
        assertThat(reply.status()).isEqualTo(409);
        assertThat(reply.body().toString()).contains("DECK_EMPTY");
    }
}
