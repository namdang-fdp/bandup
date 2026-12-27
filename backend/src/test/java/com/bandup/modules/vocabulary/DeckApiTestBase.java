package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.CatalogApiTestBase;

import org.junit.jupiter.api.BeforeEach;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.List;

/** Reuses the running application of the catalog tests. "reviewer" may review tests. */
public abstract class DeckApiTestBase extends CatalogApiTestBase {
    protected static final String DECKS = "/decks";

    /** Every kind of user who must not see a learner's deck. */
    protected static final List<String> OTHERS = List.of("stranger", "reviewer", "boss");

    @BeforeEach
    void clearDecks() {
        jdbc.update("DELETE FROM vocabulary.deck");
        grant("boss", "ADMIN");
    }

    protected static ObjectNode card(String term, String meaningVi) {
        return JSON.createObjectNode().put("term", term).put("meaningVi", meaningVi);
    }

    /** A deck as the old app sent it: a title and the fronts and backs of its cards. */
    protected static ObjectNode deck(String title, String... frontsAndBacks) {
        var deck = JSON.createObjectNode().put("title", title);
        var items = deck.putArray("items");
        for (int i = 0; i < frontsAndBacks.length; i += 2)
            items.add(card(frontsAndBacks[i], frontsAndBacks[i + 1]));
        return deck;
    }

    protected static ObjectNode deck(String title, int cards) {
        var deck = deck(title);
        var items = (ArrayNode) deck.path("items");
        for (int i = 0; i < cards; i++) items.add(card("word " + i, "nghĩa " + i));
        return deck;
    }

    protected Reply call(String method, String user, String path, JsonNode body) {
        return api.send(method, path, user, body == null ? null : body.toString());
    }

    /** Saves a new deck and returns the response data. */
    protected JsonNode created(String user, ObjectNode deck) {
        var reply = call("POST", user, DECKS, deck);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return reply.data();
    }

    protected JsonNode opened(String user, String deck) {
        var reply = call("GET", user, DECKS + "/" + deck, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    protected static String id(JsonNode node) {
        return node.path("id").asString();
    }

    protected static List<String> terms(JsonNode deck) {
        return deck.path("items").valueStream().map(item -> item.path("term").asString()).toList();
    }

    protected int rows(String table) {
        return jdbc.queryForObject("SELECT count(*) FROM vocabulary." + table, Integer.class);
    }

    protected Reply submit(String user, String deck) {
        return call("POST", user, DECKS + "/" + deck + "/submit", null);
    }

    /** As a reviewer reads it. */
    protected JsonNode submitted(String user, String deck) {
        var reply = call("GET", user, "/admin/decks/" + deck, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    protected Reply decide(
            String user, String deck, String action, String submission, String note) {
        var body = JSON.createObjectNode();
        if (submission != null) body.put("submissionId", submission);
        if (note != null) body.put("note", note);
        return call("POST", user, "/admin/decks/" + deck + "/" + action, body);
    }

    /** The whole way into the library. */
    protected void share(String owner, String deck) {
        var asked = submit(owner, deck);
        assertThat(asked.status()).as(asked.body().toString()).isEqualTo(200);
        String submission = submitted("boss", deck).path("submissionId").asString();
        var done = decide("boss", deck, "publish", submission, null);
        assertThat(done.status()).as(done.body().toString()).isEqualTo(200);
    }
}
