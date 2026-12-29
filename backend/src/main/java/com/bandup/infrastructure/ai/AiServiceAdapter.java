package com.bandup.infrastructure.ai;

import com.bandup.common.request.RequestLogFilter;

import org.slf4j.MDC;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;

/**
 * Calls the internal AI service. A request id gives one answer: repeating it with the same input is
 * free and returns the stored result. Never call this inside a transaction.
 */
@Component
@EnableConfigurationProperties(AiServiceProperties.class)
public class AiServiceAdapter {
    private static final Duration COSTS_TIMEOUT = Duration.ofSeconds(15);
    private static final Duration FORGET_TIMEOUT = Duration.ofSeconds(60);
    private static final Duration LIST_TIMEOUT = Duration.ofSeconds(10);
    private static final Set<Integer> FINAL = Set.of(400, 409, 410, 422);

    /** Between two looks at a call that is still running. */
    private static final Duration PAUSE = Duration.ofSeconds(5);

    /** The model is "provider:name". */
    public record Answer<T>(String model, T result) {}

    /** What one feature cost in USD. A call of unknown cost counts at its maximum. */
    public record Cost(String feature, BigDecimal usd) {}

    /**
     * What one kind of work used on one Vietnamese day.
     *
     * @param unit TOKEN, SECOND or CHARACTER
     */
    public record Usage(
            LocalDate day,
            String feature,
            String provider,
            String model,
            String unit,
            long calls,
            long failed,
            BigDecimal cost,
            long inputQuantity,
            long outputQuantity) {}

    public record UserCost(UUID userId, long calls, BigDecimal cost) {}

    private record Request(UUID requestId, UUID userId, Object input) {}

    private final AiServiceProperties properties;
    private final ObjectMapper mapper;
    private final HttpClient http =
            HttpClient.newBuilder()
                    // Uvicorn does not speak HTTP/2.
                    .version(HttpClient.Version.HTTP_1_1)
                    .followRedirects(HttpClient.Redirect.NEVER)
                    .connectTimeout(Duration.ofSeconds(2))
                    .build();

    AiServiceAdapter(AiServiceProperties properties, ObjectMapper mapper) {
        this.properties = properties;
        this.mapper = mapper;
    }

    public boolean configured() {
        return !properties.url().isBlank() && !properties.serviceKey().isBlank();
    }

    /**
     * @param timeout longer than the service's own deadline for this work
     * @throws AiUnavailableException when a retry may help
     * @throws AiRefusedException when it cannot
     */
    public <T> Answer<T> post(
            String path,
            UUID requestId,
            UUID userId,
            Object input,
            Class<T> type,
            Duration timeout) {
        return call(
                timeout,
                client ->
                        client.post()
                                .uri(path)
                                .contentType(MediaType.APPLICATION_JSON)
                                .body(new Request(requestId, userId, input))
                                // The whole body first, so a lost connection is not taken for bad
                                // JSON.
                                .exchange((req, res) ->
                                        read(
                                                res.getStatusCode().value(),
                                                res.getBody().readAllBytes(),
                                                type)));
    }

    /**
     * Like {@link #post} for a job that may run twice: waits for the same call when an earlier run
     * left it behind.
     */
    public <T> Answer<T> postOrWait(
            String path,
            UUID requestId,
            UUID userId,
            Object input,
            Class<T> type,
            Duration timeout) {
        var end = Instant.now().plus(timeout);
        while (true) {
            try {
                return post(path, requestId, userId, input, type, timeout);
            } catch (AiUnavailableException e) {
                if (!"OPERATION_IN_PROGRESS".equals(e.getMessage()) || Instant.now().isAfter(end))
                    throw e;
            }
            try {
                Thread.sleep(PAUSE);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new AiUnavailableException("INTERRUPTED");
            }
        }
    }

    /**
     * The ledger of calls that started in this window, running ones included.
     *
     * @throws AiUnavailableException when the ledger cannot be read, whatever the reason
     */
    public List<Cost> costs(Instant from, Instant to) {
        return call(
                COSTS_TIMEOUT,
                client ->
                        client.get()
                                .uri("/internal/v1/costs?from={from}&to={to}", from, to)
                                .exchange((req, res) -> {
                                    int status = res.getStatusCode().value();
                                    byte[] body = res.getBody().readAllBytes();
                                    if (status != 200)
                                        throw new AiUnavailableException(code(status, body));
                                    return costs(body);
                                }));
    }

