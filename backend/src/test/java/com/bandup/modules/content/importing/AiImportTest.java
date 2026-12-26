package com.bandup.modules.content.importing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.infrastructure.storage.StorageStack;
import com.bandup.modules.content.catalog.CatalogApiTestBase;
import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.importing.job.AiImportJob;
import com.bandup.modules.content.importing.job.AiImportTimeoutJob;
import com.bandup.modules.content.importing.job.ImportCleanupJob;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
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
import java.util.stream.IntStream;

/** From files to a draft, with the real job server, Postgres and MinIO, and a stand-in for AI. */
@ExtendWith(OutputCaptureExtension.class)
class AiImportTest extends CatalogApiTestBase {
    private static final String IMPORTS = "/my/test-imports";
    private static final String PDF = "application/pdf";

    private static final String TEXT =
            """
            READING PASSAGE 1
            Rivers move sand.

            1. What do rivers move?
            A. sand
            B. trees\
            """;

    @Autowired AiImportJob job;
    @Autowired AiImportTimeoutJob timeout;
    @Autowired ImportCleanupJob cleanup;

    /** Answers of ai-service by the last part of the path. Tests replace single ones. */
    private final Map<String, Function<AiServer.Call, AiServer.Reply>> answers = new HashMap<>();

    @BeforeEach
    void startWithoutImports() {
        for (String table : List.of("feature_hold", "feature_usage", "subscription"))
            jdbc.update("DELETE FROM billing." + table);
        AI.reset();
        answers.clear();
        answers.put("costs", call -> costs());
        for (String step :
                List.of("document-readings", "page-transcriptions", "test-outlines", "test-parts"))
            answers.put(step, call -> AiServer.ok(contract(step).path("result")));
        AI.answer =
                call -> answers.get(call.path().substring("/internal/v1/".length())).apply(call);
        subscribe("learner");
    }

