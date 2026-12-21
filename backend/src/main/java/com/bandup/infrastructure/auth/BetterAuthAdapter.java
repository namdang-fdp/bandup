package com.bandup.infrastructure.auth;

import com.bandup.common.security.SessionVerifier;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import tools.jackson.databind.ObjectMapper;

import java.net.http.HttpClient;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

@Component
public class BetterAuthAdapter implements SessionVerifier {
    private final RestClient client;
    private final ObjectMapper mapper;
    private final boolean secure;
    private final String key;

    public BetterAuthAdapter(
            ObjectMapper mapper,
            @Value("${AUTH_UPSTREAM_URL:http://localhost:3001}") String upstream,
            @Value("${AUTH_SERVICE_KEY:}") String key,
            @Value("${APP_URL:http://localhost:3000}") String origin) {
        this.mapper = mapper;
        this.key = key;
        this.secure = origin.startsWith("https://");
        var http =
                HttpClient.newBuilder()
                        .followRedirects(HttpClient.Redirect.NEVER)
                        .connectTimeout(Duration.ofSeconds(2))
                        .build();
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(3));
        this.client = RestClient.builder().baseUrl(upstream).requestFactory(factory).build();
    }

    @Override
    public String cookieName() {
        return (secure ? "__Secure-" : "") + "bandup.session_token";
    }

    @Override
    public Result verify(String value) {
        if (key.isBlank()) throw new IllegalStateException();
        return client.get()
                .uri("/api/auth/get-session?disableCookieCache=true")
                .header("X-Auth-Service", key)
                .header(HttpHeaders.COOKIE, cookieName() + "=" + value)
                .exchange((req, res) -> {
                    if (res.getStatusCode().value() != 200) throw new IllegalStateException();
                    var json = mapper.readTree(res.getBody());
                    String cookie =
                            res.getHeaders().getOrEmpty(HttpHeaders.SET_COOKIE).stream()
                                    .filter(this::safe)
                                    .findFirst()
                                    .orElse(null);
                    if (json.isNull()) return new Result(null, null, cookie);
                    var user = json.path("user");
                    var session = json.path("session");
                    String id = user.path("id").asString("");
                    if (!user.path("id").isString()
                            || id.isBlank()
                            || !id.equals(session.path("userId").asString(""))
                            || !user.path("emailVerified").isBoolean())
                        throw new IllegalStateException();
                    if (!Instant.parse(session.path("expiresAt").asString()).isAfter(Instant.now())
                            || !user.path("emailVerified").asBoolean())
                        return new Result(null, null, null);
                    return new Result(id, user.path("name").asString(""), cookie);
                });
    }

    private boolean safe(String header) {
        if (!header.startsWith(cookieName() + "=")) return false;
        var parts = header.toLowerCase(Locale.ROOT).split(";\\s*");
        var attributes = Arrays.asList(parts).subList(1, parts.length);
        return parts[0].matches("[a-z._-]+=[a-z0-9%._~+/=-]*")
                && attributes.containsAll(List.of("httponly", "path=/", "samesite=lax"))
                && (!secure || attributes.contains("secure"))
                && attributes.stream()
                        .allMatch(a ->
                                a.matches(
                                        "httponly|path=/|samesite=lax|secure|max-age=-?[0-9]+|expires=[a-z0-9, :_-]+"));
    }
}
