package com.bandup.common.request;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.common.request.RequestObserver.Call;

import jakarta.servlet.FilterChain;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.slf4j.MDC;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.servlet.HandlerMapping;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

@ExtendWith(OutputCaptureExtension.class)
class RequestLogFilterTest {
    final List<Call> calls = new ArrayList<>();
    final RequestLogFilter filter = new RequestLogFilter(List.of(calls::add));
    final UUID user = UUID.randomUUID();

    private MockHttpServletResponse send(String path, String pattern, FilterChain chain)
            throws Exception {
        var request = new MockHttpServletRequest("GET", path);
        request.setServletPath(path);
        request.setQueryString("token=secret");
        request.addHeader("X-Bandup-Client-Ip", "203.0.113.9");
        if (pattern != null)
            request.setAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE, pattern);
        var response = new MockHttpServletResponse();
        filter.doFilter(request, response, chain);
        return response;
    }

    @Test
    void oneLineWithThePatternAndNothingPrivate(CapturedOutput output) throws Exception {
        var seen = new AtomicReference<String>();
        var response =
                send(
                        "/api/v1/decks/my-deck",
                        "/api/v1/decks/{slug}",
                        (req, res) -> {
                            seen.set(MDC.get("req"));
                            RequestLogFilter.user((MockHttpServletRequest) req, user);
                        });
        assertThat(output.getOut())
                .contains("GET /api/v1/decks/{slug} 200")
                .contains("user=" + user)
                .doesNotContain("secret", "my-deck", "203.0.113.9");
        assertThat(response.getHeader("X-Request-Id")).isEqualTo(seen.get()).isNotBlank();
        assertThat(MDC.get("req")).isNull();
    }

    @Test
    void unknownAddressesAreOneRouteAndHealthIsNone(CapturedOutput output) throws Exception {
        send("/wp-login.php", null, (req, res) -> {});
        send("/.env", "/**", (req, res) -> {});
        send("/actuator/health", null, (req, res) -> {});
        assertThat(calls).extracting(Call::route).containsExactly("(unknown)", "(unknown)");
        assertThat(output.getOut()).doesNotContain("wp-login", ".env", "actuator");
    }

    @Test
    void theHeartbeatIsCountedButNotALine(CapturedOutput output) throws Exception {
        send("/api/v1/pulse", "/api/v1/pulse", (req, res) -> {});
        assertThat(calls).hasSize(1);
        assertThat(output.getOut()).doesNotContain("pulse");
    }

    @Test
    void aFailureIsLoggedWithoutItsMessage(CapturedOutput output) {
        assertThatThrownBy(() ->
                        send(
                                "/api/v1/x",
                                "/api/v1/x",
                                (req, res) -> {
                                    throw new IllegalStateException(
                                            "essay of somebody",
                                            new ArithmeticException("42 zero"));
                                }))
                .isInstanceOf(IllegalStateException.class);
        assertThat(output.getOut())
                .contains(
                        "IllegalStateException",
                        "Caused by: " + ArithmeticException.class.getName())
                .contains("RequestLogFilterTest")
                .doesNotContain("essay of somebody", "42 zero");
        assertThat(calls.getFirst().status()).isEqualTo(500);
        assertThat(calls.getFirst().failure().kind()).isEqualTo("ArithmeticException");
        assertThat(calls.getFirst().failure().place()).contains("RequestLogFilterTest");
    }
}
