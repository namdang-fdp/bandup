package com.bandup.modules.intake;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.intake.dto.request.SendPackageRequest;
import com.bandup.modules.intake.job.PackageUpkeepJob;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

/** The gate itself, with a type that only these tests know. */
class PackageTest extends IntakeTestBase {
    @Autowired PackageUpkeepJob upkeep;

    private String token;

    @BeforeEach
    void forgetNotes() {
        NoteHandler.NOTES.clear();
        NoteHandler.TRIES.clear();
        token = token("sender", false);
    }

    private static ObjectNode notes(String senderRef, String... texts) {
        var request = packageOf("NOTE", senderRef);
        for (int i = 0; i < texts.length; i++) with(request, "n" + i, note(texts[i]));
        return request;
    }

    private static JsonNode note(String text) {
        return JSON.createObjectNode().put("text", text);
    }

    private int packages() {
        return jdbc.queryForObject("SELECT count(*) FROM intake.package", Integer.class);
    }

    @Test
    void newTypeNeedsNoChangeHere() {
        var types = call("GET", "/intake/types", token, null).data();
        assertThat(types.valueStream().map(type -> type.path("code").asString())).contains("NOTE");
        var type = call("GET", "/intake/types/NOTE", token, null).data();
        assertThat(type.at("/example/text").asString()).isEqualTo("Hello");
        assertThat(type.at("/schema/properties/number/type").toString()).contains("integer");
        assertThat(type.at("/schema/required").toString()).contains("text");
        assertThat(call("GET", "/intake/types/NONE", token, null).status()).isEqualTo(404);

        String id =
                call("POST", PACKAGES, token, notes("a", "one").toString())
                        .data()
                        .path("id")
                        .asString();
        var sent = done(token, id);
        assertThat(item(sent, "n0").path("state").asString()).isEqualTo("CREATED");
        assertThat(item(sent, "n0").at("/content/state").asString()).isEqualTo("DRAFT");
        assertThat(NoteHandler.NOTES).hasSize(1);
        assertThat(NoteHandler.NOTES.values())
                .allMatch(note ->
                        note.limited() && note.senderId().toString().equals(userId("sender")));
    }

    @Test
    void submittedItemsWaitForAReviewer() {
        var sent = sent(token, submitted(notes("a", "one")));
        assertThat(item(sent, "n0").at("/content/state").asString()).isEqualTo("IN_REVIEW");
        var unnamed = notes("b", "one").put("submit", true);
        var refused = call("POST", PACKAGES, token, unnamed.toString());
        assertThat(refused.status()).isEqualTo(400);
        assertThat(refused.error()).isEqualTo("SOURCE_REQUIRED");
    }

    @Test
    void theListSaysWhereItemsAreNow() {
        sent(token, notes("kept", "one"));
        sent(token, submitted(notes("asked", "two", "three")));
        var list = call("GET", PACKAGES + "?type=NOTE", token, null).data();
        assertThat(list).hasSize(2);
        assertThat(list.at("/0/inReview").asInt()).isEqualTo(2);
        assertThat(list.at("/0/drafts").asInt()).isZero();
        assertThat(list.at("/1/drafts").asInt()).isEqualTo(1);
        assertThat(call("GET", PACKAGES + "?type=TEST", token, null).data()).isEmpty();
    }

    @Test
    void oneBadItemLeavesTheOthers() {
        var sent =
                sent(
                        token,
                        notes(
                                "a",
                                "one",
                                NoteHandler.REFUSED,
                                NoteHandler.FULL,
                                NoteHandler.DOUBTFUL));
        assertThat(item(sent, "n0").path("state").asString()).isEqualTo("CREATED");
        assertThat(item(sent, "n1").path("state").asString()).isEqualTo("REJECTED");
        assertThat(finding(item(sent, "n1"))).isEqualTo("BAD_NOTE");
        assertThat(item(sent, "n2").path("state").asString()).isEqualTo("REJECTED");
        assertThat(finding(item(sent, "n2"))).isEqualTo("FORBIDDEN");
        assertThat(item(sent, "n3").path("state").asString()).isEqualTo("CREATED");
        assertThat(finding(item(sent, "n3"))).isEqualTo("ODD_NOTE");
    }

