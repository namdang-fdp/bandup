package com.bandup.modules.intake;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.ai.AiServer;
import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.intake.job.PackageUpkeepJob;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** AI solves what waits without seeing the key. Every answer of the fake one is "A". */
class PackageSolveTest extends PackageReviewTestBase {
    @Autowired PackageUpkeepJob upkeep;

    /** What AI cost today, by feature. */
    private volatile Map<String, String> spent = Map.of();

    /** What one call may cost at most. */
    private volatile String most = "0.05";

    private volatile String solution = "A";

    @BeforeEach
    void startAi() {
        AI.reset();
        AI.answer =
                call -> {
                    String step = call.path().substring(call.path().lastIndexOf('/') + 1);
                    return switch (step) {
                        case "costs" -> costs();
                        case "part-check-estimates" -> estimates(call);
                        case "part-checks" -> AiServer.ok(solved(call));
                        default -> AiServer.error(404, "NOT_FOUND");
                    };
                };
    }

    @AfterEach
    void stopAi() {
        AI.reset();
    }

    private AiServer.Reply costs() {
        var rows =
                spent.entrySet().stream()
                        .map(cost ->
                                Map.of(
                                        "feature",
                                        cost.getKey(),
                                        "currency",
                                        "USD",
                                        "cost",
                                        cost.getValue()))
                        .toList();
        return new AiServer.Reply(200, JSON.writeValueAsString(Map.of("data", rows)));
    }

    private AiServer.Reply estimates(AiServer.Call call) {
        var parts =
                call.body()
                        .at("/input/sizes")
                        .valueStream()
                        .map(size -> Map.of("expected", "0.01", "most", most))
                        .toList();
        return AiServer.ok(Map.of("parts", parts));
    }

    private ObjectNode solved(AiServer.Call call) {
        var result = JSON.createObjectNode();
        var solutions = result.putArray("solutions");
        for (var group : call.body().at("/input/groups"))
            for (var question : group.path("questions")) {
                var one = solutions.addObject().put("number", question.path("number").asInt());
                one.putArray("others");
                one.put("quote", "It is there.");
                one.putArray("answers").add(solution);
            }
        return result;
    }

    private static List<AiServer.Call> calls(String step) {
        return AI.calls.stream().filter(call -> call.path().endsWith("/" + step)).toList();
    }

    private static JsonNode contract(String name) {
        try {
            return JSON.readTree(
                    Files.readString(Path.of("../ai-service/tests/contract/" + name + ".json")));
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Every key says {@code answers}, one letter for each test. */
    private String keyed(String... answers) {
        var request = submitted(packageOf("TEST", "a"));
        for (int i = 0; i < answers.length; i++) {
            var test = reading("river " + i);
            for (var question : test.at("/sections/0/groups/0/questions"))
                ((ObjectNode) question).putArray("answers").add(answers[i]);
            with(request, "t" + i, test);
        }
        return sent(token("sender", false), request).path("id").asString();
    }

    private JsonNode solved(String id) {
        return acted("reviewer", id, "solve", review("reviewer", id), null);
    }

    @Test
    void wrongKeyMovesTheItemToNeedsReview() {
        String id = keyed("A", "B");
        var found = solved(id);
        assertThat(item(found, "t0").path("group").asString()).isEqualTo("PASSED");
        assertThat(item(found, "t0").path("solved").asBoolean()).isTrue();
        var wrong = item(found, "t1");
        assertThat(wrong.path("group").asString()).isEqualTo("NEEDS_REVIEW");
        assertThat(finding(wrong)).isEqualTo("SOLVED_DIFFERENTLY");
        assertThat(wrong.at("/findings/0/text").asString()).isEqualTo("A");
        assertThat(wrong.at("/findings/0/part").asString()).isEqualTo("READING_PASSAGE_1");
        assertThat(wrong.at("/findings/0/question").asInt()).isEqualTo(1);
        assertThat(count(found, "IN_REVIEW")).as("AI decides nothing").isEqualTo(2);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM engagement.notification WHERE package_id = ?",
                                Long.class,
                                UUID.fromString(id)))
                .isZero();
    }

    @Test
    void asksAsTheContractSaysAndWithoutTheKey() {
        solved(keyed("B"));
        var asked = calls("part-checks").getFirst().body().path("input");
        var sample = contract("part-checks").path("input");
        assertThat(asked.propertyNames())
                .containsExactlyInAnyOrderElementsOf(sample.propertyNames());
        assertThat(asked.at("/groups/0/questions/0").propertyNames())
                .containsExactlyInAnyOrderElementsOf(
                        sample.at("/groups/0/questions/0").propertyNames());
        assertThat(asked.toString()).doesNotContain("answer", "explanation");
        assertThat(calls("part-check-estimates").getFirst().body().path("input").propertyNames())
                .containsExactlyInAnyOrderElementsOf(
                        contract("part-check-estimates").path("input").propertyNames());
    }

    @Test
    void tellsTheCostFirst() {
        String id = keyed("A", "A");
        spent = Map.of("test-intake-solution", "0.4", "test-generation-part", "0.1");
        var cost = act("reviewer", id, "solve-cost", review("reviewer", id), null);
        assertThat(cost.status()).as(cost.body().toString()).isEqualTo(200);
        assertThat(cost.data().path("expected").asDouble()).isEqualTo(0.02);
        assertThat(cost.data().path("most").asDouble()).isEqualTo(0.1);
        assertThat(cost.data().path("left").asDouble()).isEqualTo(0.6);
        assertThat(calls("part-checks")).isEmpty();
        spent = Map.of("test-intake-solution", "0.4", "test-import-parts", "1.5");
        assertThat(
                        act("reviewer", id, "solve-cost", review("reviewer", id), null)
                                .data()
                                .path("left")
                                .asDouble())
                .as("what everybody may use together")
                .isEqualTo(0.1);
    }

