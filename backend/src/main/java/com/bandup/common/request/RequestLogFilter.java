package com.bandup.common.request;

import com.bandup.common.request.RequestObserver.Call;
import com.bandup.common.request.RequestObserver.Failure;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerMapping;

import java.io.IOException;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * One line per call: who, what, how it ended and how long it took. The pattern of the route and
 * never its values, no query, no address of the visitor. The id is in every other line of the same
 * call, in the answer, and in what is sent to ai-service.
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RequestLogFilter extends OncePerRequestFilter {
    public static final String HEADER = "X-Request-Id";
    public static final String MDC_KEY = "req";

    /** Shared by all addresses that do not exist, so that a scanner cannot fill a table. */
    public static final String UNKNOWN = "(unknown)";

    /** The visitor went away while the answer was on its way. */
    private static final int LEFT = 499;

    private static final String USER = RequestLogFilter.class.getName() + ".user";
    private static final String FAILURE = RequestLogFilter.class.getName() + ".failure";

    /**
     * Every open page sends one several times a minute. They count, but only failures are lines.
     */
    private static final Set<String> QUIET = Set.of("/api/v1/pulse");

    List<RequestObserver> observers;

    public static void user(HttpServletRequest request, UUID userId) {
        request.setAttribute(USER, userId);
    }

    public static void failed(HttpServletRequest request, Throwable error) {
        log.error("Unexpected failure\n{}", Failures.trace(error));
        request.setAttribute(FAILURE, Failures.of(error));
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return request.getServletPath().startsWith("/actuator/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        String id = UUID.randomUUID().toString().substring(0, 13);
        long started = System.nanoTime();
        MDC.put(MDC_KEY, id);
        response.setHeader(HEADER, id);
        int status = 0;
        try {
            chain.doFilter(request, response);
            status = response.getStatus();
        } catch (IOException e) {
            status = LEFT;
            throw e;
        } catch (ServletException | RuntimeException e) {
            status = 500;
            failed(request, e);
            throw e;
        } finally {
            finish(id, request, status, (System.nanoTime() - started) / 1_000_000);
            MDC.remove(MDC_KEY);
        }
    }

    private void finish(String id, HttpServletRequest request, int status, long ms) {
        var pattern = request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
        // The catch-all of static files matches everything that does not exist.
        String route =
                pattern == null || pattern.toString().equals("/**") ? UNKNOWN : pattern.toString();
        var userId = (UUID) request.getAttribute(USER);
        if (status >= 400 || !QUIET.contains(route))
            log.info(
                    "{} {} {} {}ms user={}",
                    request.getMethod(),
                    route,
                    status,
                    ms,
                    userId == null ? "-" : userId);
        var call =
                new Call(
                        id,
                        request.getMethod(),
                        route,
                        status,
                        ms,
                        userId,
                        (Failure) request.getAttribute(FAILURE));
        for (var observer : observers) {
            try {
                observer.observe(call);
            } catch (RuntimeException e) {
                log.warn("A call was not counted: {}", e.getClass().getSimpleName());
            }
        }
    }
}
