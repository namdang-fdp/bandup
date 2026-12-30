package com.bandup.modules.intake;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.intake.api.IntakeEditor;
import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

/** Reading back, changing and deleting what was sent, over MCP. */
class ItemToolsTest extends McpTestBase {
    @Autowired IntakeEditor<CreateDeckRequest> decks;
    @Autowired IntakeEditor<SaveTestRequest> tests;

    @BeforeEach
    void clearDecks() {
        jdbc.update("DELETE FROM vocabulary.deck");
    }

    private static ObjectNode deck(String title, String... terms) {
        var deck = JSON.createObjectNode().put("title", title);
        var items = deck.putArray("items");
        for (var term : terms) items.addObject().put("term", term).put("meaningVi", "nghĩa");
        return deck;
    }

    @Test
    void readsAndChangesADraftDeck() {
        String token = token("learner", false);
        String id =
                sentOne(token, with(packageOf("DECK", "a"), "one", deck("Trees", "oak", "elm")));
        var read = used(token, "get_item", id(id));
        assertThat(read.path("state").asString()).isEqualTo("DRAFT");
        assertThat(read.path("current").asBoolean()).isTrue();
        assertThat(read.at("/data/items/1/term").asString()).isEqualTo("elm");
        String oak =
                jdbc.queryForObject(
                        "SELECT id::text FROM vocabulary.vocab_item WHERE term = 'oak'",
                        String.class);

        var request = update(read);
        ((ObjectNode) request.path("data")).put("title", "More trees");
        var cards = (ArrayNode) request.at("/data/items");
        ((ObjectNode) cards.get(0)).put("term", "Oak").put("meaningVi", "cây sồi");
        ((ObjectNode) cards.get(1)).put("term", "ash");
        var text = request.deepCopy();
        text.put("content", request.path("data").toString()).remove("data");
        var changed = used(token, "update_item", text);
        assertThat(changed.at("/data/title").asString()).isEqualTo("More trees");
        assertThat(changed.path("data").toString())
                .contains("cây sồi", "ash")
                .doesNotContain("elm");
        assertThat(changed.path("version")).isNotEqualTo(read.path("version"));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT id::text FROM vocabulary.vocab_item WHERE term = 'Oak'",
                                String.class))
                .as("a word that stays keeps its progress")
                .isEqualTo(oak);

        assertThat(refused(token, "update_item", request)).startsWith("ITEM_OUTDATED");
        var broken = update(changed);
        ((ObjectNode) broken.at("/data/items/0")).put("meaningVi", "");
        assertThat(refused(token, "update_item", broken))
                .startsWith("ITEM_REFUSED")
                .contains("items[0].meaningVi");
        assertThat(used(token, "get_item", id(id))).isEqualTo(changed);
    }

    @Test
    void othersReachNothing() {
        String token = token("learner", false);
        String id = sentOne(token, with(packageOf("DECK", "a"), "one", deck("Trees", "oak")));
        var read = used(token, "get_item", id(id));
        String other = token("learner2", false);
        assertThat(refused(other, "get_item", id(id))).startsWith("NOT_FOUND");
        assertThat(refused(other, "update_item", update(read))).startsWith("NOT_FOUND");
        assertThat(refused(other, "delete_draft", id(id))).startsWith("NOT_FOUND");
        var cards = id(id).put("content", "[{\"term\":\"elm\",\"meaningVi\":\"x\"}]");
        assertThat(refused(other, "append_cards", cards)).startsWith("NOT_FOUND");
        assertThat(refused(token, "get_item", id("not an id"))).startsWith("NOT_FOUND");
        assertThat(used(token, "get_item", id(id))).isEqualTo(read);
    }

    @Test
    void aDeckInReviewIsSentAgain() {
        String token = token("learner", false);
        var request = submitted(with(packageOf("DECK", "a"), "one", deck("Trees", "oak")));
        ((ObjectNode) request.at("/items/0")).putArray("notes").addObject().put("text", "Blurred");
        String id = sentOne(token, request);
        var seen = revision(decks, id);

        var change = update(used(token, "get_item", id(id)));
        ((ObjectNode) change.at("/data/items/0")).put("meaningVi", "cây sồi");
        var changed = used(token, "update_item", change);
        assertThat(changed.path("state").asString()).isEqualTo("IN_REVIEW");
        assertThat(changed.at("/findings/0/text").asString()).isEqualTo("Blurred");
        assertThat(revision(decks, id))
                .as("nobody approves what they did not see")
                .isNotEqualTo(seen);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT meaning_vi FROM vocabulary.deck_submission_card",
                                String.class))
                .isEqualTo("cây sồi");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT checked_version FROM intake.item WHERE id = ?::uuid",
                                Integer.class,
                                id))
                .isEqualTo(
                        decks.contents(List.of(UUID.fromString(id)))
                                .get(UUID.fromString(id))
                                .version());

        var empty = update(changed);
        ((ObjectNode) empty.path("data")).putArray("items");
        assertThat(refused(token, "update_item", empty)).contains("DECK_EMPTY");
        assertThat(refused(token, "delete_draft", id(id))).startsWith("ITEM_NOT_EDITABLE");
        var clear = update(changed);
        clear.putArray("notes");
        assertThat(used(token, "update_item", clear).path("findings")).isEmpty();

        publish(decks, id);
        var read = used(token, "get_item", id(id));
        assertThat(read.path("state").asString()).isEqualTo("PUBLISHED");
        assertThat(read.path("version").isNull()).isTrue();
        assertThat(refused(token, "update_item", update(changed))).startsWith("ITEM_NOT_EDITABLE");
        assertThat(refused(token, "delete_draft", id(id))).startsWith("ITEM_NOT_EDITABLE");
    }

    @Test
    void aTestKeepsItsFiles() throws IOException {
        String token = token("learner", false);
        var listening =
                json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.LISTENING)));
        String id = sentOne(token, with(packageOf("TEST", "a"), "one", listening));

        // The recording comes later, as when somebody types the test first.
        var form =
                used(
                        token,
                        "prepare_upload",
                        JSON.createObjectNode()
                                .put("type", "TEST")
                                .put("kind", "AUDIO")
                                .put("contentType", "audio/mpeg"));
        var change = update(used(token, "get_item", id(id)));
        attach(change.at("/data/sections/0"), "AUDIO", send(form, "sound"));
        var with = used(token, "update_item", change);
        assertThat(with.at("/data/sections/0/media/0/id").asString()).isNotEmpty();
        String file =
                jdbc.queryForObject("SELECT object_key FROM content.media_asset", String.class);

        var again = update(with);
        ((ObjectNode) again.path("data")).put("title", "Another title");
        var changed = used(token, "update_item", again);
        assertThat(changed.at("/data/title").asString()).isEqualTo("Another title");
        assertThat(changed.at("/data/sections/0/media")).hasSize(1);
        assertThat(jdbc.queryForObject("SELECT object_key FROM content.media_asset", String.class))
                .isEqualTo(file);

        var foreign = update(changed);
        ((ObjectNode) foreign.at("/data/sections/0/media/0"))
                .put("id", UUID.randomUUID().toString());
        assertThat(refused(token, "update_item", foreign)).startsWith("ITEM_REFUSED");

        used(token, "delete_draft", id(id));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM content.test", Integer.class))
                .isZero();
        var gone = used(token, "get_item", id(id));
        assertThat(gone.path("state").asString()).isEqualTo("DELETED");
        assertThat(gone.path("current").asBoolean()).isFalse();
        assertThat(refused(token, "delete_draft", id(id))).startsWith("NOT_FOUND");
    }

    @Test
    void aTestInReviewIsSentAgainOrStaysThere() {
        String token = token("learner", false);
        String id = sentOne(token, submitted(with(packageOf("TEST", "a"), "one", reading())));
        var read = used(token, "get_item", id(id));
        var seen = revision(tests, id);

        var unfinished = update(read);
        ((ObjectNode) unfinished.path("data")).putArray("sections");
        assertThat(refused(token, "update_item", unfinished)).startsWith("ITEM_REFUSED");
        assertThat(revision(tests, id)).isEqualTo(seen);

        // Accepted by the checks, and then the file is not there.
        var missing = update(read);
        attach(missing.at("/data/sections/0"), "IMAGE", "tmp/nothing/here");
        assertThat(refused(token, "update_item", missing)).startsWith("UPLOAD_MISSING");
        var still = used(token, "get_item", id(id));
        assertThat(still.path("state").asString()).isEqualTo("IN_REVIEW");
        assertThat(still.path("data")).isEqualTo(read.path("data"));

        var change = update(read);
        ((ObjectNode) change.path("data")).put("title", "Another title");
        assertThat(used(token, "update_item", change).path("state").asString())
                .isEqualTo("IN_REVIEW");
        assertThat(revision(tests, id)).isNotEqualTo(seen);
        publish(tests, id);
        assertThat(used(token, "get_item", id(id)).path("state").asString()).isEqualTo("PUBLISHED");
    }

    @Test
    void otherTypesAreReadAsTheyWereSent() {
        String token = token("learner", false);
        var note = JSON.createObjectNode().put("text", "Hello");
        String id = sentOne(token, with(packageOf("NOTE", "a"), "one", note));
        var read = used(token, "get_item", id(id));
        assertThat(read.path("data")).isEqualTo(note);
        assertThat(read.path("current").asBoolean()).isFalse();
        assertThat(read.path("version").isNull()).isTrue();
        assertThat(refused(token, "update_item", update(read).put("version", "1")))
                .startsWith("TYPE_NOT_EDITABLE");
        assertThat(refused(token, "delete_draft", id(id))).startsWith("TYPE_NOT_EDITABLE");
    }

    @Test
    void addsCardsOnce() {
        String token = token("learner", false);
        String id =
                sentOne(
                        token,
                        submitted(with(packageOf("DECK", "a"), "one", deck("Trees", "oak"))));
        var cards = id(id);
        cards.set("cards", deck("", "Oak", "elm", "ash").path("items"));
        var added = used(token, "append_cards", cards);
        assertThat(added.path("added").asInt()).isEqualTo(2);
        assertThat(added.path("skipped").asInt()).isEqualTo(1);
        assertThat(added.path("total").asInt()).isEqualTo(3);
        var seen = revision(decks, id);
        assertThat(used(token, "append_cards", cards).path("added").asInt()).isZero();
        assertThat(revision(decks, id)).as("nothing new, so nothing is sent").isEqualTo(seen);
        assertThat(
                        jdbc.queryForList(
                                "SELECT term FROM vocabulary.deck_submission_card ORDER BY id",
                                String.class))
                .containsExactly("oak", "elm", "ash");

        var many = new String[498];
        for (int i = 0; i < many.length; i++) many[i] = "word " + i;
        var full = id(id).put("content", deck("", many).path("items").toString());
        assertThat(refused(token, "append_cards", full)).startsWith("ITEM_REFUSED").contains("500");
        assertThat(refused(token, "append_cards", id(id).put("content", "[{\"term\":\"x\"}]")))
                .startsWith("INVALID_REQUEST")
                .contains("items[0].meaningVi");

        String test = sentOne(token, with(packageOf("TEST", "b"), "one", reading()));
        assertThat(refused(token, "append_cards", cards.put("id", test))).startsWith("WRONG_TYPE");
    }

    @Test
    void saysWhichWordsAreKnown() {
        String token = token("learner", false);
        sentOne(token, with(packageOf("DECK", "a"), "one", deck("Trees", "Oak")));
        String other = token("learner2", false);
        sentOne(other, with(packageOf("DECK", "a"), "one", deck("Private", "elm")));
        publish(
                decks,
                sentOne(
                        other,
                        submitted(
                                with(
                                        packageOf("DECK", "b"),
                                        "one",
                                        deck("Shared", "oak", "ash")))));

        var asked = JSON.createObjectNode();
        asked.putArray("terms").add("oak").add("ASH").add("elm").add("Elm");
        var found = used(token, "lookup_terms", asked);
        assertThat(found.at("/known/0/term").asString()).isEqualTo("oak");
        assertThat(found.at("/known/0/decks/0/title").asString()).isEqualTo("Trees");
        assertThat(found.at("/known/0/decks/0/own").asBoolean()).isTrue();
        assertThat(found.at("/known/0/decks/1/title").asString()).isEqualTo("Shared");
        assertThat(found.at("/known/0/decks/1/own").asBoolean()).isFalse();
        assertThat(found.at("/known/1/term").asString()).isEqualTo("ASH");
        assertThat(found.path("unknown").toString())
                .as("a private deck of someone else says nothing")
                .isEqualTo("[\"elm\"]");
        asked.putArray("terms").add(" ");
        assertThat(refused(token, "lookup_terms", asked)).startsWith("INVALID_REQUEST");
    }

    @Test
    void aDeckKeepsItsKindTopicAndSource() {
        String token = token("learner", false);
        var schema = used(token, "describe_type", JSON.createObjectNode().put("type", "DECK"));
        for (var field : List.of("kind", "topic", "source"))
            assertThat(schema.toString()).contains("\"" + field + "\"");
        var trees = deck("Trees", "oak").put("kind", "READING").put("topic", "NATURE");
        trees.put("source", "Book X, test 1");
        String id = sentOne(token, with(packageOf("DECK", "a"), "one", trees));
        var cards = id(id);
        cards.set("cards", deck("", "elm").path("items"));
        used(token, "append_cards", cards);

        var change = update(used(token, "get_item", id(id)));
        ((ObjectNode) change.path("data")).put("title", "Wood").put("topic", "SCIENCE");
        var changed = used(token, "update_item", change).path("data");
        assertThat(changed.path("title").asString()).isEqualTo("Wood");
        assertThat(changed.path("kind").asString()).isEqualTo("READING");
        assertThat(changed.path("topic").asString()).isEqualTo("SCIENCE");
        assertThat(changed.path("source").asString()).isEqualTo("Book X, test 1");
        assertThat(changed.path("items")).hasSize(2);

        ((ObjectNode) trees).put("kind", "SPORT");
        var refused = with(packageOf("DECK", "b"), "one", trees);
        assertThat(item(sent(token, refused), "one").at("/findings/0/text").asString())
                .contains("kind");
    }
}
