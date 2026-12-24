package com.bandup.infrastructure.ai;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Set;
import java.util.UUID;

/**
 * Calls the internal AI service. A request id gives one answer: repeating it with the same input is
 * free and returns the stored result. Never call this inside a transaction.
 */
@Component
@EnableConfigurationProperties(AiServiceProperties.class)
public class AiServiceAdapter {
    private static final Set<Integer> FINAL = Set.of(400, 409, 410, 422);

    /** The model is "provider:name". */
    public record Answer<T>(String model, T result) {}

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
        if (!configured()) throw new AiUnavailableException("NOT_CONFIGURED");
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(timeout);
        try {
            return RestClient.builder()
                    .baseUrl(properties.url())
                    .requestFactory(factory)
                    .build()
                    .post()
                    .uri(path)
                    .headers(headers -> headers.setBearerAuth(properties.serviceKey()))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(new Request(requestId, userId, input))
                    // The whole body first, so a lost connection is not taken for bad JSON.
                    .exchange((req, res) ->
                            read(res.getStatusCode().value(), res.getBody().readAllBytes(), type));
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
