package com.bandup.modules.vocabulary;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.net.URLEncoder;
import java.text.Normalizer;
import java.util.List;
import java.util.function.Consumer;
import java.util.stream.IntStream;

class DeckTest extends DeckApiTestBase {
    private List<String> titles(String user, String query) {
        var reply = call("GET", user, DECKS + query, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data().valueStream().map(deck -> deck.path("title").asString()).toList();
    }

    @Test
    void keepsWhatOldDecksDid() {
        var deck =
                created(
                        "learner",
                        deck(
                                        "Academic Word List",
                                        "allocate",
                                        "phân bổ",
                                        "derive",
                                        "bắt nguồn",
                                        "decline",
                                        "suy giảm")
                                .put("description", "Tuần 1"));
        String path = DECKS + "/" + id(deck);
        assertThat(opened("learner", id(deck))).isEqualTo(deck);
        assertThat(deck.path("title").asString()).isEqualTo("Academic Word List");
        assertThat(deck.path("description").asString()).isEqualTo("Tuần 1");
        assertThat(terms(deck)).containsExactly("allocate", "derive", "decline");
        assertThat(deck.at("/items/1/meaningVi").asString()).isEqualTo("bắt nguồn");

        var renamed = JSON.createObjectNode().put("title", " AWL 1 ");
        assertThat(call("PUT", "learner", path, renamed).status()).isEqualTo(200);
        var after = opened("learner", id(deck));
        assertThat(after.path("title").asString()).isEqualTo("AWL 1");
        assertThat(after.path("description").isNull()).isTrue();
        assertThat(after.path("items")).isEqualTo(deck.path("items"));

        var deleted = call("DELETE", "learner", path, null);
        assertThat(deleted.status()).isEqualTo(200);
        assertThat(deleted.body().has("data")).isFalse();
        assertThat(call("GET", "learner", path, null).status()).isEqualTo(404);
        assertThat(rows("vocab_item")).isZero();
    }

    @Test
    void keepsTheDetailsOfAWord() {
        var full =
                card("cut down on", "cắt giảm")
                        .put("partOfSpeech", "cụm động từ")
                        .put("ipa", "/kʌt daʊn ɒn/")
                        .put("exampleEn", "I cut down on plastic.")
                        .put("exampleVi", "Em hạn chế đồ nhựa.")
                        .put("level", "B2")
                        .put("topic", "Environment")
                        .put("sourceSentence", "Cities must cut down on waste.")
                        .put("sourceRef", "Book X, test 2");
        full.putArray("collocations").add("cut down on waste").add("cut down on sugar");
        full.putArray("wordFamily").add("cutback");
        full.putArray("synonyms").add("reduce").add("lessen");
        full.putArray("antonyms").add("increase");
        var blank =
                card(" commute ", " đi lại ")
                        .put("partOfSpeech", " ")
                        .put("ipa", "")
                        .put("exampleEn", " ")
                        .put("exampleVi", " ");
        var request = deck("Môi trường");
        ((ArrayNode) request.path("items")).add(full).add(blank).add(card("take up", "bắt đầu"));

        var items = opened("learner", id(created("learner", request))).path("items");

        assertThat(fields(items.get(0))).isEqualTo(full);
        for (var item : List.of(items.get(1), items.get(2))) {
            for (String field :
                    List.of(
                            "partOfSpeech",
                            "ipa",
                            "exampleEn",
                            "exampleVi",
                            "level",
                            "topic",
                            "sourceSentence",
                            "sourceRef")) assertThat(item.path(field).isNull()).as(field).isTrue();
            for (String list : List.of("collocations", "wordFamily", "synonyms", "antonyms"))
                assertThat(item.path(list).toString()).as(list).isEqualTo("[]");
        }
        assertThat(items.at("/1/term").asString()).isEqualTo("commute");
        assertThat(items.at("/1/meaningVi").asString()).isEqualTo("đi lại");
    }

    @Test
    void sendsAnEmptyListForAWordStoredWithoutCollocations() {
        var deck = created("learner", deck("Imported", "commute", "đi lại"));
        jdbc.update("UPDATE vocabulary.vocab_item SET collocations = NULL");

        var item = opened("learner", id(deck)).at("/items/0");

        assertThat(item.path("collocations").toString()).isEqualTo("[]");
    }

    /** What the learner typed, without what the server adds. */
    private static JsonNode fields(JsonNode item) {
        return ((ObjectNode) item.deepCopy())
                .retain(
                        "term",
                        "meaningVi",
                        "partOfSpeech",
                        "ipa",
                        "exampleEn",
                        "exampleVi",
                        "collocations",
                        "wordFamily",
                        "synonyms",
                        "antonyms",
                        "level",
                        "topic",
                        "sourceSentence",
                        "sourceRef");
    }

    @Test
    void keepsTheOrderOfALargeDeck() {
        var deck = created("learner", deck("Big", 500));
        assertThat(terms(opened("learner", id(deck))))
                .isEqualTo(IntStream.range(0, 500).mapToObj(i -> "word " + i).toList());
    }

    @Test
    void storesPrivateManualWords() {
        created("learner", deck("Mine", "commute", "đi lại"));
        String learner = userId("learner");
        assertThat(
                        jdbc.queryForList(
                                "SELECT d.visibility, i.source, d.owner_id::text AS deck_owner,"
                                        + " i.owner_id::text AS item_owner"
                                        + " FROM vocabulary.deck d"
                                        + " JOIN vocabulary.vocab_item i ON i.deck_id = d.id"))
                .singleElement()
                .satisfies(row -> {
                    assertThat(row.get("visibility")).isEqualTo("PRIVATE");
                    assertThat(row.get("source")).isEqualTo("MANUAL");
                    assertThat(row.get("deck_owner")).isEqualTo(learner);
                    assertThat(row.get("item_owner")).isEqualTo(learner);
                });
    }

    @Test
    void listsMyDecksOnly() {
        created("learner", deck("One", "a", "b"));
        created("learner", deck("Empty"));
        created("learner", deck("Three", "a", "b", "c", "d", "e", "f"));
        created("stranger", deck("Theirs", "a", "b"));

        var reply = call("GET", "learner", DECKS + "?size=2", null);
        assertThat(titles("learner", "?size=2")).containsExactly("Three", "Empty");
        assertThat(reply.data().at("/0/itemCount").asInt()).isEqualTo(3);
        assertThat(reply.data().at("/1/itemCount").asInt(-1)).isZero();
        assertThat(reply.body().at("/meta/total").asInt()).isEqualTo(3);
        assertThat(titles("learner", "?size=2&page=1")).containsExactly("One");
        assertThat(titles("stranger", "")).containsExactly("Theirs");
        assertThat(titles("reviewer", "")).isEmpty();
        for (String bad : List.of("?size=101", "?size=0", "?page=-1", "?query=" + "x".repeat(201)))
            assertThat(call("GET", "learner", DECKS + bad, null).status()).as(bad).isEqualTo(400);
    }

    @Test
    void searchesTheTitle() {
        for (String title : List.of("MÔI TRƯỜNG", "Giáo dục", "Đúng 100%", "1000 từ", "a_b", "axb"))
            created("learner", deck(title));
        assertThat(titles("learner", "?query=m%C3%B4i%20tr%C6%B0%E1%BB%9Dng"))
                .containsExactly("MÔI TRƯỜNG");
        assertThat(titles("learner", "?query=100%25")).containsExactly("Đúng 100%");
        assertThat(titles("learner", "?query=a_b")).containsExactly("a_b");
        assertThat(titles("learner", "?query=%5C")).isEmpty();
    }

    @Test
    void showsTheFirstWord() {
        var deck = created("learner", deck("Mine", "commute", "đi lại", "take up", "bắt đầu"));
        created("learner", deck("Empty"));
        var list = call("GET", "learner", DECKS, null).data();
        assertThat(list.at("/0/coverTerm").isNull()).isTrue();
        assertThat(list.at("/1/coverTerm").asString()).isEqualTo("commute");
        String first = DECKS + "/" + id(deck) + "/items/" + id(deck.at("/items/0"));
        assertThat(call("DELETE", "learner", first, null).status()).isEqualTo(200);
        assertThat(call("GET", "learner", DECKS, null).data().at("/1/coverTerm").asString())
                .isEqualTo("take up");
    }

    /**
     * Text copied from elsewhere may hold marks apart from their letters, or characters nobody
     * sees.
     */
    @Test
    void storesTextInOneForm() {
        String apart = Normalizer.normalize("Môi trường", Normalizer.Form.NFD);
        String family = "👩🏽\u200D💻 ❤️\u200D🔥";
        var request =
                deck("\uFEFF" + apart + "\u200B", "com\u200Bmute\u200D", apart, family, "gia đình");
        var deck = opened("learner", id(created("learner", request)));
        assertThat(deck.path("title").asString()).isEqualTo("Môi trường");
        assertThat(terms(deck)).containsExactly("commute", family);
        assertThat(deck.at("/items/0/meaningVi").asString()).isEqualTo("Môi trường");
        for (String query : List.of("môi trường", apart, "\u200Bmôi"))
            assertThat(titles("learner", "?query=" + URLEncoder.encode(query, UTF_8)))
                    .as(query)
                    .containsExactly("Môi trường");
        for (String nothing : List.of("\u200B", " \uFEFF ", "\u200D"))
            assertThat(call("POST", "learner", DECKS, deck("Mine", nothing, "x")).status())
                    .isEqualTo(400);
    }

    @Test
    void strangersSeeNothing() {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        var update = JSON.createObjectNode().put("title", "Taken");
        for (String user : OTHERS) {
            for (String method : List.of("GET", "PUT", "DELETE")) {
                var body = method.equals("PUT") ? update : null;
                var reply = call(method, user, DECKS + "/" + id(deck), body);
                assertThat(reply.status()).as(user + " " + method).isEqualTo(404);
                assertThat(reply.body())
                        .isEqualTo(call(method, user, DECKS + "/" + unknownId(), body).body());
            }
        }
        for (String method : List.of("GET", "PUT", "DELETE"))
            assertThat(call(method, null, DECKS + "/" + id(deck), update).status()).isEqualTo(401);
        for (String method : List.of("GET", "POST"))
            assertThat(call(method, null, DECKS, update).status()).isEqualTo(401);
        assertThat(opened("learner", id(deck))).isEqualTo(deck);
    }

    private static ObjectNode with(Consumer<ObjectNode> change) {
        var deck = deck("Fine", "good", "tốt", "bad", "xấu");
        change.accept(deck);
        return deck;
    }

    private static ObjectNode withCard(Consumer<ObjectNode> change) {
        return with(deck -> change.accept((ObjectNode) deck.at("/items/1")));
    }

    @Test
    void refusesBadText() {
        var bad =
                List.of(
                        with(d -> d.remove("title")),
                        with(d -> d.put("title", "  ")),
                        with(d -> d.put("title", "x".repeat(201))),
                        with(d -> d.put("title", "nul\u0000")),
                        with(d -> d.put("description", "x".repeat(1001))),
                        with(d -> d.putArray("items").addNull()),
                        withCard(c -> c.remove("term")),
                        withCard(c -> c.remove("meaningVi")),
                        withCard(c -> c.put("term", " ")),
                        withCard(c -> c.put("meaningVi", " ")),
                        withCard(c -> c.put("term", "x".repeat(201))),
                        withCard(c -> c.put("term", "nul\u0000")),
                        withCard(c -> c.put("meaningVi", "x".repeat(1001))),
                        withCard(c -> c.put("partOfSpeech", "x".repeat(51))),
                        withCard(c -> c.put("ipa", "x".repeat(201))),
                        withCard(c -> c.put("exampleEn", "x".repeat(1001))),
                        withCard(c -> c.put("exampleVi", "x".repeat(1001))),
                        withCard(c -> c.putArray("collocations").add(" ")),
                        withCard(c -> c.putArray("collocations").addNull()),
                        withCard(c -> c.putArray("collocations").add("x".repeat(201))),
                        withCard(c -> {
                            var many = c.putArray("collocations");
                            for (int i = 0; i < 21; i++) many.add("cut " + i);
                        }),
                        withCard(c -> c.putArray("synonyms").add("x".repeat(201))),
                        withCard(c -> c.putArray("antonyms").addNull()),
                        withCard(c -> c.putArray("wordFamily").add("nul\u0000")),
                        withCard(c -> c.put("level", "D1")),
                        withCard(c -> c.put("topic", "x".repeat(101))),
                        withCard(c -> c.put("sourceSentence", "x".repeat(1001))),
                        withCard(c -> c.put("sourceRef", "x".repeat(301))),
                        deck("Too big", 501));
        for (var request : bad) {
            var reply = call("POST", "learner", DECKS, request);
            assertThat(reply.status()).as(request.toString()).isEqualTo(400);
            assertThat(reply.error()).isEqualTo("INVALID_REQUEST");
        }
        assertThat(rows("deck")).isZero();
        assertThat(rows("vocab_item")).isZero();
        created("learner", with(d -> d.put("title", "x".repeat(200)).remove("items")));
    }

    @Test
    void stopsAtAHundredDecks() {
        jdbc.update(
                "INSERT INTO vocabulary.deck (id, owner_id, title, visibility, created_at, updated_at)"
                        + " SELECT gen_random_uuid(), ?::uuid, 'Deck', 'PRIVATE', now(), now()"
                        + " FROM generate_series(1, 99)",
                userId("learner"));
        created("learner", deck("The hundredth"));
        var refused = call("POST", "learner", DECKS, deck("One too many"));
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.error()).isEqualTo("TOO_MANY_DECKS");
        assertThat(rows("deck")).isEqualTo(100);
        created("stranger", deck("Mine"));
    }

