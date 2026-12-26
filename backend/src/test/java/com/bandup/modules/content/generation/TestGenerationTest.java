package com.bandup.modules.content.generation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.infrastructure.storage.StorageStack;
import com.bandup.modules.content.catalog.CatalogApiTestBase;
import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.generation.job.GenerationUpkeepJob;
import com.bandup.modules.content.generation.job.TestGenerationJob;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;

/** From a topic to a draft, with the real job server, Postgres and MinIO, and a stand-in for AI. */
class TestGenerationTest extends CatalogApiTestBase {
    private static final String GENERATIONS = "/my/test-generations";

    @Autowired TestGenerationJob job;
    @Autowired GenerationUpkeepJob upkeep;

    /** Answers of ai-service by the last part of the path. Tests replace single ones. */
    private final Map<String, Function<AiServer.Call, AiServer.Reply>> answers = new HashMap<>();

    @BeforeEach
    void startWithoutGenerations() {
        AI.reset();
        answers.clear();
        answers.put("costs", call -> costs());
        answers.put("generated-parts", call -> AiServer.ok(written(10)));
        answers.put("part-solutions", call -> AiServer.ok(solved(call)));
        answers.put(
                "generation-estimates",
                call -> AiServer.ok(contract("generation-estimates").path("result")));
        AI.answer =
                call -> answers.get(call.path().substring("/internal/v1/".length())).apply(call);
    }

    private static JsonNode contract(String name) {
        try {
            return JSON.readTree(
                    Files.readString(Path.of("../ai-service/tests/contract/" + name + ".json")));
        } catch (IOException e) {
            throw new AssertionError(e);
        }
    }

    private static AiServer.Reply costs(Object... rows) {
        return new AiServer.Reply(
                200, JSON.writeValueAsString(Map.of("success", true, "data", List.of(rows))));
    }

    /** The contract sample with this many questions. The right option is always "right n", at A. */
    private static ObjectNode written(int questions) {
        var result = (ObjectNode) contract("generated-parts").path("result").deepCopy();
        ((ObjectNode) result.at("/section/content"))
                .put("passage", "Rivers move sand. " + "They are long. ".repeat(3));
        var all = (ArrayNode) result.at("/section/groups/0/questions");
        var sample = all.get(0);
        all.removeAll();
        for (int n = 1; n <= questions; n++) {
            var question = (ObjectNode) sample.deepCopy();
            question.put("number", n);
            var options = ((ObjectNode) question.path("prompt")).putArray("options");
            for (String key : List.of("A", "B", "C", "D"))
                options.addObject()
                        .put("key", key)
                        .put("text", key.equals("A") ? "right " + n : "wrong " + key + n);
            ((ObjectNode) question.path("explanation"))
                    .put("vi", "Chọn [[A]], không phải [[B]].")
                    .put("en", "Option A is right. [[C]] is a trap, as a reader knows.");
            all.add(question);
        }
        return result;
    }

    /** Somebody who understands every question: finds the option by its words. */
    private static ObjectNode solved(AiServer.Call call) {
        var result = JSON.createObjectNode();
        var solutions = result.putArray("solutions");
        for (var group : call.body().at("/input/groups"))
            for (var question : group.path("questions")) {
                var one = solutions.addObject().put("number", question.path("number").asInt());
                one.putArray("others");
                one.put("quote", "Rivers move sand.");
                var keys = one.putArray("answers");
                for (var option : question.path("options"))
                    if (option.path("text").asString().startsWith("right"))
                        keys.add(option.path("key").asString());
            }
        return result;
    }

    private static ObjectNode wanted() {
        return JSON.createObjectNode()
                .put("examCode", "VSTEP")
                .put("partCode", "READING_PASSAGE_1")
                .put("topic", "Rivers of the north")
                .put("level", "B2");
    }

    private Reply send(String user, JsonNode body) {
        return api.send("POST", GENERATIONS, user, body.toString());
    }

    private String start(String user, JsonNode body) {
        var reply = send(user, body);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(202);
        assertThat(reply.data().path("status").asString()).isEqualTo("RUNNING");
        return reply.data().path("id").asString();
    }

    private JsonNode generation(String user, String id) {
        return api.send("GET", GENERATIONS + "/" + id, user, null).data();
    }

    private JsonNode ended(String user, String id, String status) {
        await().atMost(Duration.ofSeconds(60))
                .pollInterval(Duration.ofMillis(100))
                .until(() -> !generation(user, id).path("status").asString().equals("RUNNING"));
        var found = generation(user, id);
        assertThat(found.path("status").asString()).as(found.toString()).isEqualTo(status);
        return found;
    }

