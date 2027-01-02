package com.bandup.modules.content.importing;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.intake.IntakeTestBase;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.dto.IntakeActor;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

/** Tests that come in through the gate, on top of the drafts and the review of the web. */
class TestIntakeTest extends IntakeTestBase {
    @Autowired List<IntakeHandler<?>> handlers;

    private IntakeHandler<?> gate() {
        return handlers.stream().filter(h -> h.type().equals("TEST")).findFirst().orElseThrow();
    }

    private static ObjectNode reading() {
        return json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)));
    }

    private static ObjectNode packageOf(String senderRef) {
        return packageOf("TEST", senderRef);
    }

    private static String contentId(JsonNode item) {
        return item.at("/content/contentId").asString("");
    }

    private static String state(JsonNode item) {
        return item.at("/content/state").asString("");
    }

    private String submission(String testId) {
        return api.send("GET", ADMIN_TESTS + "/" + testId + "/reviews", "reviewer2", null)
                .data()
                .valueStream()
                .filter(step -> step.path("action").asString().equals("SUBMIT"))
                .reduce((first, second) -> second)
                .orElseThrow()
                .path("id")
                .asString();
    }

    @Test
    void describesATest() {
        String token = token("learner", false);
        var type = call("GET", "/intake/types/TEST", token, null).data();
        assertThat(type.at("/schema/properties/sections/items").isMissingNode()).isFalse();
        var request = submitted(with(packageOf("a"), "example", type.path("example")));
        var checked = call("POST", "/intake/check", token, request.toString());
        assertThat(checked.status()).as(checked.body().toString()).isEqualTo(200);
        assertThat(checked.data().at("/items/0/accepted").asBoolean()).isTrue();
        assertThat(checked.data().at("/items/0/findings")).isEmpty();
    }

    @Test
    void bulkSkipsTheDraftLimit() {
        String bulk = bulkToken();
        addDrafts("admin", 100);
        var item = item(sent(bulk, with(packageOf("a"), "one", reading())), "one");
        assertThat(state(item)).isEqualTo("DRAFT");
    }

    @Test
    void ordinaryKeepsTheDraftLimit() {
        addDrafts("learner", 99);
        var request = with(with(packageOf("a"), "fits", reading()), "over", reading());
        var sent = sent(token("learner", false), request);
        assertThat(state(item(sent, "fits"))).isEqualTo("DRAFT");
        assertThat(item(sent, "over").path("state").asString()).isEqualTo("REJECTED");
        assertThat(finding(item(sent, "over"))).isEqualTo("TOO_MANY_DRAFTS");
    }

    @Test
    void incompleteTestStaysADraftUnlessSubmitted() {
        String token = token("learner", false);
        var broken = reading();
        ((ObjectNode) broken.at("/sections/0/groups/0/questions/2")).putArray("answers");

        var draft = item(sent(token, with(packageOf("a"), "one", broken)), "one");
        assertThat(state(draft)).isEqualTo("DRAFT");
        var finding = draft.at("/findings/0");
        assertThat(finding.path("blocking").asBoolean()).isFalse();
        assertThat(finding.path("code").asString()).isEqualTo("ANSWER");
        assertThat(finding.path("part").asString()).isEqualTo("READING_PASSAGE_1");
        assertThat(finding.path("group").asInt()).isZero();
        assertThat(finding.path("question").asInt()).isEqualTo(3);

        var refused = item(sent(token, submitted(with(packageOf("b"), "one", broken))), "one");
        assertThat(refused.path("state").asString()).isEqualTo("REJECTED");
        assertThat(refused.at("/findings/0/blocking").asBoolean()).isTrue();
        assertThat(count("test")).isEqualTo(1);
    }

    @Test
    void listeningWithoutItsRecordingIsNotSubmitted() {
        var listening =
                json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.LISTENING)));
        var request = submitted(with(packageOf("a"), "one", listening));
        var item = item(sent(token("learner", false), request), "one");
        assertThat(finding(item)).isEqualTo("AUDIO_MISSING");
        assertThat(count("test")).isZero();
    }

    @Test
    void nobodyMaySayThatBandUpWroteATest() {
        var request = with(packageOf("a"), "one", reading().put("sourceType", "AI_GENERATED"));
        var kept = reading();
        media(kept.at("/sections/0")).addObject().put("kind", "IMAGE").put("id", unknownId());
        var sent = sent(token("learner", false), with(request, "two", kept));
        for (String ref : List.of("one", "two"))
            assertThat(finding(item(sent, ref))).as(ref).isEqualTo("INVALID_REQUEST");
        assertThat(count("test")).isZero();
    }

    @Test
    void submitUsesTheReviewPath() {
        var request = submitted(with(packageOf("a"), "one", reading()));
        var item = item(sent(token("learner", false), request), "one");
        assertThat(state(item)).isEqualTo("IN_REVIEW");
        assertThat(item.path("findings")).isEmpty();
        String id = contentId(item);
        var itemId = UUID.fromString(item.path("id").asString());
        assertThat(gate().contents(List.of(itemId)).get(itemId).revision())
                .hasToString(submission(id));

        var actor = new IntakeActor(UUID.fromString(userId("reviewer2")), false);
        gate().publish(actor, UUID.randomUUID(), itemId, UUID.fromString(submission(id)));
        assertThat(api.send("GET", "/tests/" + id, "learner2", null).status()).isEqualTo(200);
        gate().retract(actor, UUID.randomUUID(), itemId, "Sai nguồn");
        assertThat(gate().contents(List.of(itemId)).get(itemId).state()).isEqualTo("ARCHIVED");
    }

    @Test
    void aSentTestCarriesItsBookAndTheSubjectOfItsPart() {
        var filed = reading().put("book", "Cambridge IELTS 14").put("bookTest", 2);
        ((ObjectNode) filed.at("/sections/0")).put("topic", "NATURE");
        var unfiled = reading().put("book", "").put("title", "From no book");
        var sent =
                sent(
                        token("learner", false),
                        with(with(packageOf("a"), "filed", filed), "unfiled", unfiled));

        String columns =
                "SELECT concat_ws('|', coalesce(t.book, 'null'), t.book_test, s.topic)"
                        + " FROM content.test t JOIN content.section s ON s.test_id = t.id"
                        + " WHERE t.id = ?::uuid";
        assertThat(jdbc.queryForObject(columns, String.class, contentId(item(sent, "filed"))))
                .isEqualTo("Cambridge IELTS 14|2|NATURE");
        assertThat(jdbc.queryForObject(columns, String.class, contentId(item(sent, "unfiled"))))
                .isEqualTo("null");
    }

    @Test
    void creatingTwiceGivesOneTest() {
        String token = token("learner", false);
        var sent = sent(token, with(packageOf("a"), "one", reading()));
        jdbc.update("UPDATE intake.item SET state = 'PENDING', findings = '[]'");
        packageJob.run(UUID.fromString(sent.path("id").asString()));
        var again = done(token, sent.path("id").asString());
        assertThat(contentId(item(again, "one"))).isEqualTo(contentId(item(sent, "one")));
        assertThat(count("test")).isEqualTo(1);
    }

    @Test
    void aNewVersionKeepsItsItem() {
        var request = submitted(with(packageOf("a"), "one", reading()));
        String token = token("learner", false);
        var sent = sent(token, request);
        String first = contentId(item(sent, "one"));
        String decide = "{\"submissionId\":\"%s\"}";
        String publish = ADMIN_TESTS + "/%s/publish";
        assertThat(
                        api.send(
                                        "POST",
                                        publish.formatted(first),
                                        "reviewer2",
                                        decide.formatted(submission(first)))
                                .status())
                .isEqualTo(200);
        String second =
                api.send("POST", TESTS + "/" + first + "/revisions", "learner", null)
                        .data()
                        .path("id")
                        .asString();

        var item = item(done(token, sent.path("id").asString()), "one");
        assertThat(contentId(item)).as("learners still see the first").isEqualTo(first);

        api.send("POST", TESTS + "/" + second + "/submit", "learner", null);
        api.send(
                "POST",
                publish.formatted(second),
                "reviewer2",
                decide.formatted(submission(second)));
        item = item(done(token, sent.path("id").asString()), "one");
        assertThat(contentId(item)).isEqualTo(second);
        assertThat(state(item)).isEqualTo("PUBLISHED");
    }

    @Test
    void senderWithoutContentWriteIsRefused() {
        String token = token("learner", false);
        forbidWriting("learner");
        var reply =
                call("POST", PACKAGES, token, with(packageOf("a"), "one", reading()).toString());
        assertThat(reply.status()).isEqualTo(403);
        assertThat(count("test")).isZero();
    }

    private static final String AUDIO =
            "{\"type\":\"TEST\",\"kind\":\"AUDIO\",\"contentType\":\"audio/mpeg\"}";

    private String upload(String token) throws IOException {
        var form = call("POST", "/intake/uploads", token, AUDIO);
        assertThat(form.status()).as(form.body().toString()).isEqualTo(200);
        return send(form.data(), "sound");
    }

    private static ObjectNode listening(String uploadKey) {
        var test = json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.LISTENING)));
        attach(test.at("/sections/0"), "AUDIO", uploadKey);
        return test;
    }

    @Test
    void listeningTestArrivesWithItsAudio() throws IOException {
        String token = token("learner", false);
        var request = submitted(with(packageOf("a"), "one", listening(upload(token))));
        var item = item(sent(token, request), "one");
        assertThat(item.path("findings")).isEmpty();
        assertThat(state(item)).isEqualTo("IN_REVIEW");
        assertThat(count("media_asset")).isEqualTo(1);
    }

    @Test
    void cannotUseTheUploadOfSomeoneElse() throws IOException {
        String foreign = upload(token("learner2", false));
        var request = with(packageOf("a"), "one", listening(foreign));
        assertThat(finding(item(sent(token("learner", false), request), "one")))
                .isEqualTo("UPLOAD_MISSING");
        assertThat(count("test")).isZero();
    }

    @Test
    void aMissingUploadRejectsOnlyThatItem() throws IOException {
        String token = token("learner", false);
        String key = upload(token);
        String missing = key.substring(0, key.length() - 36) + unknownId();
        var request = with(packageOf("a"), "gone", listening(missing));
        var sent = sent(token, with(request, "there", listening(key)));
        assertThat(finding(item(sent, "gone"))).isEqualTo("UPLOAD_MISSING");
        assertThat(state(item(sent, "there"))).isEqualTo("DRAFT");
    }

    @Test
    void aFailedItemLeavesNoStoredFile() throws IOException {
        String token = token("learner", false);
        String key = upload(token);
        var before = stored();
        addDrafts("learner", 100);
        sent(token, with(packageOf("a"), "over", listening(key)));
        assertThat(stored()).isEqualTo(before);

        // Refused after its first file was copied.
        jdbc.update("DELETE FROM content.test");
        var half = listening(key);
        attach(half.at("/sections/0"), "AUDIO", key.substring(0, key.length() - 36) + unknownId());
        var item = item(sent(token, with(packageOf("b"), "half", half)), "half");
        assertThat(finding(item)).isEqualTo("UPLOAD_MISSING");
        assertThat(stored()).isEqualTo(before);
    }

    @Test
    void bulkMayUploadMoreThanThirty() {
        String ordinary = token("learner", false);
        for (int i = 0; i < 20; i++)
            assertThat(call("POST", "/intake/uploads", ordinary, AUDIO).status()).isEqualTo(200);
        assertThat(call("POST", "/intake/uploads", ordinary, AUDIO).status()).isEqualTo(429);
        String bulk = bulkToken();
        for (int i = 0; i < 40; i++)
            assertThat(call("POST", "/intake/uploads", bulk, AUDIO).status()).isEqualTo(200);
    }

    @Test
    void refusesOtherKindsOfFilesAndOtherSenders() {
        String token = token("learner", false);
        for (String kind : List.of("VIDEO", ""))
            assertThat(
                            call("POST", "/intake/uploads", token, AUDIO.replace("AUDIO", kind))
                                    .status())
                    .as(kind)
                    .isEqualTo(400);
        forbidWriting("learner");
        assertThat(call("POST", "/intake/uploads", token, AUDIO).status()).isEqualTo(403);
        assertThat(api.send("POST", "/intake/uploads", "learner2", AUDIO).status())
                .as("a session")
                .isEqualTo(403);
    }
}
