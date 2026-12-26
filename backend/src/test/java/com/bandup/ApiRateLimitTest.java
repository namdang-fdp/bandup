package com.bandup;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bandup.common.exception.CommonError;
import com.bandup.common.security.AdminAccess;
import com.bandup.common.security.SessionAuthenticator;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.common.security.SessionAuthenticator.Session;
import com.bandup.common.security.TokenAuthenticator;
import com.bandup.common.security.TokenAuthenticator.Caller;
import com.bandup.common.security.TokenAuthenticator.Token;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.ratelimit.RateLimitProperties;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.identity.service.ApiTokenService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Collections;
import java.util.Optional;
import java.util.TreeSet;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

/** Each test uses its own addresses and users, since the counters live as long as the context. */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "bandup.rate-limit.anonymous.per-minute=5",
            "bandup.rate-limit.user.per-minute=8"
        })
class ApiRateLimitTest {
    private static final HttpClient HTTP = HttpClient.newHttpClient();
    private static final String ME = "/api/v1/auth/me";

    @Value("${local.server.port}")
    int port;

    /** The real bean also gives other modules the names of users. */
    @MockitoBean(extraInterfaces = IdentityApi.class)
    SessionAuthenticator authenticator;

    @MockitoBean(extraInterfaces = ApiTokenService.class)
    TokenAuthenticator tokens;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        PostgresTestBase.register(registry);
    }

    /** A cookie holding a UUID is that user's session; any other one is invalid. */
    @BeforeEach
    void sessions() {
        when(authenticator.authenticate(anyString()))
                .thenAnswer(call -> {
                    String cookie = call.getArgument(0);
                    if (cookie.startsWith("bad"))
                        return new Session(null, CommonError.UNAUTHORIZED, null);
                    var user =
                            new Principal(
                                    UUID.fromString(cookie),
                                    "Demo",
                                    new TreeSet<>(),
                                    AdminAccess.NONE);
                    return new Session(user, null, null);
                });
        when(tokens.authenticate(anyString()))
                .thenAnswer(call -> {
                    String token = call.getArgument(0);
                    if (token.startsWith("bad")) return Optional.empty();
                    var user =
                            new Principal(
                                    UUID.fromString(token),
                                    "Demo",
                                    new TreeSet<>(),
                                    AdminAccess.NONE);
                    return Optional.of(
                            new Caller(user, new Token(UUID.randomUUID(), "script", false)));
                });
    }

    /** Nothing lives there, so 404 means that the token was accepted. */
    private HttpResponse<String> intake(String address, String token) {
        var request =
                HttpRequest.newBuilder(
                                URI.create("http://localhost:" + port + "/api/v1/intake/unlisted"))
                        .header("X-Bandup-Client-Ip", address)
                        .header("Authorization", "Bearer " + token);
        try {
            return HTTP.send(request.build(), HttpResponse.BodyHandlers.ofString());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    @Test
    void parallelBadTokensStayWithinTheAddressLimit() throws Exception {
        Callable<Integer> call = () -> intake("192.0.2.20", "bad-burst").statusCode();
        int refused = 0;
        try (var pool = Executors.newFixedThreadPool(20)) {
            for (var result : pool.invokeAll(Collections.nCopies(40, call)))
                if (result.get() == 429) refused++;
        }
        assertThat(refused).isEqualTo(35);
        verify(tokens, times(5)).authenticate("bad-burst");
    }

    @Test
    void goodTokensGiveTheAddressBack() {
        String address = "192.0.2.21";
        String user = UUID.randomUUID().toString();
        for (int i = 0; i < 8; i++)
            assertThat(intake(address, user).statusCode()).as("call " + i).isEqualTo(404);
        // The limit of the user, shared with their session.
        assertRefused(intake(address, user));
        assertRefused(get(ME, address, user));
        expect(401, 5, address, null);
        assertRefused(get(ME, address, null));
    }

    private HttpResponse<String> get(String path, String address, String cookie) {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
        if (address != null) request.header("X-Bandup-Client-Ip", address);
        if (cookie != null) request.header("Cookie", "bandup.session_token=" + cookie);
        try {
            return HTTP.send(request.build(), HttpResponse.BodyHandlers.ofString());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private void expect(int status, int times, String address, String cookie) {
        for (int i = 0; i < times; i++)
            assertThat(get(ME, address, cookie).statusCode()).as("call " + i).isEqualTo(status);
    }

    private static void assertRefused(HttpResponse<String> response) {
        assertThat(response.statusCode()).isEqualTo(429);
        var body = JsonMapper.shared().readTree(response.body());
        assertThat(body.path("success").asBoolean()).isFalse();
        assertThat(body.at("/error/code").asString()).isEqualTo("RATE_LIMITED");
        assertThat(body.at("/error/details/retryAfterSeconds").asInt()).isBetween(1, 12);
    }

    @Test
    void limitsRequestsWithoutASession() {
        expect(401, 5, "192.0.2.1", null);
        assertRefused(get(ME, "192.0.2.1", null));
        expect(401, 1, "192.0.2.2", null);
    }

    @Test
    void concurrentBadCookiesStayWithinTheLimit() throws Exception {
        Callable<Integer> call = () -> get(ME, "192.0.2.3", "bad-burst").statusCode();
        int refused = 0;
        try (var pool = Executors.newFixedThreadPool(20)) {
            for (var result : pool.invokeAll(Collections.nCopies(40, call)))
                if (result.get() == 429) refused++;
        }
        assertThat(refused).isEqualTo(35);
        verify(authenticator, times(5)).authenticate("bad-burst");
    }

    @Test
    void usersBehindOneAddressAreIndependent() {
        String address = "192.0.2.4";
        String a = UUID.randomUUID().toString();
        expect(200, 8, address, a);
        assertRefused(get(ME, address, a));
        expect(200, 8, address, UUID.randomUUID().toString());
        // Signed-in requests, even refused ones, used nothing of the address.
        expect(401, 5, address, null);
        assertRefused(get(ME, address, null));
    }

    @Test
    void groupsIpv6BySubnet() {
        expect(401, 5, "2001:db8:1:1::1", null);
        assertRefused(get(ME, "2001:db8:1:1::2", null));
        expect(401, 1, "2001:db8:1:2::1", null);
    }

    @Test
    void ignoresAMissingOrMalformedAddress() {
        expect(401, 10, null, null);
        expect(401, 10, "unknown", null);
    }

    @Test
    void healthIsNeverLimited() {
        for (int i = 0; i < 10; i++)
            assertThat(get("/actuator/health", "192.0.2.5", null).statusCode()).isEqualTo(200);
    }

    @EnableConfigurationProperties(RateLimitProperties.class)
    static class Properties {}

    @Test
    void rejectsAThresholdOfZero() {
        var runner =
                new ApplicationContextRunner()
                        .withUserConfiguration(Properties.class)
                        .withPropertyValues(
                                "bandup.rate-limit.anonymous.per-minute=1",
                                "bandup.rate-limit.anonymous.per-day=1",
                                "bandup.rate-limit.user.per-minute=1");
        runner.withPropertyValues("bandup.rate-limit.user.per-day=1")
                .run(context -> assertThat(context).hasNotFailed());
        runner.withPropertyValues("bandup.rate-limit.user.per-day=0")
                .run(context -> assertThat(context).hasFailed());
    }
}