    @Test
    void wrongJsonTypeRejectsOnlyThatItem() {
        var request = notes("a", "one", "nul \0 inside", "x".repeat(100_001));
        with(request, "word", JSON.createObjectNode().put("text", "a").put("number", "many"));
        with(request, "list", JSON.createArrayNode());
        with(request, "empty", JSON.createObjectNode());
        var sent = sent(token, request);
        assertThat(item(sent, "n0").path("state").asString()).isEqualTo("CREATED");
        for (String ref : List.of("n1", "n2", "word", "list", "empty")) {
            assertThat(item(sent, ref).path("state").asString()).as(ref).isEqualTo("REJECTED");
            assertThat(finding(item(sent, ref))).as(ref).isEqualTo("INVALID_DATA");
        }
        assertThat(item(sent, "word").at("/findings/0/text").asString()).contains("number");
        assertThat(item(sent, "empty").at("/findings/0/text").asString()).contains("text");
    }

    @Test
    void sendingAgainGivesTheSamePackage() {
        var first = sent(token, notes("a", "one", "two"));
        // The same content with its fields in another order.
        var again =
                JSON.readTree(
                        "{\"items\":[{\"data\":{\"text\":\"one\"},\"ref\":\"n0\"},{\"data\":{\"text\":\"two\"},\"ref\":\"n1\"}],"
                                + "\"senderRef\":\"a\",\"title\":\"Package a\",\"type\":\"NOTE\"}");
        assertThat(sent(token, again)).isEqualTo(first);
        assertThat(packages()).isEqualTo(1);
        assertThat(NoteHandler.NOTES).hasSize(2);
        // Another person may use the same name.
        sent(token("other", false), notes("a", "one"));
        assertThat(packages()).isEqualTo(2);
    }

    @Test
    void aNoteOfTheSenderNeedsAPerson() {
        var request = notes("a", "one", NoteHandler.DOUBTFUL, "three", NoteHandler.REFUSED);
        for (int i : new int[] {0, 1, 3})
            ((ObjectNode) request.path("items").path(i))
                    .putArray("notes")
                    .addObject()
                    .put("text", " Not sure of the answer ")
                    .put("part", "READING_PASSAGE_1")
                    .put("question", 7);
        var checked = call("POST", "/intake/check", token, request.toString()).data();
        assertThat(finding(checked.at("/items/0"))).isEqualTo("SENDER_NOTE");
        assertThat(checked.at("/items/0/accepted").asBoolean()).isTrue();

        var sent = sent(token, submitted(request));
        var note = item(sent, "n0").at("/findings/0");
        assertThat(note.path("code").asString()).isEqualTo("SENDER_NOTE");
        assertThat(note.path("blocking").asBoolean()).isFalse();
        assertThat(note.path("text").asString()).isEqualTo("Not sure of the answer");
        assertThat(note.path("part").asString()).isEqualTo("READING_PASSAGE_1");
        assertThat(note.path("question").asInt()).isEqualTo(7);
        assertThat(item(sent, "n0").at("/content/state").asString()).isEqualTo("IN_REVIEW");
        assertThat(item(sent, "n1").path("findings"))
                .extracting(one -> one.path("code").asString())
                .containsExactly("ODD_NOTE", "SENDER_NOTE");
        assertThat(item(sent, "n2").path("findings")).isEmpty();
        assertThat(item(sent, "n3").path("findings"))
                .extracting(one -> one.path("code").asString())
                .containsExactly("BAD_NOTE", "SENDER_NOTE");
    }

    @Test
    void aPackageWithoutNotesIsTheSameAsBeforeThereWereAny() {
        var item = new SendPackageRequest.Item("one", JSON.createObjectNode(), null);
        assertThat(JSON.valueToTree(item).propertyNames()).containsExactly("ref", "data");
        var first = sent(token, notes("a", "one"));
        var empty = notes("a", "one");
        ((ObjectNode) empty.path("items").path(0)).putArray("notes");
        assertThat(sent(token, empty)).isEqualTo(first);
        ((ObjectNode) empty.path("items").path(0)).withArray("notes").addObject().put("text", "?");
        assertThat(call("POST", PACKAGES, token, empty.toString()).error())
                .isEqualTo("SENDER_REF_USED");
    }

