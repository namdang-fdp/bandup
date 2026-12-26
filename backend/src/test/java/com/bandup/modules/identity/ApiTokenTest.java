package com.bandup.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient;
import com.bandup.common.security.TokenAuthenticator;
import com.bandup.modules.content.catalog.CatalogApiTestBase;
import com.bandup.modules.identity.api.IdentityApi;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.databind.JsonNode;

import java.io.IOException;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * Tokens of machines. No route lives at {@code /intake/unlisted}, so 404 there means that the token
 * was accepted.
 */
@ExtendWith(OutputCaptureExtension.class)
class ApiTokenTest extends CatalogApiTestBase {
    @Autowired TokenAuthenticator tokens;
    @Autowired TransactionTemplate transaction;

    private static final String TOKENS = "/account/tokens";
    private static final String OPEN = "/intake/unlisted";

    @Value("${local.server.port}")
    int port;

    @Autowired IdentityApi identity;

    private JsonNode create(String user, String body) {
        var reply = api.send("POST", TOKENS, user, body);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return reply.data();
    }

    private String token(String user) {
        return create(user, "{\"name\":\"script\"}").path("token").asString();
    }

    private String bulkToken() {
        grant("admin", "ADMIN");
        return create("admin", "{\"name\":\"pipeline\",\"bulk\":true}").path("token").asString();
    }

    /** Sends only the headers, so a length can be claimed without its bytes. */
    private String raw(String method, String path, String token, String... headers)
            throws IOException {
        try (var socket = new Socket("127.0.0.1", port)) {
            socket.setSoTimeout(10_000);
            var request =
                    new StringBuilder(
                                    method + " /api/v1" + path + " HTTP/1.1\r\nHost: localhost\r\n")
                            .append("Authorization: Bearer " + token + "\r\n")
                            .append("Connection: close\r\n");
            for (String header : headers) request.append(header).append("\r\n");
            socket.getOutputStream()
                    .write(request.append("\r\n").toString().getBytes(StandardCharsets.UTF_8));
            byte[] status = socket.getInputStream().readNBytes("HTTP/1.1 200".length());
            return new String(status, StandardCharsets.UTF_8).substring("HTTP/1.1 ".length());
        }
    }

    private String get(String path, String token) throws IOException {
        return raw("GET", path, token);
    }

    @Test
    void opensOnlyIntakeRoutes() throws Exception {
        String token = token("learner");
        assertThat(get(OPEN, token)).isEqualTo("404");
        assertThat(raw("POST", OPEN, token, "Content-Length: 0")).isEqualTo("404");
        for (String path :
                new String[] {
                    "/auth/me",
                    TESTS,
                    TOKENS,
                    "/admin/intake/packages",
                    "/intakes",
                    "/billing/plans"
                }) {
            assertThat(get(path, token)).as("GET " + path).isEqualTo("401");
            assertThat(raw("POST", path, token, "Content-Length: 0"))
                    .as("POST " + path)
                    .isEqualTo("401");
        }
        assertThat(raw("DELETE", TOKENS + "/" + UUID.randomUUID(), token)).isEqualTo("401");
    }

    @Test
    void ignoresTheCookieBesideAToken() throws Exception {
        String cookie = "Cookie: bandup.session_token=learner; XSRF-TOKEN=fixture";
        String good = token("learner");
        assertThat(raw("GET", OPEN, "bup_" + "x".repeat(43), cookie)).isEqualTo("401");
        assertThat(raw("GET", OPEN, "", cookie)).isEqualTo("401");
        assertThat(raw("GET", "/auth/me", good, cookie)).isEqualTo("401");
        assertThat(
                        raw(
                                "POST",
                                TOKENS,
                                good,
                                cookie,
                                "Origin: " + ApiClient.ORIGIN,
                                "X-XSRF-TOKEN: fixture",
                                "Content-Length: 0"))
                .isEqualTo("401");
    }

    @Test
    void needsNoOriginOrCsrf() throws Exception {
        assertThat(raw("POST", OPEN, token("learner"), "Content-Length: 0")).isEqualTo("404");
        // A session still needs both there.
        assertThat(api.send("POST", OPEN, "learner", "{}", ApiClient.ORIGIN, null).status())
                .isEqualTo(403);
        assertThat(
                        api.send("POST", OPEN, "learner", "{}", "https://example.org", "fixture")
                                .status())
                .isEqualTo(403);
    }

    @Test
    void stopsWhenRevoked() throws Exception {
        var made = create("learner", "{\"name\":\"script\"}");
        String token = made.path("token").asString();
        String id = made.at("/details/id").asString();
        assertThat(api.send("DELETE", TOKENS + "/" + id, "stranger", null).status()).isEqualTo(404);
        assertThat(get(OPEN, token)).isEqualTo("404");
        assertThat(api.send("DELETE", TOKENS + "/" + id, "learner", null).status()).isEqualTo(204);
        assertThat(get(OPEN, token)).isEqualTo("401");
        assertThat(api.send("GET", TOKENS, "learner", null).data()).isEmpty();
        // Pressed twice.
        assertThat(api.send("DELETE", TOKENS + "/" + id, "learner", null).status()).isEqualTo(404);
    }

    /** Its last use is written by the request that is still running. */
    @Test
    void staysRevokedWhenARequestIsRunning() throws Exception {
        var made = create("learner", "{\"name\":\"script\"}");
        String token = made.path("token").asString();
        String path = TOKENS + "/" + made.at("/details/id").asString();
        var revoked =
                transaction.execute(status -> {
                    assertThat(tokens.authenticate(token)).isPresent();
                    var asked =
                            CompletableFuture.supplyAsync(
                                    () -> api.send("DELETE", path, "learner", null));
                    try {
                        asked.get(1, TimeUnit.SECONDS);
                    } catch (TimeoutException e) {
                        // It waits for this request, which is fine too.
                    } catch (Exception e) {
                        throw new IllegalStateException(e);
                    }
                    return asked;
                });
        assertThat(revoked.get().status()).isEqualTo(204);
        assertThat(get(OPEN, token)).isEqualTo("401");
    }

