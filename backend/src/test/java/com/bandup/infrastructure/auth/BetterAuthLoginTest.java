package com.bandup.infrastructure.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import tools.jackson.databind.json.JsonMapper;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import com.sun.net.httpserver.HttpServer;

/** What the speaking room asks about a sign-in, with and without its cookie. */
class BetterAuthLoginTest {
    HttpServer upstream;
    int status = 200;
    String answer = "";
    String received;

    @BeforeEach
    void start() throws Exception {
        upstream = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        upstream.createContext(
                "/",
                ex -> {
                    received =
                            ex.getRequestURI().getPath()
                                    + " "
                                    + ex.getRequestHeaders().getFirst("X-Auth-Service")
                                    + " "
                                    + ex.getRequestHeaders().getFirst("Cookie")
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
    }

    @AfterEach
    void stop() {
        upstream.stop(0);
    }

    private BetterAuthAdapter adapter(String key) {
        var properties =
                new BetterAuthProperties(
                        "http://127.0.0.1:" + upstream.getAddress().getPort(),
                        key,
                        "http://localhost:3000");
        return new BetterAuthAdapter(
                new BetterAuthConfiguration().betterAuthClient(properties),
                JsonMapper.shared(),
                properties);
    }

    @Test
    void aCookieLeadsToItsSignIn() {
        answer = "{\"session\":{\"id\":\"login-1\"},\"user\":{\"id\":\"u\"}}";
        assertThat(adapter("key").loginId("cookie.signature")).isEqualTo("login-1");
        assertThat(received)
                .startsWith("/api/auth/get-session key ")
                .contains("session_token=cookie.signature");
        // Signed out in the meantime.
        answer = "null";
        assertThat(adapter("key").loginId("cookie.signature")).isNull();
    }

    @ParameterizedTest
    @CsvSource({"true", "false"})
    void aSignInIsAskedForWithoutItsCookie(boolean active) {
        answer = "{\"active\":" + active + "}";
        assertThat(adapter("key").loginActive("login-1", "subject-1")).isEqualTo(active);
        assertThat(received)
                .startsWith("/internal/session key null ")
                .contains("\"id\":\"login-1\"", "\"subject\":\"subject-1\"");
    }

    /** Nobody may take this for a no. */
    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            value = {"500|", "401|{}", "200|{}", "200|{\"active\":\"yes\"}", "200|<html>", "200|"})
    void anythingElseIsNoAnswer(int status, String answer) {
        this.status = status;
        this.answer = answer == null ? "" : answer;
        assertThatThrownBy(() -> adapter("key").loginActive("login-1", "subject-1"))
                .isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> adapter("key").loginId("cookie"))
                .isInstanceOf(RuntimeException.class);
    }

    @Test
    void withoutAKeyNothingIsAsked() {
        assertThatThrownBy(() -> adapter("").loginActive("login-1", "subject-1"))
                .isInstanceOf(IllegalStateException.class);
        assertThat(received).isNull();
    }
}
