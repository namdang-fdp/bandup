package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.intake.IntakeTestBase;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.dto.IntakeActor;
import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.List;
import java.util.UUID;

/** Decks sent in packages, and how what happens on the web shows at the gate. */
class DeckIntakeTest extends IntakeTestBase {
    @Autowired IntakeHandler<CreateDeckRequest> decks;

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

    private static ObjectNode packageOf(String ref) {
        return packageOf("DECK", ref);
    }

    private static UUID uuid(JsonNode item) {
        return UUID.fromString(item.path("id").asString());
    }

    private static String contentId(JsonNode item) {
        return item.at("/content/contentId").asString();
    }

    private String state(JsonNode item) {
        return decks.contents(List.of(uuid(item))).get(uuid(item)).state();
    }

    private IntakeActor reviewer() {
        return new IntakeActor(UUID.fromString(userId("reviewer2")), false);
    }

    private void publish(JsonNode item) {
        var revision = decks.contents(List.of(uuid(item))).get(uuid(item)).revision();
        decks.publish(reviewer(), UUID.randomUUID(), uuid(item), revision);
    }

    @Test
    void theExampleIsAccepted() {
        String token = token("learner", false);
        var example = call("GET", "/intake/types/DECK", token, null).data().path("example");
        var request = submitted(with(packageOf("a"), "one", example));
        var checked = call("POST", "/intake/check", token, request.toString()).data();
        assertThat(checked.at("/items/0/accepted").asBoolean()).isTrue();
        assertThat(checked.at("/items/0/findings")).isEmpty();
    }

    @Test
    void aPersonalDeckIsTheSendersAlone() {
        var sent = sent(token("learner", false), with(packageOf("a"), "one", deck("Trees", "oak")));
        var item = item(sent, "one");
        assertThat(state(item)).isEqualTo("DRAFT");
        String path = "/decks/" + contentId(item);
        assertThat(api.send("GET", path, "learner", null).data().at("/items/0/term").asString())
                .isEqualTo("oak");
        assertThat(api.send("GET", path, "learner2", null).status()).isEqualTo(404);
        assertThat(api.send("GET", "/shared-decks", "learner2", null).data().path("items"))
                .isEmpty();
    }

    @Test
    void goesFromThePackageToEverybodyAndBack() {
        var request = submitted(with(packageOf("a"), "one", deck("Trees", "oak", "ash")));
        var item = item(sent(token("learner", false), request), "one");
        assertThat(state(item)).isEqualTo("IN_REVIEW");
        String path = "/shared-decks/" + contentId(item);
        assertThat(api.send("GET", path, "learner2", null).status()).isEqualTo(404);
        publish(item);
        assertThat(state(item)).isEqualTo("PUBLISHED");
        assertThat(api.send("GET", path, "learner2", null).status()).isEqualTo(200);

        // Sent again on the web: learners still see the first, and that is what can be taken down.
        String submit = "/decks/" + contentId(item) + "/submit";
        assertThat(api.send("POST", submit, "learner", null).status()).isEqualTo(200);
        assertThat(state(item)).isEqualTo("PUBLISHED");
        decks.retract(reviewer(), UUID.randomUUID(), uuid(item), "Sai nghĩa");
        assertThat(state(item)).as("the newer one still waits").isEqualTo("IN_REVIEW");
        assertThat(api.send("GET", path, "learner2", null).status()).isEqualTo(404);
    }

    @Test
    void beingGivenBackIsNoEdit() {
        var request = submitted(with(packageOf("a"), "one", deck("Trees", "oak")));
        var item = item(sent(token("learner", false), request), "one");
        var waiting = decks.contents(List.of(uuid(item))).get(uuid(item));
        decks.giveBack(reviewer(), UUID.randomUUID(), uuid(item), waiting.revision(), "Thêm ví dụ");
        var back = decks.contents(List.of(uuid(item))).get(uuid(item));
        assertThat(back.state()).isEqualTo("DRAFT");
        assertThat(back.version()).isEqualTo(waiting.version());
    }

