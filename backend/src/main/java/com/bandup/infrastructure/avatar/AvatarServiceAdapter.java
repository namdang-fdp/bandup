package com.bandup.infrastructure.avatar;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;

/**
 * Calls the service that runs Blender. It reads and writes only the two signed links it gets, so
 * running a conversion again is harmless. Never call this inside a transaction.
 */
@Component
@EnableConfigurationProperties(AvatarServiceProperties.class)
public class AvatarServiceAdapter {
    /** The service works on one file at a time and gives up after three minutes. */
    private static final Duration TIMEOUT = Duration.ofMinutes(7);

    private final AvatarServiceProperties properties;
    private final ObjectMapper mapper;
    private final HttpClient http =
            HttpClient.newBuilder()
                    // Uvicorn does not speak HTTP/2.
                    .version(HttpClient.Version.HTTP_1_1)
                    .followRedirects(HttpClient.Redirect.NEVER)
                    .connectTimeout(Duration.ofSeconds(2))
                    .build();

    AvatarServiceAdapter(AvatarServiceProperties properties, ObjectMapper mapper) {
        this.properties = properties;
        this.mapper = mapper;
    }

    public boolean configured() {
        return !properties.url().isBlank() && !properties.serviceKey().isBlank();
    }

    /**
     * Turns an Avaturn export into a VRM file.
     *
     * @param source signed for the internal host, to read
     * @param target signed for the internal host, to write
     * @return the size of the result in bytes
     * @throws AvatarUnavailableException when a retry may help
     * @throws AvatarRefusedException when it cannot
     */
    public long convert(UUID id, String name, String source, String target) {
        return make(
                "/internal/v1/conversions",
                Map.of("id", id, "name", name, "source", source, "target", target));
    }

    /** Takes a picture of a face that was converted before. Links and errors as above. */
    public long portrait(UUID id, String source, String target) {
        return make("/internal/v1/portraits", Map.of("id", id, "source", source, "target", target));
    }

    public boolean ready() {
        var request =
                HttpRequest.newBuilder(URI.create(properties.url() + "/readyz"))
                        .timeout(Duration.ofSeconds(5))
                        .build();
        try {
            return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode() == 200;
        } catch (IOException e) {
            return false;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    private long make(String path, Map<String, ?> order) {
        if (!configured()) throw new AvatarUnavailableException("NOT_CONFIGURED");
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(TIMEOUT);
        try {
            return RestClient.builder()
                    .baseUrl(properties.url())
                    .requestFactory(factory)
                    .defaultHeaders(headers -> headers.setBearerAuth(properties.serviceKey()))
                    .build()
                    .post()
                    .uri(path)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(order)
                    .exchange((req, res) ->
                            read(res.getStatusCode().value(), res.getBody().readAllBytes()));
        } catch (AvatarUnavailableException | AvatarRefusedException e) {
            throw e;
        } catch (RuntimeException e) {
            // The type only: a message could quote a signed link.
            throw new AvatarUnavailableException(e.getClass().getSimpleName());
        }
    }

    private long read(int status, byte[] body) {
        JsonNode json;
        try {
            json = mapper.readTree(body);
        } catch (JacksonException e) {
            throw new AvatarUnavailableException("HTTP_" + status);
        }
        String code = json.at("/error/code").asString("");
        if (!code.matches("[A-Z][A-Z0-9_]{0,59}")) code = "HTTP_" + status;
        if (status == 422) throw new AvatarRefusedException(code);
        long bytes = json.at("/data/bytes").asLong(0);
        if (status != 200 || bytes < 1) throw new AvatarUnavailableException(code);
        return bytes;
    }
}