    private void subscribe(String user) {
        jdbc.update(
                "INSERT INTO billing.subscription (id, user_id, plan_id, status, source, starts_at, ends_at, created_at, updated_at)"
                        + " SELECT gen_random_uuid(), ?::uuid, id, 'ACTIVE', 'PAYMENT', now() - interval '1 day', now() + interval '20 days', now(), now()"
                        + " FROM billing.plan WHERE code = 'PRO'",
                userId(user));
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

    private static Map<String, Object> cost(String feature, String usd) {
        return Map.of("feature", feature, "currency", "USD", "cost", usd, "calls", 1);
    }

    private static ObjectNode pasted() {
        return JSON.createObjectNode()
                .put("examCode", "VSTEP")
                .put("title", "Rivers")
                .put("sourceType", "BOOK")
                .put("sourceRef", "Book 1")
                .put("text", TEXT)
                .put("answers", "1 A");
    }

    private ObjectNode withFile(String user, String name) throws IOException {
        var body = pasted().put("text", "").put("answers", "");
        body.putArray("files")
                .addObject()
                .put("uploadKey", uploadSource(user))
                .put("role", "TEST")
                .put("name", name)
                .put("fromPage", 2)
                .put("toPage", 3);
        return body;
    }

    private String uploadSource(String user) throws IOException {
        var form =
                api.send("POST", IMPORTS + "/uploads", user, "{\"contentType\":\"" + PDF + "\"}")
                        .data();
        Map<String, String> fields = new HashMap<>();
        form.path("fields")
                .properties()
                .forEach(f -> fields.put(f.getKey(), f.getValue().asString()));
        var upload =
                new ObjectStorage.Upload(
                        form.path("key").asString(),
                        form.path("url").asString(),
                        fields,
                        Instant.parse(form.path("expiresAt").asString()));
        assertThat(ObjectStorageTest.post(upload, "%PDF-1.7".getBytes()).status()).isEqualTo(204);
        return upload.key();
    }

    private static ObjectNode part() {
        return json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)));
    }

    private Reply send(String user, JsonNode body) {
        return api.send("POST", IMPORTS, user, body.toString());
    }

    private String start(String user, JsonNode body) {
        var reply = send(user, body);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(202);
        assertThat(reply.data().path("status").asString()).isEqualTo("EXTRACTING");
        return reply.data().path("id").asString();
    }

    private JsonNode importOf(String user, String id) {
        return api.send("GET", IMPORTS + "/" + id, user, null).data();
    }

    private JsonNode ended(String user, String id, String status) {
        await().atMost(Duration.ofSeconds(60))
                .pollInterval(Duration.ofMillis(100))
                .until(() -> !importOf(user, id).path("status").asString().equals("EXTRACTING"));
        var found = importOf(user, id);
        assertThat(found.path("status").asString()).as(found.toString()).isEqualTo(status);
        return found;
    }

    private JsonNode source(String user, String path) {
        var reply = api.send("GET", path + "/source", user, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    private int used() {
        return jdbc.queryForObject(
                "SELECT coalesce(sum(used_count), 0) FROM billing.feature_usage", Integer.class);
    }

    private List<String> holds() {
        return jdbc.queryForList(
                "SELECT status FROM billing.feature_hold ORDER BY created_at", String.class);
    }

    private static List<AiServer.Call> calls(String step) {
        return AI.calls.stream().filter(call -> call.path().endsWith("/" + step)).toList();
    }

    private static List<String> storedFiles() {
        return StorageStack.run(
                        "sh", "-c", "ls /data/bandup-media/media/test-source 2>/dev/null || true")
                .lines()
                .toList();
    }

    private static void waitFor(CountDownLatch latch) {
        try {
            assertThat(latch.await(60, TimeUnit.SECONDS)).isTrue();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    @Test
    void readsPastedTextIntoADraft(CapturedOutput output) {
        List<Integer> openTransactions = new ArrayList<>();
        for (String step : List.of("test-outlines", "test-parts"))
            answers.put(
                    step,
                    call -> {
                        openTransactions.add(
                                jdbc.queryForObject(
                                        "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND state LIKE 'idle in transaction%' AND query LIKE '%content.import%'",
                                        Integer.class));
                        return AiServer.ok(contract(step).path("result"));
                    });
        answers.put(
                "test-outlines",
                call ->
                        AiServer.ok(
                                Map.of(
                                        "parts",
                                        List.of(
                                                Map.of(
                                                        "part",
                                                        "READING_PASSAGE_1",
                                                        "text",
                                                        List.of(Map.of("from", 1, "to", 6)),
                                                        "answers",
                                                        List.of(Map.of("from", 7, "to", 7)))))));
        String id = start("learner", pasted());
        var done = ended("learner", id, "COMPLETED");

        var test =
                api.send("GET", TESTS + "/" + done.path("testId").asString(), "learner", null)
                        .data();
        assertThat(test.path("title").asString()).isEqualTo("Rivers");
        assertThat(test.path("kind").asString()).isEqualTo("PART");
        assertThat(test.path("sourceRef").asString()).isEqualTo("Book 1");
        assertThat(test.path("durationSeconds").isNull()).isTrue();
        var question = test.at("/sections/0/groups/0/questions/0");
        assertThat(question.at("/prompt/options/0/text").asString()).isEqualTo("sand");
        assertThat(question.at("/answers/0").asString()).isEqualTo("A");
        assertThat(holds()).containsExactly("COMMITTED");
        assertThat(used()).isOne();
        assertThat(count("running_ai_work")).isZero();
        assertThat(openTransactions).isNotEmpty().containsOnly(0);

        // The answers stand after the text, where ai-service is told to look for them.
        var outline = calls("test-outlines").getFirst().body().path("input");
        assertThat(outline.path("lines")).hasSize(7);
        assertThat(outline.path("answersFrom").asInt()).isEqualTo(7);
        assertThat(outline.at("/parts/0").asString()).isEqualTo("LISTENING_PART_1");
        var part = calls("test-parts").getFirst().body().path("input");
        assertThat(part.path("text").asString()).isEqualTo(TEXT);
        assertThat(part.path("answers").asString()).isEqualTo("1 A");
        for (String step : List.of("test-outlines", "test-parts"))
            assertThat(calls(step).getFirst().body().path("input").propertyNames())
                    .containsExactlyInAnyOrderElementsOf(
                            contract(step).path("input").propertyNames());

        // Title and instructions of the sample are not in the text, and one question is too few.
        var source = source("learner", TESTS + "/" + done.path("testId").asString());
        assertThat(source.path("marks").findValuesAsString("code"))
                .containsExactly("NOT_IN_SOURCE", "QUESTION_COUNT");
        assertThat(source.at("/files/0/pages/0/text").asString()).isEqualTo(TEXT);
        assertThat(source.at("/files/0/url").isNull()).isTrue();
        assertThat(output.getAll()).doesNotContain("Rivers move sand");
    }

    @Test
    void readsAFileAndShowsHiddenTextToBothSides() throws IOException {
        String id = start("learner", withFile("learner", "Đề 1.pdf"));
        var done = ended("learner", id, "COMPLETED");
        String test = done.path("testId").asString();
        assertThat(calls("document-readings").getFirst().body().path("input").propertyNames())
                .containsExactlyInAnyOrderElementsOf(
                        contract("document-readings").path("input").propertyNames());

        var mine = source("learner", TESTS + "/" + test).path("files").path(0);
        assertThat(mine.path("name").asString()).isEqualTo("Đề 1.pdf");
        assertThat(mine.at("/pages/0/hidden/0").asString()).isEqualTo("the answer is B");
        assertThat(mine.path("url").asString()).startsWith(StorageStack.publicUrl());

        // The second page of the sample is a scan, so AI reads its picture.
        assertThat(calls("page-transcriptions")).hasSize(1);
        var page = calls("page-transcriptions").getFirst().body().path("input");
        assertThat(page.propertyNames())
                .containsExactlyInAnyOrderElementsOf(
                        contract("page-transcriptions").path("input").propertyNames());
        assertThat(page.path("page").asInt()).isEqualTo(3);
        assertThat(mine.at("/pages/1/scan").asBoolean()).isTrue();
        assertThat(mine.at("/pages/1/text").asString()).startsWith("2. Which rivers?");
        assertThat(calls("test-outlines").getFirst().body().at("/input/lines").toString())
                .contains("2. Which rivers?");

        // Drafts stay private, submitted tests show their text but no file.
        assertThat(api.send("GET", ADMIN_TESTS + "/" + test + "/source", "reviewer", null).status())
                .isEqualTo(404);
        jdbc.update("UPDATE content.test SET status = 'IN_REVIEW'");
        var seen = source("reviewer", ADMIN_TESTS + "/" + test).path("files").path(0);
        assertThat(seen.path("pages")).isEqualTo(mine.path("pages"));
        assertThat(seen.path("url").isNull()).isTrue();
    }

    @Test
    void pagesThatWereReadAreNeverPaidForAgain() throws IOException {
        var scans =
                IntStream.rangeClosed(1, 5)
                        .mapToObj(n ->
                                Map.of("number", n, "text", "", "hidden", List.of(), "scan", true))
                        .toList();
        answers.put(
                "document-readings",
                call -> AiServer.ok(Map.of("format", "PDF", "pageCount", 5, "pages", scans)));
        answers.put(
                "page-transcriptions",
                call -> {
                    int page = call.body().at("/input/page").asInt();
                    return page == 4
                            ? AiServer.error(422, "AI_FAILED")
                            : AiServer.ok(Map.of("text", "Page " + page));
                });
        String first = start("learner", withFile("learner", "scan.pdf"));
        assertThat(ended("learner", first, "FAILED").path("step").asString())
                .isEqualTo("TRANSCRIBING");
        assertThat(holds()).containsExactly("RELEASED");
        var kept = AI.calls.stream().filter(c -> c.path().endsWith("/page-transcriptions")).count();

        answers.put(
                "page-transcriptions",
                call ->
                        AiServer.ok(
                                Map.of("text", "Page " + call.body().at("/input/page").asInt())));
        String second =
                api.send("POST", IMPORTS + "/" + first + "/retry", "learner", "{}")
                        .data()
                        .path("id")
                        .asString();
        ended("learner", second, "COMPLETED");
        var again = calls("page-transcriptions").stream().skip(kept).toList();
        assertThat(again)
                .extracting(call -> call.body().at("/input/page").asInt())
                .contains(4)
                .doesNotContain(1, 2);
        assertThat(calls("document-readings")).hasSize(1);
        assertThat(calls("test-outlines").getFirst().body().at("/input/lines"))
                .extracting(JsonNode::asString)
                .containsExactly("Page 1", "Page 2", "Page 3", "Page 4", "Page 5");
        assertThat(
                        calls("page-transcriptions").stream()
                                .map(call -> call.body().path("requestId").asString())
                                .distinct())
                .hasSameSizeAs(calls("page-transcriptions"));
    }

    @Test
    void aSlowSecondRunDoesNotTakeAwayPagesThatWereRead() throws Exception {
        var scans =
                IntStream.rangeClosed(1, 2)
                        .mapToObj(n ->
                                Map.of("number", n, "text", "", "hidden", List.of(), "scan", true))
                        .toList();
        answers.put(
                "document-readings",
                call -> AiServer.ok(Map.of("format", "PDF", "pageCount", 2, "pages", scans)));
        var slow = new CountDownLatch(2);
        var release = new CountDownLatch(1);
        var left = new CountDownLatch(2);
        var calls = new AtomicInteger();
        answers.put(
                "page-transcriptions",
                call -> {
                    int page = call.body().at("/input/page").asInt();
                    // The run of JobRunr comes first and hangs. It only gets page 1 in the end.
                    if (calls.incrementAndGet() > 2)
                        return AiServer.ok(Map.of("text", "Page " + page));
                    slow.countDown();
                    waitFor(release);
                    left.countDown();
                    return page == 1
                            ? AiServer.ok(Map.of("text", "Page 1"))
                            : AiServer.error(422, "AI_FAILED");
                });
        String id = start("learner", withFile("learner", "scan.pdf"));
        waitFor(slow);
        job.run(UUID.fromString(id), false);
        ended("learner", id, "COMPLETED");
        release.countDown();
        waitFor(left);
        await().during(Duration.ofSeconds(2))
                .atMost(Duration.ofSeconds(4))
                .until(() ->
                        jdbc.queryForObject(
                                        "SELECT pages::text FROM content.import_file", String.class)
                                .contains("Page 2"));
        assertThat(importOf("learner", id).path("status").asString()).isEqualTo("COMPLETED");
        assertThat(holds()).containsExactly("COMMITTED");
        assertThat(count("test")).isOne();
    }

    @Test
    void aScanThatIsTooLongIsRefusedBeforeAnyPageIsPaidFor() throws IOException {
        var scans =
                IntStream.rangeClosed(1, 31)
                        .mapToObj(n ->
                                Map.of("number", n, "text", "", "hidden", List.of(), "scan", true))
                        .toList();
        answers.put(
                "document-readings",
                call -> AiServer.ok(Map.of("format", "PDF", "pageCount", 31, "pages", scans)));
        String id = start("learner", withFile("learner", "scan.pdf"));
        assertThat(ended("learner", id, "FAILED").path("error").asString()).isEqualTo("TOO_LONG");
        assertThat(calls("page-transcriptions")).isEmpty();
    }

    @Test
    void onlyTheOwnerGetsIn() throws IOException {
        answers.put("test-outlines", call -> AiServer.error(422, "AI_FAILED"));
        String id = start("learner", pasted());
        ended("learner", id, "FAILED");
        forbidWriting("outsider");
        for (String path : List.of("", "/" + id)) {
            assertThat(api.send("GET", IMPORTS + path, null, null).status()).isEqualTo(401);
            assertThat(api.send("GET", IMPORTS + path, "outsider", null).status()).isEqualTo(403);
        }
        assertThat(send(null, pasted()).status()).isEqualTo(401);
        assertThat(send("outsider", pasted()).status()).isEqualTo(403);
        assertThat(api.send("GET", IMPORTS + "/" + id, "stranger", null).status()).isEqualTo(404);
        assertThat(api.send("POST", IMPORTS + "/" + id + "/retry", "stranger", "{}").status())
                .isEqualTo(404);
        assertThat(api.send("DELETE", IMPORTS + "/" + id, "stranger", null).status())
                .isEqualTo(404);
        String test = draft(part()).path("id").asString();
        assertThat(api.send("GET", TESTS + "/" + test + "/source", "learner", null).status())
                .isEqualTo(404);
        assertThat(source("reviewer", TESTS + "/" + test).path("files")).isEmpty();
        assertThat(api.send("GET", ADMIN_TESTS + "/" + test + "/source", "learner", null).status())
                .isEqualTo(403);

        // Somebody else's upload.
        int before = storedFiles().size();
        var body = withFile("reviewer", "theirs.pdf");
        assertThat(send("learner", body).error()).isEqualTo("FORBIDDEN");
        assertThat(storedFiles()).hasSize(before);
    }

    @Test
    void refusesRequestsWithoutATest() throws IOException {
        var onlyAnswers = withFile("learner", "key.pdf");
        ((ObjectNode) onlyAnswers.at("/files/0")).put("role", "ANSWERS");
        var backwards = withFile("learner", "test.pdf");
        ((ObjectNode) backwards.at("/files/0")).put("fromPage", 9);
        for (var body :
                List.of(
                        pasted().put("text", " "),
                        onlyAnswers,
                        backwards,
                        pasted().put("text", "x".repeat(120_001)),
                        pasted().put("title", "")))
            assertThat(send("learner", body).status()).isEqualTo(400);
        assertThat(count("import_job")).isZero();
        assertThat(holds()).isEmpty();
        assertThat(
                        api.send(
                                        "POST",
                                        IMPORTS + "/uploads",
                                        "learner",
                                        "{\"contentType\":\"text/html\"}")
                                .status())
                .isEqualTo(400);
    }

    @Test
    void aBadFileFailsWithItsNameAndCanBeRemoved() throws IOException {
        int before = storedFiles().size();
        answers.put("document-readings", call -> AiServer.error(422, "FILE_LOCKED"));
        String id = start("learner", withFile("learner", "secret.pdf"));
        var failed = ended("learner", id, "FAILED");
        assertThat(failed.path("error").asString()).isEqualTo("FILE_LOCKED");
        assertThat(failed.path("errorFile").asString()).isEqualTo("secret.pdf");
        assertThat(holds()).containsExactly("RELEASED");
        assertThat(used()).isZero();
        assertThat(calls("test-outlines")).isEmpty();

        // Still there after a reload.
        var overview = api.send("GET", IMPORTS, "learner", null).data();
        assertThat(overview.at("/latest/id").asString()).isEqualTo(id);
        assertThat(overview.at("/access/quota").asInt()).isEqualTo(4);
        assertThat(overview.at("/access/used").asInt()).isZero();

        assertThat(storedFiles()).hasSize(before + 1);
        assertThat(api.send("DELETE", IMPORTS + "/" + id, "learner", null).status()).isEqualTo(204);
        cleanup.run();
        assertThat(storedFiles()).hasSize(before);
        assertThat(count("import_file")).isZero();
        assertThat(api.send("GET", IMPORTS, "learner", null).data().path("latest").isNull())
                .isTrue();
    }

    @Test
    void aRetryIsANewImportOfTheSameFiles() throws IOException {
        answers.put("test-outlines", call -> AiServer.error(422, "AI_FAILED"));
        String first = start("learner", withFile("learner", "test.pdf"));
        ended("learner", first, "FAILED");
        answers.put("test-outlines", call -> AiServer.ok(contract("test-outlines").path("result")));
        var reply = api.send("POST", IMPORTS + "/" + first + "/retry", "learner", "{}");
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(202);
        String second = reply.data().path("id").asString();
        assertThat(second).isNotEqualTo(first);
        ended("learner", second, "COMPLETED");

        assertThat(holds()).containsExactly("RELEASED", "COMMITTED");
        assertThat(used()).isOne();
        // The text was kept, and the other step is a new request for the ledger.
        assertThat(calls("document-readings")).hasSize(1);
        assertThat(
                        calls("test-outlines").stream()
                                .map(call -> call.body().path("requestId").asString())
                                .distinct())
                .hasSize(2);
        assertThat(api.send("GET", IMPORTS + "/" + first, "learner", null).status()).isEqualTo(404);
        for (String path : List.of("POST /retry", "DELETE ")) {
            var part = path.split(" ", 2);
            assertThat(
                            api.send(
                                            part[0],
                                            IMPORTS + "/" + second + part[1],
                                            "learner",
                                            part[0].equals("POST") ? "{}" : null)
                                    .error())
                    .isEqualTo("IMPORT_NOT_FAILED");
        }
    }

    @Test
    void answersThatAreNotInTheFilesStayEmpty() {
        answers.put(
                "test-outlines",
                call ->
                        AiServer.ok(
                                Map.of(
                                        "parts",
                                        List.of(
                                                Map.of(
                                                        "part",
                                                        "READING_PASSAGE_1",
                                                        "text",
                                                        List.of(Map.of("from", 1, "to", 6)),
                                                        "answers",
                                                        List.of())))));
        String id = start("learner", pasted().put("answers", ""));
        String test = ended("learner", id, "COMPLETED").path("testId").asString();
        var saved = api.send("GET", TESTS + "/" + test, "learner", null).data();
        assertThat(saved.at("/sections/0/groups/0/questions/0/answers")).isEmpty();
        assertThat(source("learner", TESTS + "/" + test).path("marks").findValuesAsString("code"))
                .contains("NO_ANSWERS");
    }

    @Test
    void textWithoutATestFails() {
        answers.put("test-outlines", call -> AiServer.ok(Map.of("parts", List.of())));
        var failed = ended("learner", start("learner", pasted()), "FAILED");
        assertThat(failed.path("error").asString()).isEqualTo("NO_TEST");
        assertThat(holds()).containsExactly("RELEASED");
        assertThat(count("test")).isZero();
    }

    @Test
    void onePersonHasOneImportRunning() throws Exception {
        var release = new CountDownLatch(1);
        answers.put(
                "test-outlines",
                call -> {
                    waitFor(release);
                    return AiServer.ok(contract("test-outlines").path("result"));
                });
        List<Reply> replies = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(4)) {
            var all = new ArrayList<Future<Reply>>();
            for (int i = 0; i < 4; i++) all.add(pool.submit(() -> send("learner", pasted())));
            for (var one : all) replies.add(one.get());
        }
        assertThat(replies.stream().filter(r -> r.status() == 202)).hasSize(1);
        assertThat(replies.stream().filter(r -> "AI_WORK_RUNNING".equals(r.error()))).hasSize(3);
        assertThat(count("import_job")).isOne();
        assertThat(holds()).containsExactly("HELD");
        assertThatThrownBy(() ->
                        jdbc.update(
                                "INSERT INTO content.running_ai_work VALUES (?::uuid, gen_random_uuid(), now())",
                                userId("learner")))
                .hasMessageContaining("pk_running_ai_work");
        release.countDown();
        String id =
                replies.stream()
                        .filter(r -> r.status() == 202)
                        .findFirst()
                        .orElseThrow()
                        .data()
                        .path("id")
                        .asString();
        ended("learner", id, "COMPLETED");
        assertThat(count("running_ai_work")).isZero();
    }

    @Test
    void theBudgetOfTheDayHoldsForEveryone() {
        grant("admin", "ADMIN");
        answers.put(
                "costs",
                call ->
                        costs(
                                cost("test-import-part", "1.2"),
                                cost("test-generation-part", "0.8"),
                                cost("writing-grading", "5")));
        for (String user : List.of("learner", "admin"))
            assertThat(send(user, pasted()).error()).isEqualTo("AI_BUDGET_SPENT");
        // Unknown costs are no reason to go on.
        for (var reply :
                List.of(
                        AiServer.error(503, "LEDGER_UNAVAILABLE"),
                        AiServer.error(401, "UNAUTHORIZED"),
                        new AiServer.Reply(200, "{}"))) {
            answers.put("costs", call -> reply);
            assertThat(send("learner", pasted()).error()).isEqualTo("AI_WORK_UNAVAILABLE");
        }
        assertThat(count("import_job")).isZero();
        assertThat(holds()).isEmpty();

        answers.put(
                "costs",
                call -> costs(cost("test-import-part", "1.99"), cost("writing-grading", "5")));
        ended("learner", start("learner", pasted()), "COMPLETED");
    }

    @Test
    void administratorsTakeNoUse() {
        grant("admin", "ADMIN");
        String id = start("admin", pasted());
        // The role at the start counts, not the one when the job ends.
        ended("admin", id, "COMPLETED");
        assertThat(holds()).isEmpty();
        assertThat(api.send("GET", IMPORTS, "admin", null).data().path("access").isNull()).isTrue();
    }

    @Test
    void withoutAPlanNothingIsStored() {
        assertThat(send("free", pasted()).error()).isEqualTo("FREE_AI_NOT_CLAIMED");
        assertThat(count("import_job")).isZero();
        assertThat(count("import_file")).isZero();
        assertThat(count("running_ai_work")).isZero();
        // The other two ways into a draft never ask for a use.
        assertThat(api.send("POST", TESTS + "/import", "free", part().toString()).status())
                .isEqualTo(200);
        assertThat(holds()).isEmpty();
    }

    @Test
    void jobsThatRunTwiceMakeOneDraft() throws Exception {
        var both = new CountDownLatch(2);
        answers.put(
                "test-parts",
                call -> {
                    both.countDown();
                    waitFor(both);
                    return AiServer.ok(contract("test-parts").path("result"));
                });
        String id = start("learner", pasted());
        await().atMost(Duration.ofSeconds(60)).until(() -> both.getCount() == 1);
        job.run(UUID.fromString(id), false);
        ended("learner", id, "COMPLETED");
        // A third one comes too late.
        int calls = AI.calls.size();
        job.run(UUID.fromString(id), false);
        assertThat(AI.calls).hasSize(calls);

        assertThat(count("test")).isOne();
        assertThat(holds()).containsExactly("COMMITTED");
        assertThat(used()).isOne();
        // The same request ids, so ai-service pays for each step once.
        for (String step : List.of("test-outlines", "test-parts"))
            assertThat(
                            calls(step).stream()
                                    .map(call ->
                                            call.body().path("requestId").asString()
                                                    + call.body().path("input"))
                                    .distinct())
                    .hasSize(1);
    }

    @Test
    void aJobThatDiedGoesOnWhereItStopped() throws IOException {
        var dead = new AtomicBoolean(true);
        var parts = new AtomicInteger();
        answers.put(
                "test-parts",
                call -> {
                    parts.incrementAndGet();
                    return dead.get()
                            ? AiServer.error(503, "AI_UNAVAILABLE")
                            : AiServer.ok(contract("test-parts").path("result"));
                });
        String id = start("learner", withFile("learner", "test.pdf"));
        await().atMost(Duration.ofSeconds(60)).until(() -> parts.get() > 0);
        assertThatThrownBy(() -> job.run(UUID.fromString(id), false))
                .isInstanceOf(AiUnavailableException.class);
        assertThat(importOf("learner", id).path("status").asString()).isEqualTo("EXTRACTING");
        assertThat(holds()).containsExactly("HELD");
        dead.set(false);
        ended("learner", id, "COMPLETED");
        assertThat(calls("document-readings")).hasSize(1);
        assertThat(count("test")).isOne();
        assertThat(used()).isOne();
    }

    @Test
    void theLastTryEndsTheImport() {
        answers.put("test-outlines", call -> AiServer.error(503, "AI_UNAVAILABLE"));
        String id = start("learner", pasted());
        await().atMost(Duration.ofSeconds(60)).until(() -> !calls("test-outlines").isEmpty());
        job.run(UUID.fromString(id), true);
        assertThat(ended("learner", id, "FAILED").path("error").asString()).isEqualTo("AI_FAILED");
        assertThat(holds()).containsExactly("RELEASED");
    }

    @Test
    void aHangingImportEndsAndItsLateAnswerIsIgnored() throws IOException {
        var ended = new CountDownLatch(1);
        answers.put(
                "test-parts",
                call -> {
                    timeout.end();
                    assertThat(count("running_ai_work")).isOne();
                    jdbc.update(
                            "UPDATE content.import_job SET updated_at = now() - interval '31 minutes'");
                    timeout.end();
                    ended.countDown();
                    return AiServer.ok(contract("test-parts").path("result"));
                });
        String id = start("learner", pasted());
        var failed = ended("learner", id, "FAILED");
        waitFor(ended);
        assertThat(failed.path("error").asString()).isEqualTo("TIMEOUT");
        assertThat(holds()).containsExactly("RELEASED");
        assertThat(count("running_ai_work")).isZero();
        job.run(UUID.fromString(id), false);
        assertThat(count("test")).isZero();
        assertThat(used()).isZero();
    }

    @Test
    void aFullShelfFailsTheImport() {
        answers.put(
                "test-parts",
                call -> {
                    addDrafts("learner", 100);
                    return AiServer.ok(contract("test-parts").path("result"));
                });
        String id = start("learner", pasted());
        assertThat(ended("learner", id, "FAILED").path("error").asString())
                .isEqualTo("TOO_MANY_DRAFTS");
        assertThat(holds()).containsExactly("RELEASED");
        assertThat(api.send("POST", IMPORTS + "/" + id + "/retry", "learner", "{}").error())
                .isEqualTo("TOO_MANY_DRAFTS");
    }

    @Test
    void startsAreLimited() {
        answers.put("test-outlines", call -> AiServer.ok(Map.of("parts", List.of())));
        for (int i = 0; i < 3; i++) ended("learner", start("learner", pasted()), "FAILED");
        assertThat(send("learner", pasted()).error()).isEqualTo("RATE_LIMITED");
        // The refused one left nothing, and only the last failed one is kept.
        assertThat(holds()).containsExactly("RELEASED", "RELEASED", "RELEASED");
        assertThat(count("import_job")).isOne();
        assertThat(count("running_ai_work")).isZero();
    }

    @Test
    void filesGoWithTheirDraft() throws IOException {
        int before = storedFiles().size();
        String id = start("learner", withFile("learner", "test.pdf"));
        String test = ended("learner", id, "COMPLETED").path("testId").asString();
        cleanup.run();
        assertThat(storedFiles()).hasSize(before + 1);
        assertThat(api.send("DELETE", TESTS + "/" + test, "learner", null).status()).isEqualTo(200);
        cleanup.run();
        assertThat(storedFiles()).hasSize(before);
        assertThat(count("import_file")).isZero();
    }

    @Test
    void filesGoAfterThirtyDaysAndTextWithThePublication() throws IOException {
        int before = storedFiles().size();
        String id = start("learner", withFile("learner", "test.pdf"));
        String test = ended("learner", id, "COMPLETED").path("testId").asString();
        jdbc.update("UPDATE content.import_file SET created_at = now() - interval '31 days'");
        cleanup.run();
        assertThat(storedFiles()).hasSize(before);
        var kept = source("learner", TESTS + "/" + test);
        assertThat(kept.at("/files/0/url").isNull()).isTrue();
        assertThat(kept.at("/files/0/pages/0/text").asString()).isNotEmpty();
        assertThat(kept.path("marks")).isNotEmpty();

        jdbc.update("UPDATE content.test SET status = 'PUBLISHED', published_at = now()");
        cleanup.run();
        var gone = source("learner", TESTS + "/" + test);
        assertThat(gone.at("/files/0/pages")).isEmpty();
        assertThat(gone.path("marks")).isEmpty();
    }
}