    private static List<AiServer.Call> calls(String step) {
        return AI.calls.stream().filter(call -> call.path().endsWith("/" + step)).toList();
    }

    private static List<String> requestIds(String step) {
        return calls(step).stream().map(call -> call.body().path("requestId").asString()).toList();
    }

    private JsonNode marks(String user, String test) {
        var reply = api.send("GET", TESTS + "/" + test + "/generation-check", user, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data().path("marks");
    }

    private static void waitFor(CountDownLatch latch) {
        try {
            assertThat(latch.await(60, TimeUnit.SECONDS)).isTrue();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private String publishedSample(String title, String passage, String source) {
        var request =
                json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)))
                        .put("title", title);
        ((ObjectNode) request.at("/sections/0/content")).put("passage", passage);
        String id = stored(request, "PUBLISHED");
        jdbc.update("UPDATE content.test SET source_type = ? WHERE id = ?::uuid", source, id);
        return id;
    }

    @Test
    void writesADraftWhoseAnswersStillPointAtTheRightWords() {
        String id = start("reviewer", wanted());
        String test = ended("reviewer", id, "COMPLETED").path("testId").asString();
        var draft = read(test);
        assertThat(draft.path("status").asString()).isEqualTo("DRAFT");
        assertThat(draft.path("sourceType").asString()).isEqualTo("AI_GENERATED");
        assertThat(draft.path("kind").asString()).isEqualTo("PART");
        assertThat(draft.path("problems")).as(draft.path("problems").toString()).isEmpty();

        var questions = draft.at("/sections/0/groups/0/questions");
        assertThat(questions).hasSize(10);
        List<String> letters = new ArrayList<>();
        for (var question : questions) {
            Map<String, String> options = new HashMap<>();
            for (var option : question.at("/prompt/options"))
                options.put(option.path("key").asString(), option.path("text").asString());
            int number = question.path("number").asInt();
            String key = question.at("/answers/0").asString();
            letters.add(key);
            assertThat(options.get(key)).isEqualTo("right " + number);
            String vi = question.at("/explanation/vi").asString();
            assertThat(vi).startsWith("Chọn " + key + ", không phải ");
            assertThat(options.get(vi.substring(vi.length() - 2, vi.length() - 1)))
                    .isEqualTo("wrong B" + number);
            String en = question.at("/explanation/en").asString();
            assertThat(en)
                    .startsWith("Option " + key + " is right. ")
                    .endsWith("as a reader knows.");
        }
        // They all stood at A before.
        assertThat(letters.stream().distinct().count()).isGreaterThan(1);
        assertThat(marks("reviewer", test)).isEmpty();
        assertThat(count("running_ai_work")).isZero();
    }

    @Test
    void theSolverSeesTheShuffledTestAndNoAnswer() {
        ended("reviewer", start("reviewer", wanted()), "COMPLETED");
        var written = calls("generated-parts").getFirst().body().path("input");
        assertThat(written.propertyNames())
                .containsExactlyInAnyOrderElementsOf(
                        contract("generated-parts").path("input").propertyNames());
        assertThat(written.path("minQuestions").asInt()).isEqualTo(10);

        var input = calls("part-solutions").getFirst().body().path("input");
        var sample = contract("part-solutions").path("input");
        for (String place : List.of("", "/groups/0", "/groups/0/questions/0"))
            assertThat(input.at(place).propertyNames())
                    .containsExactlyInAnyOrderElementsOf(sample.at(place).propertyNames());
        assertThat(input.toString()).doesNotContain("answers", "explanation", "Chọn", "trap");
    }

    @Test
    void marksEveryDoubtOfTheSolver() {
        answers.put(
                "part-solutions",
                call -> {
                    var result = solved(call);
                    var solutions = result.path("solutions");
                    ((ArrayNode) solutions.get(0).path("answers")).removeAll().add("Z");
                    ((ArrayNode) solutions.get(1).path("others")).add("Y");
                    ((ObjectNode) solutions.get(2)).putNull("quote");
                    ((ArrayNode) solutions.get(3).path("answers")).removeAll();
                    ((ArrayNode) solutions).remove(9);
                    return AiServer.ok(result);
                });
        String test =
                ended("reviewer", start("reviewer", wanted()), "COMPLETED")
                        .path("testId")
                        .asString();
        var marks = marks("reviewer", test);
        assertThat(marks.findValuesAsString("code"))
                .containsExactly(
                        "SOLVED_DIFFERENTLY",
                        "SEVERAL_ANSWERS",
                        "NO_EVIDENCE",
                        "UNSOLVED",
                        "UNSOLVED");
        assertThat(marks.findValuesAsString("question")).containsExactly("1", "2", "3", "4", "10");
        assertThat(marks.at("/0/text").asString()).isEqualTo("Z");
        assertThat(marks.at("/0/partCode").asString()).isEqualTo("READING_PASSAGE_1");
        assertThat(api.send("GET", TESTS + "/" + test + "/generation-check", "reviewer2", null))
                .extracting(Reply::status)
                .isEqualTo(404);

        jdbc.update("UPDATE content.test SET status = 'PUBLISHED', published_at = now()");
        upkeep.run();
        assertThat(marks("reviewer", test)).isEmpty();
    }

