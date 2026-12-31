package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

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

    private static ObjectNode about(ObjectNode deck, String kind, String topic) {
        return deck.put("kind", kind).put("topic", topic).put("source", "Book X, test 1");
    }

    private JsonNode listed(String user, String query) {
        var reply = call("GET", user, SHARED + query, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        assertThat(reply.body().toString()).doesNotContain("source", "Book X", "copiedFrom");
        return reply.data();
    }

    @Test
    void aSavedDeckKnowsWhereItCameFromAndOnlyItsOwnerSeesThat() {
        String shared =
                id(created("reviewer", about(deck("Trees", "oak", "sồi"), "READING", "NATURE")));
        share("reviewer", shared);
        var before = listed("stranger", "").path(0);
        assertThat(before.path("kind").asString()).isEqualTo("READING");
        assertThat(before.path("topic").asString()).isEqualTo("NATURE");
        assertThat(before.path("savedDeckId").isNull()).isTrue();
        assertThat(call("GET", "stranger", SHARED + "/" + shared, null).data().path("source"))
                .as("inside the deck, not on the shelf")
                .isEqualTo(JSON.valueToTree("Book X, test 1"));

        String copy = SHARED + "/" + shared + "/copy";
        var first = call("POST", "stranger", copy, null);
        assertThat(first.data().path("topic").asString()).isEqualTo("NATURE");
        assertThat(listed("stranger", "").at("/0/savedDeckId").asString())
                .isEqualTo(id(first.data()));
        String second = id(call("POST", "stranger", copy, null).data());
        assertThat(listed("stranger", "").at("/0/savedDeckId").asString())
                .as("the newest one")
                .isEqualTo(second);
        assertThat(listed("learner", "").at("/0/savedDeckId").isNull()).isTrue();
        assertThat(
                        jdbc.queryForMap(
                                "SELECT kind, topic, source, copied_from::text"
                                        + " FROM vocabulary.deck WHERE id = ?::uuid",
                                second))
                .containsEntry("kind", "READING")
                .containsEntry("topic", "NATURE")
                .containsEntry("source", "Book X, test 1")
                .containsEntry("copied_from", shared);

        assertThat(call("DELETE", "stranger", DECKS + "/" + second, null).status()).isEqualTo(200);
        assertThat(listed("stranger", "").at("/0/savedDeckId").asString())
                .isEqualTo(id(first.data()));
        assertThat(call("DELETE", "reviewer", DECKS + "/" + shared, null).status()).isEqualTo(200);
        assertThat(terms(opened("stranger", id(first.data())))).containsExactly("oak");
    }

    @Test
    void theLibraryCanBeReadByKind() {
        for (var kind : List.of("READING", "PARAPHRASE")) {
            var deck = about(deck("Trees " + kind, "oak " + kind, "sồi"), kind, null);
            share("reviewer", id(created("reviewer", deck)));
        }
        assertThat(titles("?kind=PARAPHRASE")).containsExactly("Trees PARAPHRASE");
        assertThat(titles("?kind=PARAPHRASE&query=reading")).isEmpty();
        assertThat(titles("")).hasSize(2);
        assertThat(call("GET", "stranger", SHARED + "?kind=SPORT", null).status()).isEqualTo(400);
    }

    @Test
    void reviewersSeeWhereTheWordsComeFrom() {
        String deck =
                id(created("learner", about(deck("Trees", "oak", "sồi"), "READING", "NATURE")));
        submit("learner", deck);
        var read = submitted("boss", deck);
        assertThat(read.path("source").asString()).isEqualTo("Book X, test 1");
        assertThat(read.path("kind").asString()).isEqualTo("READING");
        assertThat(read.path("topic").asString()).isEqualTo("NATURE");
    }

    @Test
    void myDecksSayWhenIStudiedThem() {
        var studied = created("learner", deck("Studied", "oak", "sồi", "elm", "du"));
        created("learner", deck("New", "ash", "tần bì"));
        answer("learner", studied);
        var list = call("GET", "learner", DECKS, null).data();
        assertThat(list.at("/0/title").asString()).isEqualTo("New");
        assertThat(list.at("/0/lastStudiedAt").isNull()).isTrue();
        assertThat(list.at("/1/lastStudiedAt").asString()).startsWith("20");
    }

    @Test
    void renamingKeepsWhatTheWebDoesNotShow() {
        String deck =
                id(created("learner", about(deck("Trees", "oak", "sồi"), "READING", "NATURE")));
        var change = JSON.createObjectNode().put("title", "Wood").put("topic", "SCIENCE");
        var saved = call("PUT", "learner", DECKS + "/" + deck, change).data();
        assertThat(saved.path("topic").asString()).isEqualTo("SCIENCE");
        assertThat(kindAndSource(deck)).isEqualTo("READING Book X, test 1");
        change.remove("topic");
        change.put("kind", "SPELLING").put("source", "Book Y");
        assertThat(call("PUT", "learner", DECKS + "/" + deck, change).data().path("topic").isNull())
                .isTrue();
        assertThat(kindAndSource(deck)).isEqualTo("SPELLING Book Y");
        change.put("topic", "SPORT");
        assertThat(call("PUT", "learner", DECKS + "/" + deck, change).status()).isEqualTo(400);
        change.put("topic", "NATURE").put("source", "x".repeat(201));
        assertThat(call("PUT", "learner", DECKS + "/" + deck, change).status()).isEqualTo(400);
    }

    @Test
    void aDeckHasItsShelfAndTheLevelOfMostOfItsCards() {
        var deck = deck("Ăn uống").put("shelf", "BEGINNER_FOOD");
        for (var level : new String[] {"B1", "A1", "B1", "A1", null}) {
            var card = card("food " + deck.path("items").size(), "món");
            if (level != null) card.put("level", level);
            deck.withArray("items").add(card);
        }
        String shared = id(created("reviewer", deck));
        submit("reviewer", shared);
        assertThat(submitted("boss", shared).path("shelf").asString()).isEqualTo("BEGINNER_FOOD");
        share("reviewer", id(created("reviewer", deck("Khác", "oak", "sồi"))));
        var submission = submitted("boss", shared).path("submissionId").asString();
        assertThat(decide("boss", shared, "publish", submission, null).status()).isEqualTo(200);

        var listed = listed("stranger", "");
        assertThat(listed.at("/0/shelf").asString()).isEqualTo("BEGINNER_FOOD");
        assertThat(listed.at("/0/level").asString()).as("the lower of two").isEqualTo("A1");
        assertThat(listed.at("/1/shelf").isNull()).isTrue();
        assertThat(listed.at("/1/level").isNull()).isTrue();

        String copy = id(call("POST", "stranger", SHARED + "/" + shared + "/copy", null).data());
        assertThat(shelf(copy)).as("only the library has shelves").isNull();
        var change = JSON.createObjectNode().put("title", "Đồ ăn");
        assertThat(call("PUT", "reviewer", DECKS + "/" + shared, change).status()).isEqualTo(200);
        assertThat(shelf(shared)).as("the web does not show it").isEqualTo("BEGINNER_FOOD");
        assertThat(call("POST", "learner", DECKS, deck.put("shelf", "SPORT")).status())
                .isEqualTo(400);
    }

    private String shelf(String deck) {
        return jdbc.queryForObject(
                "SELECT shelf FROM vocabulary.deck WHERE id = ?::uuid", String.class, deck);
    }

    @Test
    void aWordLeadsToTheDecksItIsIn() {
        var office =
                created(
                        "reviewer",
                        deck("Văn phòng", "price list", "bảng giá", "50% off", "giảm một nửa"));
        share("reviewer", id(office));
        share("reviewer", id(created("reviewer", deck("Mua sắm", "Price", "giá", "rice", "gạo"))));
        created("reviewer", deck("Riêng", "price tag", "thẻ giá"));

        var words = call("GET", "stranger", SHARED + "/words?query=%20RICE%20", null).data();
        assertThat(words.valueStream().map(word -> word.path("term").asString()))
                .containsExactly("rice", "Price", "price list");
        assertThat(words.at("/2/meaningVi").asString()).isEqualTo("bảng giá");
        assertThat(words.at("/2/title").asString()).isEqualTo("Văn phòng");
        assertThat(words.at("/2/deckId").asString()).isEqualTo(id(office));
        assertThat(call("GET", "stranger", SHARED + "/words?query=%25", null).data())
                .as("a sign, not a pattern")
                .hasSize(1);

        for (var query : List.of("", "?query=", "?query=%20", "?query=" + "x".repeat(201)))
            assertThat(call("GET", "stranger", SHARED + "/words" + query, null).status())
                    .as(query)
                    .isEqualTo(400);
        assertThat(call("GET", null, SHARED + "/words?query=rice", null).status()).isEqualTo(401);
    }

    private String kindAndSource(String deck) {
        return jdbc.queryForObject(
                "SELECT kind || ' ' || source FROM vocabulary.deck WHERE id = ?::uuid",
                String.class,
                deck);
    }
}
