package com.bandup.infrastructure.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.infrastructure.auth.BetterAuthAdapter.AdminCommand;
import com.bandup.infrastructure.auth.BetterAuthAdapter.AdminOutcome;
import com.bandup.infrastructure.auth.BetterAuthAdapter.PlanEndingMail;
import com.bandup.infrastructure.auth.BetterAuthAdapter.ReminderMail;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.json.JsonMapper;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;

import com.sun.net.httpserver.HttpServer;

class BetterAuthAdminTest {
    static final AdminCommand LOCK =
            new AdminCommand("lock", "a", "b", "policy", "123456", null, "vi");

    HttpServer upstream;
    BetterAuthAdapter adapter;
    int status = 200;
    String answer = "{\"success\":true}";
    String received;

    @BeforeEach
    void start() throws Exception {
        upstream = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        upstream.createContext(
                "/internal/admin",
                ex -> {
                    received =
                            ex.getRequestMethod()
                                    + " "
                                    + ex.getRequestHeaders().getFirst("X-Auth-Service")
                                    + " "
                                    + new String(
                                            ex.getRequestBody().readAllBytes(),
                                            StandardCharsets.UTF_8);
                    byte[] body = answer.getBytes(StandardCharsets.UTF_8);
                    ex.sendResponseHeaders(status, body.length == 0 ? -1 : body.length);
                    ex.getResponseBody().write(body);
                    ex.close();
                });
        upstream.start();
        var properties =
                new BetterAuthProperties(
                        "http://127.0.0.1:" + upstream.getAddress().getPort(),
                        "service-key",
                        "http://localhost:3000");
        adapter =
                new BetterAuthAdapter(
                        new BetterAuthConfiguration().betterAuthClient(properties),
                        JsonMapper.shared(),
                        properties);
    }

    @AfterEach
    void stop() {
        upstream.stop(0);
    }

    @Test
    void sendsTheKeyAndLeavesOutWhatIsMissing() {
        assertThat(adapter.administer(LOCK)).isEqualTo(AdminOutcome.DONE);
        assertThat(received)
                .isEqualTo(
                        "POST service-key {\"action\":\"lock\",\"actor\":\"a\",\"subject\":\"b\",\"reason\":\"policy\",\"code\":\"123456\",\"locale\":\"vi\"}");
    }

    @Test
    void readsEachRefusal() {
        status = 409;
        for (var outcome : AdminOutcome.values()) {
            if (outcome == AdminOutcome.DONE) continue;
            answer = "{\"error\":\"" + outcome + "\"}";
            assertThat(adapter.administer(LOCK)).isEqualTo(outcome);
        }
    }

    /** 404 REQUEST_REJECTED is an auth service from before this route existed. */
    @Test
    void anythingElseIsNoAnswer() {
        status = 404;
        for (String unknown :
                new String[] {
                    "{\"error\":\"REQUEST_REJECTED\"}",
                    "{\"error\":\"DONE\"}",
                    "{}",
                    "null",
                    "<p>",
                    ""
                }) {
            answer = unknown;
            assertThatThrownBy(() -> adapter.administer(LOCK))
                    .as(unknown)
                    .isInstanceOf(RuntimeException.class);
        }
        upstream.stop(0);
        assertThatThrownBy(() -> adapter.administer(LOCK)).isInstanceOf(RuntimeException.class);
    }

