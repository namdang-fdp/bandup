package com.bandup;

import static org.assertj.core.api.Assertions.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.InstanceOfAssertFactories.STRING;

import com.bandup.database.PostgresTestBase;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import com.sun.net.httpserver.HttpServer;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class SessionTest {
    static HttpServer upstream;
    static final AtomicInteger calls = new AtomicInteger();
    static final String user = UUID.randomUUID().toString();
    static final String key = UUID.randomUUID().toString();

    @Value("${local.server.port}")
    int port;

    @Autowired JdbcTemplate jdbc;

    @DynamicPropertySource
    static void configure(DynamicPropertyRegistry r) throws Exception {
        PostgresTestBase.register(r);
        upstream = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        upstream.createContext(
                "/api/auth/get-session",
                ex -> {
                    var headers = ex.getRequestHeaders();
                    var cookie = headers.getFirst("Cookie");
                    if (!cookie.endsWith("=reader")) calls.incrementAndGet();
                    String json =
                            switch (cookie) {
                                case "bandup.session_token=reader" ->
                                        "{\"user\":{\"id\":\"reader\",\"emailVerified\":true,\"email\":\"reader@example.test\",\"name\":\"Reader\"},\"session\":{\"userId\":\"reader\",\"createdAt\":\"2026-01-01T00:00:00Z\",\"expiresAt\":\"2099-01-01T00:00:00Z\"},\"mfa\":false}";
                                case "bandup.session_token=valid" ->
                                        "{\"user\":{\"id\":\""
                                                + user
                                                + "\",\"emailVerified\":true,\"email\":\"demo@example.test\",\"name\":\"Demo\"},\"session\":{\"userId\":\""
                                                + user
                                                + "\",\"createdAt\":\"2026-01-01T00:00:00Z\",\"expiresAt\":\"2099-01-01T00:00:00Z\"},\"mfa\":false}";
                                // An auth service from before BAND-19 sends no mfa flag.
                                case "bandup.session_token=outdated" ->
                                        "{\"user\":{\"id\":\"x\",\"emailVerified\":true,\"email\":\"x@example.test\"},\"session\":{\"userId\":\"x\",\"createdAt\":\"2026-01-01T00:00:00Z\",\"expiresAt\":\"2099-01-01T00:00:00Z\"}}";
                                case "bandup.session_token=unverified" ->
                                        "{\"user\":{\"id\":\"y\",\"emailVerified\":false,\"email\":\"y@example.test\",\"name\":\"Y\"},\"session\":{\"userId\":\"y\",\"createdAt\":\"2026-01-01T00:00:00Z\",\"expiresAt\":\"2099-01-01T00:00:00Z\"},\"mfa\":false}";
                                case "bandup.session_token=invalid" -> "null";
                                default -> "{}";
                            };
                    if (!key.equals(headers.getFirst("X-Auth-Service"))
                            || headers.containsKey("X-Role")) json = "{}";
                    ex.getResponseHeaders().add("Set-Cookie", "bad=leak; Path=/");
                    ex.getResponseHeaders()
                            .add(
                                    "Set-Cookie",
                                    "bandup.session_token=wrong; Domain=example.org; Path=/; HttpOnly; SameSite=Lax");
                    ex.sendResponseHeaders(cookie.endsWith("down") ? 500 : 200, json.length());
                    try (var out = ex.getResponseBody()) {
                        out.write(json.getBytes());
                    }
                });
        upstream.start();
        r.add("AUTH_UPSTREAM_URL", () -> "http://127.0.0.1:" + upstream.getAddress().getPort());
        r.add("AUTH_SERVICE_KEY", () -> key);
    }

    @AfterAll
    static void stop() {
        upstream.stop(0);
    }

    HttpRequest request(String value) {
        return request(value, "/api/v1/auth/me");
    }

    HttpRequest request(String value, String path) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("X-Role", "ADMIN")
                .header("X-User-Id", "fake")
                .header("Cookie", "other=value; bandup.session_token=" + value)
                .build();
    }

    @Test
    void keepsTheCsrfTokenOfTheBrowserSession() throws Exception {
        var client = HttpClient.newHttpClient();
        var first = client.send(request("valid"), HttpResponse.BodyHandlers.discarding());
        assertThat(first.headers().allValues("Set-Cookie"))
                .singleElement(as(STRING))
                .startsWith("XSRF-TOKEN=")
                .doesNotContain("XSRF-TOKEN=;");
        // A second one would break every write that is on its way meanwhile.
        var later =
                HttpRequest.newBuilder(request("valid"), (k, v) -> !k.equalsIgnoreCase("cookie"))
                        .header("Cookie", "bandup.session_token=valid; XSRF-TOKEN=fixture")
                        .build();
        assertThat(
                        client.send(later, HttpResponse.BodyHandlers.discarding())
                                .headers()
                                .allValues("Set-Cookie"))
                .isEmpty();
    }

    @Test
    void verifiesEveryRequestAndNeverTrustsBrowserIdentity() throws Exception {
        var client = HttpClient.newHttpClient();
        var body = HttpResponse.BodyHandlers.ofString();
        var noCsrf =
                HttpRequest.newBuilder(request("valid"), (k, v) -> true)
                        .POST(HttpRequest.BodyPublishers.ofString("{}"))
                        .header("Origin", "http://localhost:3000")
                        .build();
        assertThat(client.send(noCsrf, body).statusCode()).isEqualTo(403);
        var crossSite =
                HttpRequest.newBuilder(request("valid"), (k, v) -> !k.equalsIgnoreCase("cookie"))
                        .header("Origin", "https://example.org")
                        .header("Cookie", "bandup.session_token=valid; XSRF-TOKEN=fixture")
                        .header("X-XSRF-TOKEN", "fixture")
                        .POST(HttpRequest.BodyPublishers.ofString("{}"))
                        .build();
        assertThat(client.send(crossSite, body).statusCode()).isEqualTo(403);
        assertThat(calls.get()).isZero();
        var a = client.sendAsync(request("valid"), body);
        var b = client.sendAsync(request("valid"), body);
        assertThat(a.get().statusCode()).isEqualTo(200);
        assertThat(a.get().body())
                .contains(
                        "\"displayName\":\"Demo\",\"permissions\":[\"blog:write\",\"content:write\"],\"adminAccess\":\"NONE\"")
                .doesNotContain(user, "fake", "example.test")
                .isEqualTo(b.get().body());
        assertThat(a.get().headers().allValues("Set-Cookie"))
                .noneMatch(v -> v.contains("wrong") || v.contains("leak"));
        assertThat(calls.get()).isEqualTo(2);
        // A session opens /api/v1 and nothing else.
        assertThat(client.send(request("valid", "/api/v1/unlisted"), body).statusCode())
                .isEqualTo(404);
        assertThat(client.send(request("invalid", "/api/v1/unlisted"), body).statusCode())
                .isEqualTo(401);
        for (String path : new String[] {"/api/v2/auth/me", "/api/unlisted", "/actuator/env"})
            assertThat(client.send(request("valid", path), body).statusCode())
                    .as(path)
                    .isIn(401, 403);
        assertThat(
                        jdbc.update(
                                "update identity.app_user set status='SUSPENDED' where auth_user_id=?",
                                user))
                .isEqualTo(1);
        assertThat(client.send(request("valid"), body).statusCode()).isEqualTo(403);
        jdbc.update("update identity.app_user set status='DELETED' where auth_user_id=?", user);
        assertThat(client.send(request("valid"), body).statusCode()).isEqualTo(403);
        assertThat(client.send(request("invalid"), body).statusCode()).isEqualTo(401);
        // Nothing opens without a confirmed email, Tom included.
        for (String path : new String[] {"/api/v1/auth/me", "/api/v1/town/visit"})
            assertThat(client.send(request("unverified", path), body).statusCode())
                    .as(path)
                    .isEqualTo(401);
        assertThat(client.send(request("down"), body).statusCode()).isEqualTo(503);
        assertThat(client.send(request("malformed"), body).statusCode()).isEqualTo(503);
        assertThat(client.send(request("outdated"), body).statusCode()).isEqualTo(503);
        assertThat(
                        client.send(
                                        HttpRequest.newBuilder(
                                                        request("valid"),
                                                        (k, v) -> !k.equalsIgnoreCase("cookie"))
                                                .build(),
                                        body)
                                .statusCode())
                .isEqualTo(401);
    }

    /** A new token on every read would refuse a write sent while a read is still answering. */
    @Test
    void readsKeepTheCsrfTokenOfTheBrowser() throws Exception {
        var client = HttpClient.newHttpClient();
        var body = HttpResponse.BodyHandlers.ofString();
        var first = client.send(request("reader"), body);
        assertThat(first.statusCode()).isEqualTo(200);
        assertThat(first.headers().allValues("Set-Cookie"))
                .filteredOn(v -> v.matches("XSRF-TOKEN=[^;]+;.*"))
                .hasSize(1);
        var next =
                client.send(
                        HttpRequest.newBuilder(
                                        request("reader"), (k, v) -> !k.equalsIgnoreCase("cookie"))
                                .header("Cookie", "bandup.session_token=reader; XSRF-TOKEN=fixture")
                                .build(),
                        body);
        assertThat(next.statusCode()).isEqualTo(200);
        assertThat(next.headers().allValues("Set-Cookie"))
                .noneMatch(v -> v.startsWith("XSRF-TOKEN"));
    }
}
