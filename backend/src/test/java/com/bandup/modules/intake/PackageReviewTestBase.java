package com.bandup.modules.intake;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.intake.job.PackageActionJob;

import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.time.Duration;
import java.util.UUID;

/** Decides on packages like the web does. */
abstract class PackageReviewTestBase extends IntakeTestBase {
    protected static final String REVIEWS = "/admin/intake/packages";

    @Autowired PackageActionJob actionJob;

    protected JsonNode review(String user, String id) {
        var reply = api.send("GET", REVIEWS + "/" + id, user, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    protected Reply view(String user, String id, JsonNode item) {
        return api.send(
                "POST",
                REVIEWS + "/" + id + "/items/" + item.path("id").asString() + "/view",
                user,
                JSON.createObjectNode().set("revision", item.path("revision")).toString());
    }

    protected void readSamples(String user, String id) {
        for (var item : review(user, id).path("items"))
            if (item.path("sample").asBoolean())
                assertThat(view(user, id, item).status()).isEqualTo(200);
    }

    /** With the revisions of {@code seen}. */
    protected Reply act(String user, String id, String action, JsonNode seen, String note) {
        var body = JSON.createObjectNode();
        if (note != null) body.put("note", note);
        if (seen != null)
            for (var item : seen.path("items"))
                if (!item.path("revision").isNull())
                    body.withArray("items")
                            .addObject()
                            .put("id", item.path("id").asString())
                            .put("revision", item.path("revision").asString());
        return api.send("POST", REVIEWS + "/" + id + "/" + action, user, body.toString());
    }

    protected JsonNode finished(String user, String id) {
        return await().atMost(Duration.ofSeconds(60))
                .pollInterval(Duration.ofMillis(100))
                .until(
                        () -> review(user, id),
                        found -> !found.at("/action/status").asString().equals("RUNNING"));
    }

    protected JsonNode acted(String user, String id, String action, JsonNode seen, String note) {
        var reply = act(user, id, action, seen, note);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(202);
        carryOut(reply);
        var found = finished(user, id);
        assertThat(found.at("/action/status").asString()).isEqualTo("COMPLETED");
        return found;
    }

    /** Without waiting for the queue, which looks every few seconds. */
    protected void carryOut(Reply started) {
        String action = started.data().path("id").asString();
        // Whoever takes the job out of the queue runs it, never both.
        int taken =
                jdbc.update(
                        "DELETE FROM platform.jobrunr_jobs"
                                + " WHERE state = 'ENQUEUED' AND jobasjson LIKE ?",
                        "%" + action + "%");
        if (taken == 1) actionJob.run(UUID.fromString(action), false);
    }

    protected JsonNode published(String user, String id) {
        readSamples(user, id);
        return acted(user, id, "publish", review(user, id), null);
    }

    protected static long count(JsonNode review, String state) {
        return review.path("items")
                .valueStream()
                .filter(item -> item.at("/content/state").asString("").equals(state))
                .count();
    }

    protected static String reason(JsonNode review, String ref) {
        String id = item(review, ref).path("id").asString();
        return review.at("/action/results")
                .valueStream()
                .filter(result -> result.path("itemId").asString().equals(id))
                .findFirst()
                .orElseThrow()
                .path("reason")
                .asString("");
    }

    protected static UUID uuid(JsonNode item) {
        return UUID.fromString(item.path("id").asString());
    }

    protected static ObjectNode reading(String title) {
        var test = json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)));
        test.put("title", title);
        for (var question : test.at("/sections/0/groups/0/questions"))
            ((ObjectNode) question.path("prompt"))
                    .put(
                            "text",
                            "Question %s of the passage about %s"
                                    .formatted(question.path("number").asString(), title));
        return test;
    }

    protected String tests(String token, String senderRef, int count) {
        var request = submitted(packageOf("TEST", senderRef));
        for (int i = 0; i < count; i++) with(request, "t" + i, reading("river " + i));
        return sent(token, request).path("id").asString();
    }
}