    @Test
    void sameRefWithOtherContentIsRefused() {
        sent(token, notes("a", "one"));
        var refused = call("POST", PACKAGES, token, notes("a", "two").toString());
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.error()).isEqualTo("SENDER_REF_USED");
        assertThat(packages()).isEqualTo(1);
    }

    @Test
    void parallelSendsMakeOnePackage() throws Exception {
        String body = notes("a", "one", "two").toString();
        Callable<Reply> send = () -> call("POST", PACKAGES, token, body);
        List<String> ids = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(8)) {
            for (var result : pool.invokeAll(Collections.nCopies(8, send))) {
                assertThat(result.get().status()).isEqualTo(202);
                ids.add(result.get().data().path("id").asString());
            }
        }
        assertThat(ids).containsOnly(ids.getFirst());
        done(token, ids.getFirst());
        assertThat(packages()).isEqualTo(1);
        assertThat(NoteHandler.NOTES).hasSize(2);
    }

    @Test
    void aJobKilledAfterCreateFindsTheContent() {
        String body = notes("a", NoteHandler.KILLED, "one").toString();
        String sentId = call("POST", PACKAGES, token, body).data().path("id").asString();
        // Through the queue: the first run dies and JobRunr starts another one.
        var sent = done(token, sentId);
        assertThat(item(sent, "n0").path("state").asString()).isEqualTo("CREATED");
        assertThat(item(sent, "n1").path("state").asString()).isEqualTo("CREATED");
        assertThat(NoteHandler.NOTES).hasSize(2);
        var id = UUID.fromString(item(sent, "n0").path("id").asString());
        assertThat(NoteHandler.TRIES.get(id)).isEqualTo(2);
    }

    @Test
    void aLostJobIsQueuedAgain() {
        String id = sent(token, notes("a", "one")).path("id").asString();
        String lost = "UPDATE intake.item SET state = 'PENDING', updated_at = now() - interval ";
        jdbc.update(lost + "'9 minutes'");
        upkeep.run();
        assertThat(
                        call("GET", PACKAGES + "/" + id, token, null)
                                .data()
                                .path("processing")
                                .asBoolean())
                .isTrue();
        jdbc.update(lost + "'11 minutes'");
        upkeep.run();
        done(token, id);
        assertThat(NoteHandler.NOTES).hasSize(1);
    }

    @Test
    void givesUpAfterADay() {
        String id = sent(token, notes("a", "one")).path("id").asString();
        jdbc.update(
                "UPDATE intake.item SET state = 'PENDING', updated_at = now() - interval '11 minutes',"
                        + " created_at = now() - interval '25 hours'");
        upkeep.run();
        var item = item(done(token, id), "n0");
        assertThat(item.path("state").asString()).isEqualTo("REJECTED");
        assertThat(finding(item)).isEqualTo("NOT_PROCESSED");
    }

    @Test
    void checkStoresNothing() {
        var checked =
                call(
                        "POST",
                        "/intake/check",
                        token,
                        notes("a", "one", NoteHandler.REFUSED, NoteHandler.DOUBTFUL, "")
                                .toString());
        assertThat(checked.status()).as(checked.body().toString()).isEqualTo(200);
        assertThat(
                        checked.data()
                                .path("items")
                                .valueStream()
                                .map(i -> i.path("accepted").asBoolean()))
                .containsExactly(true, false, true, false);
        assertThat(finding(checked.data().at("/items/1"))).isEqualTo("BAD_NOTE");
        assertThat(finding(checked.data().at("/items/3"))).isEqualTo("INVALID_DATA");
        assertThat(packages()).isZero();
        assertThat(NoteHandler.NOTES).isEmpty();
    }

    @Test
    void limitsItemsAndPackagesByLevel() {
        String sender = token("busy", false);
        var many = notes("many", Collections.nCopies(21, "one").toArray(String[]::new));
        var refused = call("POST", PACKAGES, sender, many.toString());
        assertThat(refused.status()).isEqualTo(400);
        assertThat(refused.error()).isEqualTo("TOO_MANY_ITEMS");
        assertThat(refused.body().at("/error/details/max").asInt()).isEqualTo(20);
        assertThat(call("POST", "/intake/check", sender, many.toString()).error())
                .isEqualTo("TOO_MANY_ITEMS");

        for (int i = 0; i < 20; i++)
            assertThat(call("POST", PACKAGES, sender, notes("p" + i, "one").toString()).status())
                    .isEqualTo(202);
        assertThat(call("POST", PACKAGES, sender, notes("p20", "one").toString()).status())
                .isEqualTo(429);
        // Sending one of them again costs nothing.
        assertThat(call("POST", PACKAGES, sender, notes("p3", "one").toString()).status())
                .isEqualTo(202);

        String bulk = bulkToken();
        var large = notes("large", Collections.nCopies(200, "one").toArray(String[]::new));
        assertThat(sent(bulk, large).path("items")).hasSize(200);
        assertThat(NoteHandler.NOTES.values().stream().filter(note -> !note.limited()))
                .hasSize(200);
        for (int i = 0; i < 21; i++)
            assertThat(call("POST", PACKAGES, bulk, notes("b" + i, "one").toString()).status())
                    .isEqualTo(202);
    }

    /** Longer than what the other routes read, see TestDraftTest.refusesHugeBodies. */
    @Test
    void readsLongPackagesOfBulkTokensOnly() {
        String body =
                "{\"ignored\":\""
                        + "a".repeat(9_000_000)
                        + "\","
                        + notes("long", "one").toString().substring(1);
        assertThat(call("POST", PACKAGES, bulkToken(), body).status()).isEqualTo(202);
        assertThat(call("POST", PACKAGES, token("busy", false), body).status()).isEqualTo(413);
    }

    @Test
    void refusesAPackageItCannotRead() {
        for (String body :
                List.of(
                        "{}",
                        "[]",
                        notes("a").toString(),
                        notes("a", "one").put("senderRef", " ").toString(),
                        with(notes("a", "one"), "n0", note("two")).toString()))
            assertThat(call("POST", PACKAGES, token, body).status()).as(body).isEqualTo(400);
        assertThat(call("POST", PACKAGES, token, packageOf("NONE", "a").toString()).status())
                .isIn(400, 404);
        assertThat(packages()).isZero();
    }

    @Test
    void forgetsDataAfterThirtyDays() {
        sent(token, notes("a", "one"));
        String kept = "SELECT count(data) FROM intake.item";
        jdbc.update("UPDATE intake.item SET created_at = now() - interval '29 days'");
        upkeep.run();
        assertThat(jdbc.queryForObject(kept, Integer.class)).isEqualTo(1);
        jdbc.update("UPDATE intake.item SET created_at = now() - interval '31 days'");
        upkeep.run();
        assertThat(jdbc.queryForObject(kept, Integer.class)).isZero();
        // It is still the same package.
        assertThat(sent(token, notes("a", "one")).path("items")).hasSize(1);
        assertThat(packages()).isEqualTo(1);
    }

    @Test
    void strangersSeeNothing() {
        String id = sent(token, notes("a", "one")).path("id").asString();
        String other = token("other", false);
        assertThat(call("GET", PACKAGES + "/" + id, other, null).status()).isEqualTo(404);
        assertThat(call("GET", PACKAGES, other, null).data()).isEmpty();
        assertThat(api.send("GET", PACKAGES + "/" + id, "reviewer", null).status()).isEqualTo(404);
        // The sender may look in the browser too, but only a token sends.
        assertThat(api.send("GET", PACKAGES + "/" + id, "sender", null).status()).isEqualTo(200);
        assertThat(api.send("POST", PACKAGES, "sender", notes("b", "one").toString()).status())
                .isEqualTo(403);
        assertThat(api.send("GET", PACKAGES, null, null).status()).isEqualTo(401);
    }

    @Test
    void findsAPackageByItsName() {
        sent(token, notes("a", "one", NoteHandler.REFUSED));
        sent(token, notes("b", "one"));
        var all = call("GET", PACKAGES, token, null);
        assertThat(all.data().valueStream().map(p -> p.path("senderRef").asString()))
                .containsExactly("b", "a");
        assertThat(all.body().at("/meta/total").asInt()).isEqualTo(2);
        var one = call("GET", PACKAGES + "?senderRef=a", token, null).data();
        assertThat(one).hasSize(1);
        assertThat(one.at("/0/total").asInt()).isEqualTo(2);
        assertThat(one.at("/0/pending").asInt()).isZero();
        assertThat(one.at("/0/rejected").asInt()).isEqualTo(1);
    }

    @Test
    void senderNeedsThePermissionOfTheType() {
        forbidWriting("sender");
        assertThat(call("POST", PACKAGES, token, notes("a", "one").toString()).status())
                .isEqualTo(403);
        assertThat(
                        call("GET", "/intake/types", token, null)
                                .data()
                                .valueStream()
                                .filter(type -> type.path("code").asString().equals("NOTE"))
                                .allMatch(type -> !type.path("allowed").asBoolean()))
                .isTrue();
    }
}