    @Test
    void aBrokenPartIsWrittenAgainAtMostTwice() {
        var versions = new AtomicInteger();
        answers.put(
                "generated-parts",
                call -> AiServer.ok(written(versions.incrementAndGet() < 3 ? 9 : 10)));
        String id = start("reviewer", wanted());
        ended("reviewer", id, "COMPLETED");
        assertThat(requestIds("generated-parts")).hasSize(3).doesNotHaveDuplicates();
        assertThat(calls("generated-parts").getFirst().body().at("/input/problems")).isEmpty();
        assertThat(calls("generated-parts").get(1).body().at("/input/problems").toString())
                .contains("QUESTION_COUNT");

        answers.put("generated-parts", call -> AiServer.ok(written(9)));
        AI.calls.clear();
        var failed = ended("reviewer", start("reviewer", wanted()), "FAILED");
        assertThat(failed.path("error").asString()).isEqualTo("BROKE_RULES");
        assertThat(calls("generated-parts")).hasSize(3);
        assertThat(calls("part-solutions")).isEmpty();
        assertThat(count("test")).isOne();
    }

    @Test
    void wordsOfASampleAreNotAccepted() {
        String copied =
                "Every spring the old bridge near our village fills with people who come to fish.";
        String sample = publishedSample("Bridges", "Before. " + copied, "BOOK");
        answers.put(
                "generated-parts",
                call -> {
                    var part = written(10);
                    ((ObjectNode) part.at("/section/content"))
                            .put("passage", "Something else.\n\n" + copied.replace(" ", "\n"));
                    return AiServer.ok(part);
                });
        var body = wanted();
        body.putArray("sampleIds").add(sample);
        var failed = ended("reviewer", start("reviewer", body), "FAILED");
        assertThat(failed.path("error").asString()).isEqualTo("SAMPLE_COPIED");
        var input = calls("generated-parts").getFirst().body().path("input");
        assertThat(input.at("/samples/0").asString()).contains(copied);
    }

    @Test
    void samplesAreOpenTestsOfThatPart() {
        String book = publishedSample("Book of rivers", "Water is wet.", "BOOK");
        String ours = publishedSample("Ours", "Water is blue.", "AI_GENERATED");
        String hidden =
                draft(
                                json(
                                        TestFixtures.toRequest(
                                                TestFixtures.vstep(TestKind.PART, Skill.READING))))
                        .path("id")
                        .asString();
        String query = GENERATIONS + "/samples?examCode=VSTEP&partCode=READING_PASSAGE_1";
        assertThat(api.send("GET", query, "reviewer", null).data().findValuesAsString("id"))
                .containsExactly(ours, book);
        assertThat(api.send("GET", query + "&title=RIVER", "reviewer", null).data()).hasSize(1);
        assertThat(
                        api.send(
                                        "GET",
                                        GENERATIONS
                                                + "/samples?examCode=IELTS&partCode=READING_PASSAGE_1",
                                        "reviewer",
                                        null)
                                .data())
                .isEmpty();

        // Without a choice the server takes what people wrote.
        ended("reviewer", start("reviewer", wanted()), "COMPLETED");
        var samples = calls("generated-parts").getFirst().body().at("/input/samples");
        assertThat(samples).hasSize(1);
        assertThat(samples.get(0).asString()).contains("Water is wet.");

        for (String id : List.of(hidden, unknownId())) {
            var body = wanted();
            body.putArray("sampleIds").add(id);
            assertThat(send("reviewer", body).status()).isEqualTo(404);
        }
        var other = wanted().put("partCode", "READING_PASSAGE_2");
        other.putArray("sampleIds").add(book);
        assertThat(send("reviewer", other).status()).isEqualTo(404);
        assertThat(count("generation_try")).isOne();
    }