    @Test
    void sayingItTwiceChangesNothing() {
        String token = token("learner", false);
        var request = submitted(with(packageOf("a"), "one", deck("Trees", "oak")));
        var sent = sent(token, request);
        jdbc.update("UPDATE intake.item SET state = 'PENDING', findings = '[]'");
        packageJob.run(uuid(sent));
        var again = item(done(token, sent.path("id").asString()), "one");
        assertThat(again.path("findings")).isEmpty();
        assertThat(contentId(again)).isEqualTo(contentId(item(sent, "one")));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM vocabulary.deck_submission", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void aDeckIsNoCopyOfItself() {
        String token = token("learner", false);
        var sent = sent(token, with(packageOf("a"), "one", deck("Trees", "oak")));
        jdbc.update("UPDATE intake.item SET state = 'PENDING', findings = '[]'");
        packageJob.run(uuid(sent));
        var again = item(done(token, sent.path("id").asString()), "one");
        assertThat(again.path("findings")).isEmpty();
    }

    @Test
    void findsRepeatedWordsAndCopies() {
        String token = token("learner", false);
        var first = submitted(with(packageOf("a"), "one", deck("Trees", "oak", "ash", "elm")));
        publish(item(sent(token, first), "one"));

        var request = submitted(packageOf("b"));
        with(request, "twice", deck("Birds", "crow", "Crow", "owl"));
        with(request, "copy", deck("Wood", "OAK", "ash", "pine"));
        with(request, "half", deck("Mixed", "oak", "ash", "cat", "dog"));
        with(request, "again", deck("More birds", "crow", "owl", "hen"));
        with(request, "empty", deck("Nothing"));
        var lost = deck("Lost", "gull", "tern").put("partCode", "READING_PASSAGE_1");
        with(request, "lost", lost.put("testId", unknownId()));
        var sent = sent(token, request);

        assertThat(finding(item(sent, "twice"))).isEqualTo("DUPLICATE_TERM");
        assertThat(item(sent, "twice").at("/findings/0/text").asString()).isEqualTo("crow");
        assertThat(finding(item(sent, "copy"))).isEqualTo("DUPLICATE");
        assertThat(item(sent, "copy").at("/findings/0/text").asString()).isEqualTo("2/3 · Trees");
        assertThat(finding(item(sent, "half"))).isEmpty();
        assertThat(finding(item(sent, "again"))).isEqualTo("DUPLICATE_IN_PACKAGE");
        assertThat(finding(item(sent, "empty"))).isEqualTo("DECK_EMPTY");
        assertThat(finding(item(sent, "lost"))).isEqualTo("UNKNOWN_READING");
        assertThat(item(sent, "empty").path("state").asString()).isEqualTo("REJECTED");
    }

    @Test
    void tellsTheSenderAboutTheirOwnDecks() {
        String token = token("learner", false);
        sent(token, with(packageOf("a"), "one", deck("My trees", "oak", "ash")));
        var again = with(packageOf("b"), "two", deck("Wood", "Oak", "ash", "elm"));
        var finding = item(sent(token, again), "two").at("/findings/0");
        assertThat(finding.path("code").asString()).isEqualTo("DUPLICATE_OWN");
        assertThat(finding.path("text").asString()).isEqualTo("2/3 · My trees");
        assertThat(finding.path("blocking").asBoolean()).isFalse();

        // Somebody else learns nothing about it, and neither does a reviewer.
        var other = with(packageOf("c"), "three", deck("Wood", "oak", "ash"));
        assertThat(item(sent(token("learner2", false), other), "three").path("findings")).isEmpty();
        var asked = submitted(with(packageOf("d"), "four", deck("Wood", "oak", "ash")));
        assertThat(
                        call("POST", "/intake/check", token, asked.toString())
                                .data()
                                .at("/items/0/findings/0/code")
                                .asString())
                .isEqualTo("DUPLICATE_OWN");
        assertThat(item(sent(token, asked), "four").path("findings")).isEmpty();
    }

    @Test
    void findsACopyThatWasPublishedMeanwhile() {
        var request = submitted(packageOf("a"));
        with(request, "one", deck("Trees", "oak", "ash"));
        var one = item(sent(token("learner", false), request), "one");
        var other = submitted(with(packageOf("a"), "two", deck("Wood", "oak", "ash")));
        var two = item(sent(token("learner2", false), other), "two");
        assertThat(decks.recheck(uuid(two))).isEmpty();
        publish(one);
        assertThat(decks.recheck(uuid(two))).extracting("code").containsExactly("DUPLICATE");
    }

    @Test
    void aBulkPackageIsNotHeldUpByTheLimitsOfTheWeb() {
        String bulk = bulkToken();
        var request = submitted(packageOf("a"));
        for (int i = 0; i < 30; i++) with(request, "d" + i, deck("Deck " + i, "word" + i));
        for (var item : sent(bulk, request).path("items"))
            assertThat(state(item)).isEqualTo("IN_REVIEW");
    }
}