    @Test
    void stopsWhenExpired() throws Exception {
        String token = token("learner");
        jdbc.update("UPDATE identity.api_token SET expires_at = now() - interval '1 second'");
        assertThat(get(OPEN, token)).isEqualTo("401");
    }

    @Test
    void stopsWhenTheAccountIsSuspended() throws Exception {
        String token = token("learner");
        jdbc.update(
                "UPDATE identity.app_user SET status = 'SUSPENDED' WHERE auth_user_id = 'learner'");
        assertThat(get(OPEN, token)).isEqualTo("401");
    }

    @Test
    void bulkStopsWithoutTheAdminRole() throws Exception {
        String token = bulkToken();
        assertThat(get(OPEN, token)).isEqualTo("404");
        jdbc.update(
                "DELETE FROM identity.user_role WHERE role_id ="
                        + " (SELECT id FROM identity.role WHERE code = 'ADMIN')");
        assertThat(get(OPEN, token)).isEqualTo("401");
    }

    @Test
    void bulkNeedsAGrantedAdminSession() {
        grant("admin", "ADMIN");
        String bulk = "{\"name\":\"pipeline\",\"bulk\":true}";
        for (String user : new String[] {"learner", "reviewer", "admin.nomfa", "admin.old"})
            assertThat(api.send("POST", TOKENS, user, bulk).status()).as(user).isEqualTo(403);
        assertThat(create("admin", bulk).at("/details/bulk").asBoolean()).isTrue();
    }

    @Test
    void refusesABodyOverTheLimitOfItsLevel() throws Exception {
        String ordinary = token("learner");
        String bulk = bulkToken();
        assertThat(raw("POST", OPEN, ordinary, "Content-Length: 2000001")).isEqualTo("413");
        assertThat(raw("POST", OPEN, bulk, "Content-Length: 10000001")).isEqualTo("413");
        assertThat(raw("POST", OPEN, bulk, "Transfer-Encoding: chunked")).isEqualTo("411");
        assertThat(raw("POST", OPEN, ordinary)).isEqualTo("411");
    }

    @Test
    void storesAndLogsNoToken(CapturedOutput output) throws Exception {
        String token = token("learner");
        assertThat(token).matches("bup_[A-Za-z0-9_-]{43}");
        get(OPEN, token);
        get("/auth/me", token);
        assertThat(jdbc.queryForList("SELECT t::text FROM identity.api_token t", String.class))
                .hasSize(1)
                .noneMatch(row -> row.contains(token) || row.contains(token.substring(4)));
        assertThat(output.getAll()).doesNotContain(token);
        assertThat(api.send("GET", TOKENS, "learner", null).body().toString())
                .doesNotContain(token);
    }

    @Test
    void listsOwnTokensWithTheirLastUse() throws Exception {
        String token = token("learner");
        var before = api.send("GET", TOKENS, "learner", null).data();
        assertThat(before).hasSize(1);
        assertThat(before.at("/0/name").asString()).isEqualTo("script");
        assertThat(before.at("/0/bulk").asBoolean()).isFalse();
        assertThat(before.at("/0/lastUsedAt").isNull()).isTrue();
        get(OPEN, token);
        assertThat(api.send("GET", TOKENS, "learner", null).data().at("/0/lastUsedAt").isNull())
                .isFalse();
        assertThat(api.send("GET", TOKENS, "stranger", null).data()).isEmpty();
    }

    @Test
    void lastsNinetyDaysUnlessAskedAndAYearAtMost() {
        create("learner", "{\"name\":\"a\"}");
        create("learner", "{\"name\":\"b\",\"days\":365}");
        assertThat(
                        jdbc.queryForList(
                                "SELECT name || round(extract(epoch FROM expires_at - created_at) / 86400)"
                                        + " FROM identity.api_token ORDER BY name",
                                String.class))
                .containsExactly("a90", "b365");
        for (String body :
                new String[] {
                    "{\"name\":\"c\",\"days\":366}",
                    "{\"name\":\"c\",\"days\":0}",
                    "{\"name\":\" \"}",
                    "{}"
                }) assertThat(api.send("POST", TOKENS, "learner", body).status()).isEqualTo(400);
    }

    @Test
    void keepsTenUsableTokensAtMost() {
        for (int i = 0; i < 10; i++) token("learner");
        var refused = api.send("POST", TOKENS, "learner", "{\"name\":\"one more\"}");
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.error()).isEqualTo("TOO_MANY_TOKENS");
        jdbc.update(
                "UPDATE identity.api_token SET expires_at = now()"
                        + " WHERE id = (SELECT id FROM identity.api_token LIMIT 1)");
        token("learner");
    }

    @Test
    void permissionsAreReadWithoutTheAdministratorsOwn() {
        grant("admin", "ADMIN");
        var admin = UUID.fromString(userId("admin"));
        assertThat(identity.hasPermission(admin, "content:write")).isTrue();
        assertThat(identity.hasPermission(admin, "content:publish")).isFalse();
        var reviewer = UUID.fromString(userId("reviewer"));
        assertThat(identity.hasPermission(reviewer, "content:publish")).isTrue();
        jdbc.update("UPDATE identity.app_user SET status = 'SUSPENDED'");
        assertThat(identity.hasPermission(reviewer, "content:publish")).isFalse();
        assertThat(identity.hasPermission(UUID.randomUUID(), "content:write")).isFalse();
    }
}