    @Test
    void stopsAtOneDollar() {
        String id = keyed("A", "A");
        most = "0.3";
        spent = Map.of("test-intake-solution", "0.8");
        var found = solved(id);
        assertThat(calls("part-checks")).isEmpty();
        assertThat(reason(found, "t0")).isEqualTo("NOT_SOLVED");
        assertThat(reason(found, "t1")).isEqualTo("NOT_SOLVED");
        assertThat(item(found, "t0").path("group").asString()).isEqualTo("PASSED");
        assertThat(item(found, "t0").path("solved").asBoolean()).isFalse();
        spent = Map.of("test-intake-solution", "1");
        var refused = act("reviewer", id, "solve", review("reviewer", id), null);
        assertThat(refused.error()).isEqualTo("AI_BUDGET_SPENT");
    }

    @Test
    void countsTowardsTheTwoDollars() {
        String id = keyed("A");
        spent = Map.of("test-intake-solution", "0.5", "test-import-parts", "1.5");
        assertThat(act("reviewer", id, "solve", review("reviewer", id), null).error())
                .isEqualTo("AI_BUDGET_SPENT");
        assertThat(review("reviewer", id).path("action").isNull()).isTrue();
    }

    @Test
    void listeningWithoutTranscriptIsNotSent() throws IOException {
        var silent =
                json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.LISTENING)));
        var spoken = silent.deepCopy();
        spoken.put("title", "Spoken");
        ((ObjectNode) silent.at("/sections/0")).putNull("content");
        ((ObjectNode) spoken.at("/sections/0"))
                .putObject("content")
                .put("transcript", "Rivers move sand.");
        for (var group : silent.at("/sections/0/groups")) ((ObjectNode) group).putNull("content");
        for (var question : spoken.at("/sections/0/groups/0/questions"))
            ((ObjectNode) question.path("prompt"))
                    .put("text", "Something else " + question.path("number").asString());
        String token = token("sender", false);
        for (var test : List.of(silent, spoken))
            attach(
                    test.at("/sections/0"),
                    "AUDIO",
                    send(
                            call(
                                            "POST",
                                            "/intake/uploads",
                                            token,
                                            "{\"type\":\"TEST\",\"kind\":\"AUDIO\",\"contentType\":\"audio/mpeg\"}")
                                    .data(),
                            "sound"));
        var request = with(submitted(packageOf("TEST", "a")), "silent", silent);
        String id = sent(token, with(request, "spoken", spoken)).path("id").asString();
        var found = solved(id);
        assertThat(calls("part-checks")).hasSize(1);
        assertThat(calls("part-checks").getFirst().body().at("/input/passage").asString())
                .startsWith("Rivers move sand.");
        assertThat(reason(found, "silent")).isEqualTo("NO_TRANSCRIPT");
        assertThat(item(found, "silent").path("group").asString()).isEqualTo("PASSED");
        assertThat(item(found, "silent").path("solved").asBoolean()).isFalse();
    }

    @Test
    void solvingTwiceIsFree() {
        String id = keyed("B");
        solved(id);
        var again = solved(id);
        assertThat(calls("part-checks")).hasSize(1);
        assertThat(reason(again, "t0")).isEqualTo("ALREADY_SOLVED");
        assertThat(item(again, "t0").path("findings"))
                .hasSameSizeAs(item(review("reviewer2", id), "t0").path("findings"));
    }

    @Test
    void anAnswerNobodyCanUseLeavesTheOthers() {
        String id = keyed("A", "A");
        var usual = AI.answer;
        AI.answer =
                call ->
                        call.path().endsWith("/part-checks")
                                        && call.body().toString().contains("river 0")
                                ? AiServer.error(422, "INVALID_MODEL_OUTPUT")
                                : usual.apply(call);
        var found = solved(id);
        assertThat(reason(found, "t0")).isEqualTo("AI_FAILED");
        assertThat(item(found, "t1").path("solved").asBoolean()).isTrue();
    }

    @Test
    void aLostJobFreesTheReviewer() {
        String id = keyed("A");
        AI.answer =
                call ->
                        call.path().endsWith("/costs")
                                ? costs()
                                : AiServer.error(503, "AI_UNAVAILABLE");
        var started = act("reviewer", id, "solve", review("reviewer", id), null);
        assertThat(started.status()).as(started.body().toString()).isEqualTo(202);
        assertThat(count("running_ai_work")).isEqualTo(1);
        jdbc.update("DELETE FROM platform.jobrunr_jobs WHERE state <> 'PROCESSING'");
        jdbc.update("UPDATE intake.package_action SET updated_at = now() - interval '31 minutes'");
        upkeep.run();
        assertThat(review("reviewer", id).at("/action/status").asString()).isEqualTo("FAILED");
        assertThat(count("running_ai_work")).isZero();
    }

    @Test
    void theLastTryEndsTheAction() {
        String id = keyed("A");
        AI.answer =
                call ->
                        call.path().endsWith("/costs")
                                ? costs()
                                : AiServer.error(503, "AI_UNAVAILABLE");
        // Four tries, a few seconds apart.
        assertThat(act("reviewer", id, "solve", review("reviewer", id), null).status())
                .isEqualTo(202);
        assertThat(finished("reviewer", id).at("/action/status").asString()).isEqualTo("FAILED");
        assertThat(count("running_ai_work")).isZero();
    }
}