    @Test
    void readsTheHashOfTheLinkedGoogleAccount() {
        upstream.createContext(
                "/internal/google-account",
                ex -> {
                    received =
                            ex.getRequestHeaders().getFirst("X-Auth-Service")
                                    + " "
                                    + ex.getRequestHeaders().getFirst("Cookie");
                    byte[] body = answer.getBytes(StandardCharsets.UTF_8);
                    ex.sendResponseHeaders(status, body.length);
                    ex.getResponseBody().write(body);
                    ex.close();
                });
        String hash = "0123456789abcdef".repeat(4);
        answer = "{\"account\":\"" + hash + "\"}";
        assertThat(adapter.googleAccount("value")).isEqualTo(hash);
        assertThat(received).isEqualTo("service-key bandup.session_token=value");
        answer = "{\"account\":null}";
        assertThat(adapter.googleAccount("value")).isNull();
        for (String unknown : new String[] {"{}", "null", "{\"account\":\"raw-id\"}"}) {
            answer = unknown;
            assertThatThrownBy(() -> adapter.googleAccount("value"))
                    .as(unknown)
                    .isInstanceOf(RuntimeException.class);
        }
        status = 401;
        assertThatThrownBy(() -> adapter.googleAccount("value"))
                .isInstanceOf(RuntimeException.class);
    }

    @Test
    void sendsAReminderAndKnowsWhenThereIsNobodyToSendItTo() {
        upstream.createContext(
                "/internal/reminder",
                ex -> {
                    received =
                            ex.getRequestHeaders().getFirst("X-Auth-Service")
                                    + " "
                                    + new String(
                                            ex.getRequestBody().readAllBytes(),
                                            StandardCharsets.UTF_8);
                    byte[] body = answer.getBytes(StandardCharsets.UTF_8);
                    ex.sendResponseHeaders(status, body.length);
                    ex.getResponseBody().write(body);
                    ex.close();
                });
        var mail =
                new ReminderMail(
                        new UUID(0, 1), "a", "An", "vi", "START", 0, 1, 20, "20:00", "token");
        assertThat(adapter.remind(mail)).isTrue();
        assertThat(received)
                .isEqualTo(
                        "service-key {\"id\":\"00000000-0000-0000-0000-000000000001\",\"subject\":\"a\",\"name\":\"An\",\"locale\":\"vi\",\"kind\":\"START\",\"streak\":0,\"minutes\":1,\"target\":20,\"time\":\"20:00\",\"token\":\"token\"}");
        status = 404;
        answer = "{\"error\":\"NO_RECIPIENT\"}";
        assertThat(adapter.remind(mail)).isFalse();
        // An auth service from before this route existed, or one that is down.
        answer = "{\"error\":\"REQUEST_REJECTED\"}";
        assertThatThrownBy(() -> adapter.remind(mail)).isInstanceOf(RuntimeException.class);
        status = 503;
        assertThatThrownBy(() -> adapter.remind(mail)).isInstanceOf(RuntimeException.class);
    }

    @Test
    void sendsAPlanEndingMail() {
        upstream.createContext(
                "/internal/plan-ending",
                ex -> {
                    received =
                            ex.getRequestHeaders().getFirst("X-Auth-Service")
                                    + " "
                                    + new String(
                                            ex.getRequestBody().readAllBytes(),
                                            StandardCharsets.UTF_8);
                    byte[] body = answer.getBytes(StandardCharsets.UTF_8);
                    ex.sendResponseHeaders(status, body.length);
                    ex.getResponseBody().write(body);
                    ex.close();
                });
        var mail =
                new PlanEndingMail(
                        new UUID(0, 1),
                        "a",
                        "An",
                        "vi",
                        "Pro",
                        Instant.parse("2026-03-04T17:30:00Z"),
                        true);
        assertThat(adapter.planEnding(mail)).isTrue();
        assertThat(received)
                .isEqualTo(
                        "service-key {\"id\":\"00000000-0000-0000-0000-000000000001\",\"subject\":\"a\",\"name\":\"An\",\"locale\":\"vi\",\"plan\":\"Pro\",\"endsAt\":\"2026-03-04T17:30:00Z\",\"lastDay\":true}");
        status = 404;
        answer = "{\"error\":\"NO_RECIPIENT\"}";
        assertThat(adapter.planEnding(mail)).isFalse();
        answer = "{\"error\":\"REQUEST_REJECTED\"}";
        assertThatThrownBy(() -> adapter.planEnding(mail)).isInstanceOf(RuntimeException.class);
    }
}
