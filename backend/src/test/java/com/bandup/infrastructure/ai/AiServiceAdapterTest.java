package com.bandup.infrastructure.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.infrastructure.ai.AiServer.Reply;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

class AiServiceAdapterTest {
    static final AiServer AI = new AiServer();

    record Echo(String text) {}

    final AiServiceAdapter adapter = adapter(AI.url(), AiServer.KEY);
    final UUID request = UUID.randomUUID();
    final UUID user = UUID.randomUUID();

    static AiServiceAdapter adapter(String url, String key) {
        return new AiServiceAdapter(new AiServiceProperties(url, key), JsonMapper.shared());
    }

    @BeforeEach
    void reset() {
        AI.reset();
    }

    @AfterAll
    static void stop() {
        AI.stop();
    }

    private AiServiceAdapter.Answer<Echo> post(AiServiceAdapter adapter, Duration timeout) {
        return adapter.post(
                "/internal/v1/echo",
                request,
                user,
                Map.of("text", "private essay"),
                Echo.class,
                timeout);
    }

    private void expect(Class<? extends RuntimeException> type, String code) {
        assertThatThrownBy(() -> post(adapter, Duration.ofSeconds(5)))
                .isExactlyInstanceOf(type)
                .hasMessage(code)
                .hasNoCause();
    }

    @Test
    void sendsTheKeyAndReadsTheEnvelope() {
        AI.answer = call -> AiServer.ok(Map.of("text", "Xin chào", "later", 1));
        var answer = post(adapter, Duration.ofSeconds(5));
        assertThat(answer.model()).isEqualTo("foundry:gpt-5.4-mini");
        assertThat(answer.result()).isEqualTo(new Echo("Xin chào"));
        assertThat(AI.calls).hasSize(1);
        var call = AI.calls.getFirst();
        assertThat(call.path()).isEqualTo("/internal/v1/echo");
        assertThat(call.authorization()).isEqualTo("Bearer " + AiServer.KEY);
        assertThat(call.body().path("requestId").asString()).isEqualTo(request.toString());
        assertThat(call.body().path("userId").asString()).isEqualTo(user.toString());
        assertThat(call.body().at("/input/text").asString()).isEqualTo("private essay");
    }

    @ParameterizedTest
    @ValueSource(ints = {401, 404, 429, 500, 502, 503})
    void mayTryAgain(int status) {
        AI.answer = call -> AiServer.error(status, "SOME_CODE");
        expect(AiUnavailableException.class, "SOME_CODE");
        AI.answer = call -> new Reply(status, "<html>private essay</html>");
        expect(AiUnavailableException.class, "HTTP_" + status);
    }

    @ParameterizedTest
    @ValueSource(ints = {400, 409, 410, 422})
    void mustStop(int status) {
        AI.answer = call -> AiServer.error(status, "AI_FAILED");
        expect(AiRefusedException.class, "AI_FAILED");
        AI.answer = call -> AiServer.error(status, "private essay");
        expect(AiRefusedException.class, "HTTP_" + status);
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "",
                "private essay",
                "[]",
                "{\"success\":true}",
                "{\"data\":{\"provider\":\"p\",\"model\":\"m\",\"result\":null}}",
                "{\"data\":{\"provider\":\"p\",\"model\":\"m\",\"result\":[1]}}",
                "{\"data\":{\"result\":{\"text\":\"x\"}}}"
            })
    void refusesAMalformedAnswer(String body) {
        AI.answer = call -> new Reply(200, body);
        expect(AiRefusedException.class, "MALFORMED_ANSWER");
    }

    @Test
    void noConnectionAndSlowAnswersMayTryAgain() {
        var closed = new AiServer();
        String url = closed.url();
        closed.stop();
        assertThatThrownBy(() -> post(adapter(url, AiServer.KEY), Duration.ofSeconds(5)))
                .isExactlyInstanceOf(AiUnavailableException.class)
                .hasNoCause();
        AI.answer =
                call -> {
                    try {
                        Thread.sleep(1500);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                    return AiServer.ok(Map.of("text", "late"));
                };
        assertThatThrownBy(() -> post(adapter, Duration.ofMillis(300)))
                .isExactlyInstanceOf(AiUnavailableException.class)
                .hasNoCause();
    }

    @Test
    void isOffWithoutAUrlOrKey() {
        assertThat(adapter.configured()).isTrue();
        for (var off : new AiServiceAdapter[] {adapter("", AiServer.KEY), adapter(AI.url(), " ")}) {
            assertThat(off.configured()).isFalse();
            assertThatThrownBy(() -> post(off, Duration.ofSeconds(1)))
                    .isExactlyInstanceOf(AiUnavailableException.class);
        }
        assertThat(AI.calls).isEmpty();
    }

    @Test
    void readsCostsOrSaysThatItCannot() {
        var to = Instant.parse("2026-12-26T05:00:00Z");
        AI.answer =
                call ->
                        new Reply(
                                200,
                                "{\"success\":true,\"data\":[{\"feature\":\"test-import-part\",\"provider\":\"foundry\",\"model\":\"m\",\"currency\":\"USD\",\"calls\":2,\"cost\":\"0.01230000\",\"unconfirmedCost\":\"0.01\"}]}");
        // The cost holds the unconfirmed part already.
        assertThat(adapter.costs(to.minusSeconds(60), to))
                .containsExactly(
                        new AiServiceAdapter.Cost(
                                "test-import-part", new BigDecimal("0.01230000")));
        assertThat(AI.calls.getFirst().path()).isEqualTo("/internal/v1/costs");
        assertThat(AI.calls.getFirst().authorization()).isEqualTo("Bearer " + AiServer.KEY);

        for (var reply :
                List.of(
                        AiServer.error(422, "INVALID_REQUEST"),
                        new Reply(200, "{\"data\":{}}"),
                        new Reply(200, "[]"),
                        new Reply(200, "{\"data\":[{\"currency\":\"USD\"}]}"),
                        new Reply(
                                200,
                                "{\"data\":[{\"feature\":\"f\",\"currency\":\"VND\",\"cost\":\"1\"}]}"))) {
            AI.answer = call -> reply;
            assertThatThrownBy(() -> adapter.costs(to.minusSeconds(60), to))
                    .isExactlyInstanceOf(AiUnavailableException.class);
        }
    }
}