    @Test
    void onlyReviewersGetInAndOnlyToTheirOwn() {
        answers.put("generated-parts", call -> AiServer.error(422, "AI_FAILED"));
        String id = start("reviewer", wanted());
        ended("reviewer", id, "FAILED");
        String body = wanted().toString();
        for (String path :
                List.of(
                        "GET ",
                        "GET /" + id,
                        "GET /samples?examCode=VSTEP&partCode=READING_PASSAGE_1",
                        "POST ",
                        "POST /estimate",
                        "POST /" + id + "/retry",
                        "DELETE /" + id)) {
            var part = path.split(" ", 2);
            String sent = part[0].equals("POST") ? body : null;
            assertThat(api.send(part[0], GENERATIONS + part[1], null, sent).status())
                    .isEqualTo(401);
            assertThat(api.send(part[0], GENERATIONS + part[1], "learner", sent).status())
                    .as(path)
                    .isEqualTo(403);
        }
        assertThat(api.send("GET", TESTS + "/" + id + "/generation-check", "learner", null))
                .extracting(Reply::status)
                .isEqualTo(403);
        assertThat(generation("reviewer2", id).isMissingNode()).isTrue();
        assertThat(api.send("POST", GENERATIONS + "/" + id + "/retry", "reviewer2", "{}").status())
                .isEqualTo(404);
        assertThat(api.send("DELETE", GENERATIONS + "/" + id, "reviewer2", null).status())
                .isEqualTo(404);
    }

    @Test
    void refusesWhatNobodyCanWrite() {
        for (var body :
                List.of(
                        wanted().put("partCode", "READING_PASSAGE_9"),
                        wanted().put("topic", " "),
                        wanted().put("topic", "a\nb"),
                        wanted().put("level", "A1")))
            assertThat(send("reviewer", body).status()).as(body.toString()).isEqualTo(400);
        assertThat(count("generation_job")).isZero();
        assertThat(count("generation_try")).isZero();
    }