    @Test
    void limitsWrites() {
        var statuses =
                IntStream.range(0, 80)
                        .mapToObj(i -> call("POST", "eager", DECKS, deck("Deck " + i)).status())
                        .toList();
        assertThat(statuses.subList(0, 60)).containsOnly(201);
        assertThat(statuses).contains(429);
        created("calm", deck("Mine"));
    }

    @Test
    void keepsOnlyTheFastestMatchingGameOfTheOwner() {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        String path = DECKS + "/" + id(deck) + "/match-record";
        assertThat(deck.path("matchBestMs").isNull()).isTrue();
        for (var game :
                List.of(
                        List.of(50_000, 50_000),
                        List.of(60_000, 50_000),
                        List.of(42_300, 42_300))) {
            var reply =
                    call("PUT", "learner", path, JSON.createObjectNode().put("ms", game.get(0)));
            assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
            assertThat(reply.data().path("bestMs").asInt()).isEqualTo(game.get(1));
        }
        for (String other : OTHERS)
            assertThat(call("PUT", other, path, JSON.createObjectNode().put("ms", 5_000)).status())
                    .isEqualTo(404);
        for (int absurd : List.of(-1, 0, 2_999, 3_600_001))
            assertThat(
                            call("PUT", "learner", path, JSON.createObjectNode().put("ms", absurd))
                                    .status())
                    .isEqualTo(400);
        assertThat(call("PUT", "learner", path, JSON.createObjectNode()).status()).isEqualTo(400);
        assertThat(opened("learner", id(deck)).path("matchBestMs").asInt()).isEqualTo(42_300);
    }
}