    /**
     * @param userId null for everybody
     * @throws AiUnavailableException when the ledger cannot be read
     */
    public List<Usage> usage(Instant from, Instant to, UUID userId) {
        return list(
                "/internal/v1/usage?from=%s&to=%s".formatted(from, to)
                        + (userId == null ? "" : "&userId=" + userId),
                Usage.class);
    }

    /** Who cost the most in that window. */
    public List<UserCost> topUsers(Instant from, Instant to, int limit) {
        return list(
                "/internal/v1/usage/users?from=%s&to=%s&limit=%d".formatted(from, to, limit),
                UserCost.class);
    }

    /**
     * Drops this person's stored answers and their id from the ledger. The costs stay.
     *
     * @throws AiUnavailableException when that is not confirmed; asking again is safe
     */
    public void forget(UUID userId) {
        call(
                FORGET_TIMEOUT,
                client ->
                        client.delete()
                                .uri("/internal/v1/users/{userId}", userId)
                                .exchange((req, res) -> {
                                    int status = res.getStatusCode().value();
                                    if (status != 204)
                                        throw new AiUnavailableException(
                                                code(status, res.getBody().readAllBytes()));
                                    return true;
                                }));
    }

    public boolean ready() {
        return call(
                LIST_TIMEOUT,
                client ->
                        client.get()
                                .uri("/readyz")
                                .exchange((req, res) -> res.getStatusCode().value() == 200));
    }

    /**
     * A list that costs nothing, such as the voices.
     *
     * @throws AiUnavailableException when it does not arrive, whatever the reason
     */
    public <T> List<T> list(String path, Class<T> type) {
        return call(
                LIST_TIMEOUT,
                client ->
                        client.get()
                                .uri(path)
                                .exchange((req, res) -> {
                                    int status = res.getStatusCode().value();
                                    byte[] body = res.getBody().readAllBytes();
                                    if (status != 200)
                                        throw new AiUnavailableException(code(status, body));
                                    var data = mapper.readTree(body).path("data");
                                    if (!data.isArray())
                                        throw new AiUnavailableException("MALFORMED_ANSWER");
                                    return data.valueStream()
                                            .map(item -> mapper.treeToValue(item, type))
                                            .toList();
                                }));
    }

    private List<Cost> costs(byte[] body) {
        var data = mapper.readTree(body).path("data");
        // An answer of another shape must not look like a day without costs.
        if (!data.isArray()) throw new AiUnavailableException("MALFORMED_ANSWER");
        return data.valueStream()
                .map(row -> {
                    if (!row.path("currency").asString("").equals("USD"))
                        throw new AiUnavailableException("MALFORMED_ANSWER");
                    return new Cost(
                            row.path("feature").asString(),
                            new BigDecimal(row.path("cost").asString()));
                })
                .toList();
    }

    private <T> T call(Duration timeout, Function<RestClient, T> call) {
        if (!configured()) throw new AiUnavailableException("NOT_CONFIGURED");
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(timeout);
        try {
            return call.apply(
                    RestClient.builder()
                            .baseUrl(properties.url())
                            .requestFactory(factory)
                            .defaultHeaders(headers -> {
                                headers.setBearerAuth(properties.serviceKey());
                                String id = MDC.get(RequestLogFilter.MDC_KEY);
                                if (id != null) headers.set(RequestLogFilter.HEADER, id);
                            })
                            .build());
        } catch (AiUnavailableException | AiRefusedException e) {
            throw e;
        } catch (RuntimeException e) {
            // The type only: a message could quote what was sent.
            throw new AiUnavailableException(e.getClass().getSimpleName());
        }
    }

    private <T> Answer<T> read(int status, byte[] body, Class<T> type) {
        if (FINAL.contains(status)) throw new AiRefusedException(code(status, body));
        if (status != 200) throw new AiUnavailableException(code(status, body));
        try {
            JsonNode data = mapper.readTree(body).path("data");
            String provider = data.path("provider").asString("");
            String model = data.path("model").asString("");
            T result = mapper.treeToValue(data.path("result"), type);
            if (provider.isBlank() || model.isBlank() || result == null)
                throw new AiRefusedException("MALFORMED_ANSWER");
            return new Answer<>(provider + ":" + model, result);
        } catch (JacksonException e) {
            throw new AiRefusedException("MALFORMED_ANSWER");
        }
    }

    private String code(int status, byte[] body) {
        try {
            String code = mapper.readTree(body).at("/error/code").asString("");
            if (code.matches("[A-Z][A-Z0-9_]{0,59}")) return code;
        } catch (JacksonException e) {
            // Not from the service itself, for example a proxy's page.
        }
        return "HTTP_" + status;
    }
}