    @Test
    void tenADayAndNothingGivesOneBack() {
        answers.put("generated-parts", call -> AiServer.error(422, "AI_FAILED"));
        String id = start("reviewer", wanted());
        ended("reviewer", id, "FAILED");
        assertThat(api.send("DELETE", GENERATIONS + "/" + id, "reviewer", null).status())
                .isEqualTo(204);
        assertThat(left("reviewer")).isEqualTo(9);
        jdbc.update(
                "INSERT INTO content.generation_try SELECT gen_random_uuid(), ?::uuid, now() FROM generate_series(1, 8)",
                userId("reviewer"));
        String last = start("reviewer", wanted());
        ended("reviewer", last, "FAILED");
        assertThat(left("reviewer")).isZero();
        assertThat(send("reviewer", wanted()).error()).isEqualTo("GENERATIONS_USED_UP");
        assertThat(api.send("POST", GENERATIONS + "/" + last + "/retry", "reviewer", "{}").error())
                .isEqualTo("GENERATIONS_USED_UP");
        // Nothing was changed by the refusal.
        assertThat(generation("reviewer", last).path("status").asString()).isEqualTo("FAILED");
        assertThat(count("running_ai_work")).isZero();

        // Those of yesterday do not count.
        jdbc.update("UPDATE content.generation_try SET created_at = now() - interval '25 hours'");
        assertThat(left("reviewer")).isEqualTo(10);

        grant("admin", "ADMIN");
        assertThat(api.send("GET", GENERATIONS, "admin", null).data().path("left").isNull())
                .isTrue();
        ended("admin", start("admin", wanted()), "FAILED");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM content.generation_try WHERE user_id = ?::uuid",
                                Integer.class,
                                userId("admin")))
                .isZero();
    }

    private int left(String user) {
        return api.send("GET", GENERATIONS, user, null).data().path("left").asInt(-1);
    }

    @Test
    void theBudgetOfTheDayHoldsForAdministratorsToo() {
        grant("admin", "ADMIN");
        answers.put(
                "costs",
                call ->
                        costs(
                                Map.of(
                                        "feature",
                                        "test-generation-speech",
                                        "currency",
                                        "USD",
                                        "cost",
                                        "2",
                                        "calls",
                                        1)));
        for (String user : List.of("reviewer", "admin"))
            assertThat(send(user, wanted()).error()).isEqualTo("AI_BUDGET_SPENT");
        assertThat(count("generation_job")).isZero();
        assertThat(count("generation_try")).isZero();
    }

    @Test
    void oneAtATimeTogetherWithImports() throws Exception {
        var release = new CountDownLatch(1);
        answers.put(
                "generated-parts",
                call -> {
                    waitFor(release);
                    return AiServer.ok(written(10));
                });
        List<Reply> replies = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(4)) {
            var all = new ArrayList<Future<Reply>>();
            for (int i = 0; i < 4; i++) all.add(pool.submit(() -> send("reviewer", wanted())));
            for (var one : all) replies.add(one.get());
        }
        assertThat(replies.stream().filter(r -> r.status() == 202)).hasSize(1);
        assertThat(replies.stream().filter(r -> "AI_WORK_RUNNING".equals(r.error()))).hasSize(3);
        assertThat(count("generation_try")).isOne();
        var pasted =
                JSON.createObjectNode()
                        .put("examCode", "VSTEP")
                        .put("title", "Rivers")
                        .put("sourceType", "BOOK")
                        .put("text", "Rivers move sand.");
        assertThat(api.send("POST", "/my/test-imports", "reviewer", pasted.toString()).error())
                .isEqualTo("AI_WORK_RUNNING");
        release.countDown();
        String id =
                api.send("GET", GENERATIONS, "reviewer", null).data().at("/latest/id").asString("");
        if (!id.isEmpty()) ended("reviewer", id, "COMPLETED");
    }

    @Test
    void jobsThatRunTwiceMakeOneDraft() {
        var both = new CountDownLatch(2);
        answers.put(
                "generated-parts",
                call -> {
                    both.countDown();
                    waitFor(both);
                    return AiServer.ok(written(10));
                });
        String id = start("reviewer", wanted());
        await().atMost(Duration.ofSeconds(60)).until(() -> both.getCount() == 1);
        job.run(UUID.fromString(id), false);
        ended("reviewer", id, "COMPLETED");
        int before = AI.calls.size();
        job.run(UUID.fromString(id), false);
        assertThat(AI.calls).hasSize(before);
        assertThat(count("test")).isOne();
        // The same request with the same input, so ai-service pays for each step once.
        for (String step : List.of("generated-parts", "part-solutions"))
            assertThat(calls(step).stream().map(call -> call.body().toString()).distinct())
                    .hasSize(1);
    }

    @Test
    void aJobThatDiedGoesOnWhereItStopped() {
        var dead = new AtomicBoolean(true);
        answers.put(
                "part-solutions",
                call ->
                        dead.get()
                                ? AiServer.error(503, "AI_UNAVAILABLE")
                                : AiServer.ok(solved(call)));
        String id = start("reviewer", wanted());
        await().atMost(Duration.ofSeconds(60)).until(() -> !calls("part-solutions").isEmpty());
        assertThatThrownBy(() -> job.run(UUID.fromString(id), false))
                .isInstanceOf(AiUnavailableException.class);
        assertThat(generation("reviewer", id).path("status").asString()).isEqualTo("RUNNING");
        dead.set(false);
        ended("reviewer", id, "COMPLETED");
        assertThat(requestIds("generated-parts")).hasSize(1);
        assertThat(count("test")).isOne();
    }

    @Test
    void aRetryKeepsThePartThatPassed() {
        answers.put("part-solutions", call -> AiServer.error(422, "AI_FAILED"));
        String id = start("reviewer", wanted());
        assertThat(ended("reviewer", id, "FAILED").path("error").asString()).isEqualTo("AI_FAILED");
        answers.put("part-solutions", call -> AiServer.ok(solved(call)));
        var reply = api.send("POST", GENERATIONS + "/" + id + "/retry", "reviewer", "{}");
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(202);
        assertThat(reply.data().path("id").asString()).isEqualTo(id);
        ended("reviewer", id, "COMPLETED");
        assertThat(calls("generated-parts")).hasSize(1);
        // A new request, as ai-service remembers the failure of the first one.
        assertThat(requestIds("part-solutions")).hasSize(2).doesNotHaveDuplicates();
        assertThat(count("generation_try")).isEqualTo(2);
        for (String method : List.of("POST", "DELETE"))
            assertThat(
                            api.send(
                                            method,
                                            GENERATIONS
                                                    + "/"
                                                    + id
                                                    + (method.equals("POST") ? "/retry" : ""),
                                            "reviewer",
                                            method.equals("POST") ? "{}" : null)
                                    .error())
                    .isEqualTo("GENERATION_NOT_FAILED");
    }

    @Test
    void aHangingGenerationEndsAndItsLateAnswerIsIgnored() {
        var ended = new CountDownLatch(1);
        answers.put(
                "generated-parts",
                call -> {
                    upkeep.run();
                    assertThat(count("running_ai_work")).isOne();
                    jdbc.update(
                            "UPDATE content.generation_job SET updated_at = now() - interval '31 minutes'");
                    upkeep.run();
                    ended.countDown();
                    return AiServer.ok(written(10));
                });
        String id = start("reviewer", wanted());
        assertThat(ended("reviewer", id, "FAILED").path("error").asString()).isEqualTo("TIMEOUT");
        waitFor(ended);
        job.run(UUID.fromString(id), true);
        assertThat(count("test")).isZero();
        assertThat(count("running_ai_work")).isZero();

        jdbc.update("UPDATE content.generation_job SET updated_at = now() - interval '8 days'");
        upkeep.run();
        assertThat(count("generation_job")).isZero();
    }

    @Test
    void deletingTheDraftForgetsItsGeneration() {
        String id = start("reviewer", wanted());
        String test = ended("reviewer", id, "COMPLETED").path("testId").asString();
        assertThat(api.send("DELETE", TESTS + "/" + test, "reviewer", null).status())
                .isEqualTo(200);
        upkeep.run();
        assertThat(count("generation_job")).isZero();
    }

    @Test
    void theEstimateComesFromAiServiceAndTakesNoUse() {
        var reply = api.send("POST", GENERATIONS + "/estimate", "reviewer", wanted().toString());
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        assertThat(reply.data().path("expected").asDouble()).isEqualTo(0.07);
        assertThat(reply.data().path("most").asDouble()).isEqualTo(0.4);
        assertThat(left("reviewer")).isEqualTo(10);
        answers.put("generation-estimates", call -> AiServer.error(503, "LEDGER_UNAVAILABLE"));
        assertThat(
                        api.send("POST", GENERATIONS + "/estimate", "reviewer", wanted().toString())
                                .error())
                .isEqualTo("AI_WORK_UNAVAILABLE");
    }

    @Test
    void theServerKeepsTheSource() {
        var people = json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)));
        var claimed = people.deepCopy().put("sourceType", "AI_GENERATED");
        // Nobody can claim it: not in the editor, not in a file, not through an import by AI.
        assertThat(api.send("POST", TESTS, "reviewer", claimed.toString()).status()).isEqualTo(400);
        assertThat(api.send("POST", TESTS + "/import", "reviewer", claimed.toString()).status())
                .isEqualTo(400);
        var pasted =
                JSON.createObjectNode()
                        .put("examCode", "VSTEP")
                        .put("title", "Rivers")
                        .put("sourceType", "AI_GENERATED")
                        .put("text", "Rivers move sand.");
        assertThat(api.send("POST", "/my/test-imports", "reviewer", pasted.toString()).status())
                .isEqualTo(400);
        String mine = draft(people).path("id").asString();
        assertThat(put(mine, claimed).status()).isEqualTo(400);
        assertThat(read(mine).path("sourceType").asString()).isEqualTo("COMMUNITY");

        // Nobody can take it away: not by saving, not with a new version.
        String test =
                ended("reviewer", start("reviewer", wanted()), "COMPLETED")
                        .path("testId")
                        .asString();
        var saved = put(test, people);
        assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
        assertThat(saved.data().path("title").asString())
                .isEqualTo(people.path("title").asString());
        assertThat(saved.data().path("sourceType").asString()).isEqualTo("AI_GENERATED");
        jdbc.update(
                "UPDATE content.test SET status = 'PUBLISHED', published_at = now() WHERE id = ?::uuid",
                test);
        var revision = api.send("POST", TESTS + "/" + test + "/revisions", "reviewer", "{}");
        assertThat(revision.status()).as(revision.body().toString()).isEqualTo(201);
        String next = revision.data().path("id").asString();
        assertThat(put(next, people).data().path("sourceType").asString())
                .isEqualTo("AI_GENERATED");

        // Learners see it in the list, on the page of the test and with the paper.
        var listed = api.send("GET", "/tests?examCode=VSTEP", "learner", null).data();
        assertThat(listed.get(0).path("aiGenerated").asBoolean()).isTrue();
        assertThat(
                        api.send("GET", "/tests/" + test, "learner", null)
                                .data()
                                .path("aiGenerated")
                                .asBoolean())
                .isTrue();
        assertThat(paper(test).path("aiGenerated").asBoolean()).isTrue();
        assertThat(paper(test).toString()).doesNotContain("sourceType", "sourceRef");
    }

    /** Parts where nobody can be right: one task that a person marks. */
    @ParameterizedTest
    @CsvSource({"WRITING_TASK_1,WRITING_LETTER", "SPEAKING_PART_3,SPEAKING_TOPIC"})
    void openPartsNeedNoSolverAndNoVoice(String partCode, String type) {
        answers.put(
                "generated-parts",
                call -> {
                    var part = written(1);
                    var section = (ObjectNode) part.path("section");
                    section.put("partCode", partCode);
                    ((ObjectNode) section.path("content")).putNull("passage");
                    ((ObjectNode) section.at("/groups/0")).put("questionType", type);
                    var question = (ObjectNode) section.at("/groups/0/questions/0");
                    question.putArray("answers");
                    question.putNull("explanation");
                    ((ObjectNode) question.path("prompt")).putArray("options");
                    return AiServer.ok(part);
                });
        String id = start("reviewer", wanted().put("partCode", partCode));
        String test = ended("reviewer", id, "COMPLETED").path("testId").asString();
        assertThat(read(test).path("problems")).isEmpty();
        assertThat(calls("part-solutions")).isEmpty();
        assertThat(calls("speech-pieces")).isEmpty();
        assertThat(calls("generated-parts")).hasSize(1);
        assertThat(count("generation_audio")).isZero();
    }

    // Listening

    private static final String FIRST = "Rivers move sand. Welcome to day ";

    /** Eight announcements with one question each, and a voice whose sound is its own text. */
    private void answerWithVoices() {
        answers.put("generated-parts", call -> AiServer.ok(spoken()));
        answers.put(
                "speech-pieces",
                call -> {
                    String text = call.body().at("/input/text").asString();
                    return AiServer.ok(stored(call, text + "|"));
                });
        answers.put(
                "joined-speech",
                call -> {
                    var all = new StringBuilder();
                    for (var piece : call.body().at("/input/pieces"))
                        all.append(ObjectStorageTest.content(piece.path("url").asString()));
                    return AiServer.ok(stored(call, all.toString()));
                });
    }

    private static Map<String, Object> stored(AiServer.Call call, String sound) {
        ObjectStorageTest.put(call.body().at("/input/uploadUrl").asString(), sound);
        return Map.of("sizeBytes", sound.length(), "durationMs", 1000);
    }

    private static ObjectNode spoken() {
        var part = written(8);
        var section = (ObjectNode) part.path("section");
        section.put("partCode", "LISTENING_PART_1");
        ((ObjectNode) section.path("content")).putNull("passage");
        var groups = (ArrayNode) section.path("groups");
        var sample = (ObjectNode) groups.get(0);
        var questions = sample.path("questions").deepCopy();
        groups.removeAll();
        var scripts = part.putArray("scripts");
        for (int i = 0; i < 8; i++) {
            var group = sample.deepCopy();
            group.putArray("questions").add(questions.get(i));
            groups.add(group);
            scripts.addArray().addObject().put("speaker", "WOMAN_1").put("text", FIRST + (i + 1));
        }
        return part;
    }

    private static ObjectNode wantedToHear() {
        return wanted().put("partCode", "LISTENING_PART_1");
    }

    private static List<String> soundFiles() {
        return StorageStack.run(
                        "sh",
                        "-c",
                        "cd /data/bandup-media/media && ls -d generated-speech/* content-audio/*"
                                + " 2>/dev/null || true")
                .lines()
                .toList();
    }

    @Test
    void theTranscriptSaysWhatTheVoicesRead() {
        answerWithVoices();
        var before = soundFiles();
        String id = start("reviewer", wantedToHear());
        String test = ended("reviewer", id, "COMPLETED").path("testId").asString();
        var draft = read(test);
        assertThat(draft.path("problems")).as(draft.path("problems").toString()).isEmpty();
        assertThat(marks("reviewer", test)).isEmpty();
        var section = draft.at("/sections/0");
        String transcript = section.at("/content/transcript").asString();
        assertThat(transcript).startsWith("Question 1.\n" + FIRST + "1\nQuestion 2.\n");
        assertThat(section.path("media")).hasSize(1);
        String heard = ObjectStorageTest.content(section.at("/media/0/url").asString());
        assertThat(heard).isEqualTo(transcript.replace("\n", "|") + "|");
        // The solver got the same words.
        assertThat(calls("part-solutions").getFirst().body().at("/input/passage").asString())
                .isEqualTo(transcript);
        for (String name : List.of("speech-pieces", "joined-speech"))
            for (String place : List.of("", "/pieces/0"))
                assertThat(calls(name).getFirst().body().at("/input" + place).propertyNames())
                        .containsExactlyInAnyOrderElementsOf(
                                contract(name).at("/input" + place).propertyNames());

        // The pieces go, once no link to write to them can be open. The recording stays.
        upkeep.run();
        assertThat(count("generation_audio")).isEqualTo(17);
        jdbc.update(
                "UPDATE content.generation_audio SET updated_at = now() - interval '16 minutes'");
        upkeep.run();
        assertThat(count("generation_audio")).isZero();
        assertThat(soundFiles()).hasSize(before.size() + 1);
        assertThat(ObjectStorageTest.content(section.at("/media/0/url").asString()))
                .isEqualTo(heard);
        api.send("DELETE", TESTS + "/" + test, "reviewer", null);
        assertThat(soundFiles()).containsExactlyElementsOf(before);
    }

    @Test
    void onlyMissingPiecesAreReadAgain() {
        answerWithVoices();
        var before = soundFiles();
        var voice = answers.get("speech-pieces");
        var broken = new AtomicBoolean(true);
        answers.put(
                "speech-pieces",
                call ->
                        broken.get() && calls("speech-pieces").size() == 5
                                ? AiServer.error(422, "AI_FAILED")
                                : voice.apply(call));
        String id = start("reviewer", wantedToHear());
        var failed = ended("reviewer", id, "FAILED");
        assertThat(failed.path("step").asString()).isEqualTo("SPEAKING");
        assertThat(calls("speech-pieces")).hasSize(5);

        broken.set(false);
        api.send("POST", GENERATIONS + "/" + id + "/retry", "reviewer", "{}");
        ended("reviewer", id, "COMPLETED");
        // Four of sixteen were there.
        assertThat(calls("speech-pieces")).hasSize(5 + 12);
        assertThat(requestIds("speech-pieces")).doesNotHaveDuplicates();
        assertThat(calls("generated-parts")).hasSize(1);
        assertThat(soundFiles()).hasSize(before.size() + 17);
    }

    @Test
    void aBrokenPieceMeansReadingAllOfThemAgain() {
        answerWithVoices();
        var before = soundFiles();
        var joiner = answers.get("joined-speech");
        answers.put("joined-speech", call -> AiServer.error(422, "MEDIA_UNREADABLE"));
        String id = start("reviewer", wantedToHear());
        assertThat(ended("reviewer", id, "FAILED").path("step").asString()).isEqualTo("JOINING");
        answers.put("joined-speech", joiner);
        api.send("POST", GENERATIONS + "/" + id + "/retry", "reviewer", "{}");
        ended("reviewer", id, "COMPLETED");
        assertThat(requestIds("speech-pieces")).hasSize(32).doesNotHaveDuplicates();

        // Nobody wants the next one.
        answers.put("joined-speech", call -> AiServer.error(422, "MEDIA_UNREADABLE"));
        String second = start("reviewer", wantedToHear());
        ended("reviewer", second, "FAILED");
        api.send("DELETE", GENERATIONS + "/" + second, "reviewer", null);
        jdbc.update(
                "UPDATE content.generation_audio SET updated_at = now() - interval '16 minutes'");
        upkeep.run();
        assertThat(count("generation_audio")).isZero();
        assertThat(soundFiles()).hasSize(before.size() + 1);
    }

    @Test
    void aRecordingOutlivesADraftThatCouldNotBeStored() {
        answerWithVoices();
        var joiner = answers.get("joined-speech");
        answers.put(
                "joined-speech",
                call -> {
                    // Filled up while the voices were reading.
                    jdbc.update(
                            """
                            INSERT INTO content.test
                              (id, exam_code, kind, title, status, source_type, created_by,
                               created_at, updated_at)
                            SELECT gen_random_uuid(), 'VSTEP', 'PART', 'Full', 'DRAFT', 'COMMUNITY',
                              ?::uuid, now(), now()
                            FROM generate_series(1, 100)
                            """,
                            userId("reviewer"));
                    return joiner.apply(call);
                });
        String id = start("reviewer", wantedToHear());
        assertThat(ended("reviewer", id, "FAILED").path("error").asString())
                .isEqualTo("TOO_MANY_DRAFTS");
        jdbc.update("DELETE FROM content.test WHERE title = 'Full'");
        int voices = calls("speech-pieces").size();
        api.send("POST", GENERATIONS + "/" + id + "/retry", "reviewer", "{}");
        String test = ended("reviewer", id, "COMPLETED").path("testId").asString();
        assertThat(calls("speech-pieces")).hasSize(voices);
        assertThat(calls("joined-speech")).hasSize(1);
        assertThat(ObjectStorageTest.content(read(test).at("/sections/0/media/0/url").asString()))
                .startsWith("Question 1.|");
    }

    @Test
    void twoJobsReadWithTheSameRequests() {
        answerWithVoices();
        var both = new CountDownLatch(2);
        var voice = answers.get("speech-pieces");
        answers.put(
                "speech-pieces",
                call -> {
                    both.countDown();
                    waitFor(both);
                    return voice.apply(call);
                });
        String id = start("reviewer", wantedToHear());
        await().atMost(Duration.ofSeconds(60)).until(() -> both.getCount() == 1);
        job.run(UUID.fromString(id), false);
        ended("reviewer", id, "COMPLETED");
        assertThat(count("test")).isOne();
        // ai-service pays once for a request id.
        assertThat(requestIds("speech-pieces").stream().distinct()).hasSize(16);
    }
}
