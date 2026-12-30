package com.bandup.modules.town;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient;
import com.bandup.ApiClient.Reply;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.modules.control.service.impl.FeatureServiceImpl;
import com.bandup.modules.control.service.impl.SettingServiceImpl;
import com.bandup.modules.town.policy.VisitPolicy;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.LockSupport;
import java.util.function.Function;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ExtendWith(OutputCaptureExtension.class)
class TownTest {
    private static final AiServer AI = new AiServer();
    private static final JsonMapper JSON = JsonMapper.shared();
    private static final String LINE = "canary-of-a-learner";

    @Value("${local.server.port}")
    int port;

    @MockitoBean BetterAuthAdapter auth;
    @Autowired JdbcTemplate jdbc;
    @Autowired ConfigurableApplicationContext context;
    ApiClient api;

    /** Everybody is new, so that no test meets the rate limit of another one. */
    String learner;

    /** What the ledger answers, and what ai-service does with a line. */
    volatile AiServer.Reply costs;

    volatile Function<AiServer.Call, AiServer.Reply> tom;

    @DynamicPropertySource
    static void configure(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "town");
        registry.add("bandup.ai.url", AI::url);
        registry.add("bandup.ai.service-key", () -> AiServer.KEY);
    }

    @AfterAll
    static void stop() {
        AI.stop();
    }

    @BeforeEach
    void start() {
        AI.reset();
        costs = ledger("town-talk", "0.10");
        tom = call -> answer("result");
        AI.answer = call -> call.path().endsWith("/costs") ? costs : tom.apply(call);
        api = new ApiClient(port);
        learner = "learner-" + UUID.randomUUID();
        when(auth.verify(anyString()))
                .thenAnswer(call -> {
                    String id = call.getArgument(0);
                    return new BetterAuthAdapter.Result(
                            id, id, id + "@example.test", Instant.now(), true, null);
                });
        jdbc.update("DELETE FROM town.visit");
        jdbc.update("DELETE FROM control.feature_person");
        jdbc.update("UPDATE control.feature SET level = 'EVERYONE'");
        jdbc.update("UPDATE control.setting SET amount = 1 WHERE code = 'TOM_DAY_USD'");
    }

    private static JsonNode contract() {
        try {
            return JSON.readTree(
                    Files.readString(Path.of("../ai-service/tests/contract/town-turns.json")));
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static AiServer.Reply answer(String field) {
        return AiServer.ok(contract().path(field));
    }

    private static AiServer.Reply ledger(String feature, String usd) {
        return new AiServer.Reply(
                200,
                "{\"success\":true,\"data\":[{\"feature\":\"%s\",\"currency\":\"USD\",\"cost\":\"%s\"}]}"
                        .formatted(feature, usd));
    }

    private static ObjectNode line(UUID request, String field) {
        return ((ObjectNode) contract().path(field).deepCopy())
                .put("requestId", request.toString());
    }

    private Reply send(String user, JsonNode body) {
        return api.send("POST", "/town/turns", user, body.toString());
    }

    private Reply say(UUID request) {
        return send(learner, line(request, "input"));
    }

    private void saidWell(int linesLeft) {
        var reply = say(UUID.randomUUID());
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        assertThat(reply.data().path("linesLeft").asInt(-1)).isEqualTo(linesLeft);
    }

    /** As if so many lines were said before, today or so many days ago. */
    private void said(int lines, int daysAgo) {
        say(UUID.randomUUID());
        jdbc.update(
                "UPDATE town.visit SET day = ?, request_ids ="
                        + " ARRAY(SELECT gen_random_uuid() FROM generate_series(1, ?))",
                VisitPolicy.day(Instant.now()).minusDays(daysAgo),
                lines);
        AI.calls.clear();
    }

    private void visitIs(String absence, int linesLeft) {
        var reply = api.send("GET", "/town/visit", learner, null);
        assertThat(reply.status()).isEqualTo(200);
        assertThat(reply.data().path("absence").asString(null)).isEqualTo(absence);
        assertThat(reply.data().path("linesLeft").asInt(-1)).isEqualTo(linesLeft);
    }

    private long turns() {
        return AI.calls.stream().filter(call -> call.path().endsWith("/town-turns")).count();
    }

    private void level(String feature, String level) {
        jdbc.update("UPDATE control.feature SET level = ? WHERE code = ?", level, feature);
    }

    /** One held during the call is there every time; those of other requests come and go. */
    private int heldTransactions() {
        int fewest = Integer.MAX_VALUE;
        for (int i = 0; i < 10; i++) {
            fewest =
                    Math.min(
                            fewest,
                            jdbc.queryForObject(
                                    "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND state LIKE 'idle in transaction%'",
                                    Integer.class));
            LockSupport.parkNanos(Duration.ofMillis(25).toNanos());
        }
        return fewest;
    }

    @Test
    void tomAnswersALine() {
        List<Integer> held = new ArrayList<>();
        tom =
                call -> {
                    held.add(heldTransactions());
                    return answer("result");
                };
        visitIs(null, 12);
        var request = UUID.randomUUID();
        var reply = say(request);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        var agreed = contract();
        assertThat(reply.data())
                .isEqualTo(((ObjectNode) agreed.path("result")).deepCopy().put("linesLeft", 11));
        assertThat(held).containsExactly(0);
        visitIs(null, 11);

        var call =
                AI.calls.stream()
                        .filter(one -> one.path().equals(agreed.path("path").asString()))
                        .findFirst()
                        .orElseThrow();
        assertThat(call.body().path("requestId").asString()).isEqualTo(request.toString());
        assertThat(call.body().path("input")).isEqualTo(agreed.path("input"));
    }

    @Test
    void neitherSoundNorWordsAreKept(CapturedOutput output) {
        var sound = new byte[VisitPolicy.AUDIO_BYTES];
        sound[7] = 9;
        String encoded = Base64.getEncoder().encodeToString(sound);
        var result = ((ObjectNode) contract().path("result")).deepCopy().put("heard", LINE);
        tom = call -> AiServer.ok(result);
        var spoken = line(UUID.randomUUID(), "spoken").put("audio", encoded);
        assertThat(send(learner, spoken).data().path("heard").asString()).isEqualTo(LINE);
        assertThat(AI.calls.getLast().body().at("/input/audio").asString()).isEqualTo(encoded);
        assertThat(AI.calls.getLast().body().at("/input/text").isNull()).isTrue();

        tom = call -> AiServer.error(503, "AI_UNAVAILABLE");
        send(learner, line(UUID.randomUUID(), "input").put("text", LINE));
        send(learner, line(UUID.randomUUID(), "input").put("text", LINE).put("step", "NOWHERE"));
        assertThat(output.getAll()).doesNotContain(LINE, encoded.substring(0, 40));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT row_to_json(v)::text FROM town.visit v", String.class))
                .doesNotContain(LINE);
    }

    @Test
    void silenceIsNoLine() {
        tom = call -> answer("silence");
        var reply = say(UUID.randomUUID());
        assertThat(reply.data().path("heard").asString("?")).isEmpty();
        assertThat(reply.data().path("say").asString()).startsWith("Sorry");
        assertThat(reply.data().path("linesLeft").asInt()).isEqualTo(12);
        said(12 - 1, 0);
        assertThat(say(UUID.randomUUID()).data().path("linesLeft").asInt()).isEqualTo(1);
        visitIs(null, 1);
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "{\"requestId\":null}",
                "{\"step\":\"ORDER\"}",
                "{\"step\":null}",
                "{\"drink\":\"BEER\"}",
                "{\"doubt\":\"PRICE\"}",
                "{\"text\":null}",
                "{\"text\":\" \"}",
                "{\"audio\":\"AQA=\"}",
                "{\"text\":null,\"audio\":\"\"}",
                "{\"text\":null,\"audio\":\"AQID\"}",
                "{\"text\":null,\"audio\":\"not base64!\"}",
                "{\"recent\":null}",
                "{\"recent\":[null]}",
                "{\"recent\":[{\"speaker\":\"SYSTEM\",\"text\":\"Hi\"}]}",
                "{\"recent\":[{\"speaker\":\"TOM\",\"text\":\"\"}]}"
            })
    void refusesOtherRequestsForFree(String changes) {
        var body = line(UUID.randomUUID(), "input");
        body.setAll((ObjectNode) JSON.readTree(changes));
        assertThat(send(learner, body).status()).isEqualTo(400);
        assertThat(AI.calls).isEmpty();
        visitIs(null, 12);
    }

    @Test
    void refusesWhatIsTooLong() {
        var input = contract().path("input");
        var typed = line(UUID.randomUUID(), "input");
        assertThat(send(learner, typed.deepCopy().put("text", "x".repeat(301))).status())
                .isEqualTo(400);
        var recent = typed.deepCopy();
        for (int i = 0; i < 5; i++) recent.withArray("recent").add(input.at("/recent/0"));
        assertThat(send(learner, recent).status()).isEqualTo(400);
        var sound = new byte[VisitPolicy.AUDIO_BYTES + 2];
        var spoken = line(UUID.randomUUID(), "spoken");
        spoken.put("audio", Base64.getEncoder().encodeToString(sound));
        assertThat(send(learner, spoken).status()).isEqualTo(400);
        assertThat(AI.calls).isEmpty();
    }

    @Test
    void onlyWhoIsSignedInTalks() {
        assertThat(send(null, line(UUID.randomUUID(), "input")).status()).isEqualTo(401);
        assertThat(api.send("GET", "/town/visit", null, null).status()).isEqualTo(401);
        assertThat(AI.calls).isEmpty();
    }

    @Test
    void twoRequestsForTheLastLine() throws Exception {
        said(11, 0);
        var both = new CountDownLatch(2);
        // Both have to look at the ledger before either goes on, so both see a free line.
        AI.answer =
                call -> {
                    if (!call.path().endsWith("/costs")) return answer("result");
                    both.countDown();
                    try {
                        both.await(5, TimeUnit.SECONDS);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                    return costs;
                };
        var first = CompletableFuture.supplyAsync(() -> say(UUID.randomUUID()));
        var second = CompletableFuture.supplyAsync(() -> say(UUID.randomUUID()));
        var replies = List.of(first.get(), second.get());
        assertThat(both.getCount()).isZero();
        assertThat(replies).extracting(Reply::status).containsExactlyInAnyOrder(200, 409);
        assertThat(replies).extracting(Reply::error).contains("TOM_VISIT_USED");
        assertThat(turns()).isEqualTo(1);
        visitIs("TOM_VISIT_USED", 0);
        assertThat(say(UUID.randomUUID()).error()).isEqualTo("TOM_VISIT_USED");
    }

    @Test
    void theSameRequestCountsOnce() {
        said(11, 0);
        var request = UUID.randomUUID();
        var first = say(request);
        costs = ledger("town-talk", "5");
        var again = say(request);
        assertThat(again.status()).as("even when nothing is left").isEqualTo(200);
        assertThat(again.data()).isEqualTo(first.data());
        assertThat(turns()).isEqualTo(2);
        assertThat(AI.calls.getLast().body().path("requestId").asString())
                .isEqualTo(request.toString());

        // Sent again after midnight.
        jdbc.update("UPDATE town.visit SET day = day - 1");
        costs = ledger("town-talk", "0");
        assertThat(say(request).status()).isEqualTo(200);
        visitIs(null, 12);
    }

    @Test
    void whenTheFirstLineFailsTheVisitIsStillThere() {
        var request = UUID.randomUUID();
        for (var failure :
                List.of(
                        AiServer.error(503, "AI_UNAVAILABLE"),
                        AiServer.error(422, "AI_FAILED"),
                        AiServer.ok(JSON.readTree("{\"suggested\":\"BEER\"}")))) {
            tom = call -> failure;
            var reply = say(request);
            assertThat(reply.status()).isEqualTo(503);
            assertThat(reply.error()).isEqualTo("TOM_BUSY");
            visitIs(null, 12);
        }
        tom = call -> answer("result");
        assertThat(say(request).data().path("linesLeft").asInt()).isEqualTo(11);
    }

    @Test
    void aLaterLineThatFailsIsCountedOnce() {
        saidWell(11);
        tom = call -> AiServer.error(503, "AI_UNAVAILABLE");
        var request = UUID.randomUUID();
        assertThat(say(request).error()).isEqualTo("TOM_BUSY");
        visitIs(null, 10);
        tom = call -> answer("result");
        assertThat(say(request).data().path("linesLeft").asInt()).isEqualTo(10);
    }

    @Test
    void aRepeatedFirstLineThatFailsGivesNothingBack() {
        var request = UUID.randomUUID();
        say(request);
        tom = call -> AiServer.error(503, "OPERATION_IN_PROGRESS");
        assertThat(say(request).error()).isEqualTo("TOM_BUSY");
        visitIs(null, 11);
    }

    @Test
    void aNewDayInVietnamIsANewVisit() {
        said(12, 0);
        visitIs("TOM_VISIT_USED", 0);
        said(12, 1);
        visitIs(null, 12);
        saidWell(11);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM town.visit", Long.class)).isEqualTo(2);
    }

    @ParameterizedTest
    @CsvSource({
        "2026-12-30T16:59:59Z, 2026-12-30, 2026-12-29T17:00:00Z",
        "2026-12-30T17:00:00Z, 2026-12-31, 2026-12-30T17:00:00Z"
    })
    void theDayChangesAtMidnightInVietnam(Instant now, String day, Instant start) {
        assertThat(VisitPolicy.day(now)).hasToString(day);
        assertThat(VisitPolicy.start(VisitPolicy.day(now))).isEqualTo(start);
    }

    @Test
    void allVisitsOfADayShareOneLimit() {
        costs = ledger("town-talk", "0.99999999");
        saidWell(11);
        costs = ledger("town-talk", "1.00");
        visitIs("TOM_DAY_SPENT", 11);
        assertThat(say(UUID.randomUUID()).error()).isEqualTo("TOM_DAY_SPENT");
        assertThat(turns()).isEqualTo(1);
        // Another feature of the town counts too, the rest of the site does not.
        costs = ledger("town-memory", "1.00");
        visitIs("TOM_DAY_SPENT", 11);
        costs = ledger("writing-grading", "50");
        saidWell(10);
        costs = ledger("town-talk", "1.00");
        jdbc.update("UPDATE control.setting SET amount = 2 WHERE code = 'TOM_DAY_USD'");
        saidWell(9);
    }

    @Test
    void withoutTheLedgerNobodyTalks() {
        for (var unreadable :
                List.of(
                        AiServer.error(503, "LEDGER_UNAVAILABLE"),
                        new AiServer.Reply(200, "{\"success\":true}"))) {
            costs = unreadable;
            visitIs("TOM_AI_OFF", 12);
            assertThat(say(UUID.randomUUID()).error()).isEqualTo("TOM_AI_OFF");
        }
        assertThat(turns()).isZero();
        costs = ledger("town-talk", "0");
        visitIs(null, 12);
    }

    @Test
    void theSwitchIsOffUntilAnAdministratorOpensIt() {
        jdbc.update("DELETE FROM control.feature WHERE code = 'TOM'");
        jdbc.update("DELETE FROM control.setting WHERE code = 'TOM_DAY_USD'");
        context.getBean(FeatureServiceImpl.class).seed();
        context.getBean(SettingServiceImpl.class).seed();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT amount = 1 FROM control.setting WHERE code = 'TOM_DAY_USD'",
                                Boolean.class))
                .isTrue();
        visitIs("TOM_OFF", 12);
        assertThat(say(UUID.randomUUID()).error()).isEqualTo("TOM_OFF");
        assertThat(AI.calls).isEmpty();
    }

    @Test
    void opensForChosenPeople() {
        level("TOM", "CHOSEN");
        assertThat(say(UUID.randomUUID()).error()).isEqualTo("TOM_OFF");
        jdbc.update(
                "INSERT INTO control.feature_person (id, feature_code, user_id, created_by, created_at, updated_at)"
                        + " SELECT gen_random_uuid(), 'TOM', id, id, now(), now() FROM identity.app_user WHERE auth_user_id = ?",
                learner);
        saidWell(11);
        assertThat(send("somebody-else", line(UUID.randomUUID(), "input")).error())
                .isEqualTo("TOM_OFF");
    }

    @Test
    void withoutAiThereIsNoTom() {
        level("AI", "OFF");
        visitIs("TOM_AI_OFF", 12);
        assertThat(say(UUID.randomUUID()).error()).isEqualTo("TOM_AI_OFF");
        assertThat(AI.calls).isEmpty();
    }

    @Test
    void linesThatNobodyHearsHaveALimitToo() {
        tom = call -> answer("silence");
        int allowed = 0;
        var last = say(UUID.randomUUID());
        // Tokens come back steadily, so a slow run may get a few more than 15.
        while (last.status() == 200 && ++allowed < 50) last = say(UUID.randomUUID());
        assertThat(allowed).isBetween(15, 49);
        assertThat(last.status()).isEqualTo(429);
        assertThat(last.body().at("/error/details/retryAfterSeconds").asInt()).isPositive();
        visitIs(null, 12);
    }
}
