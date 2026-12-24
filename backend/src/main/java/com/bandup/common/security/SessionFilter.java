package com.bandup.common.security;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.InetAddress;
import java.util.HexFormat;
import java.util.Set;

@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
class SessionFilter extends OncePerRequestFilter {
    SessionAuthenticator authenticator;
    RateLimiter limiter;
    RateLimit anonymousLimit;
    RateLimit userLimit;
    SecurityConfiguration errors;
    String origin;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getServletPath().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        // Counted before the session check, which calls the auth service, and given back once there
        // is a session. Only looking first would let parallel requests through.
        String address = clientAddress(request);
        if (address != null && refused(response, anonymousLimit, address)) return;
        if (SecurityConfiguration.PAYMENT_WEBHOOK.matches(request)) {
            chain.doFilter(request, response);
            return;
        }
        if (!Set.of("GET", "HEAD", "OPTIONS").contains(request.getMethod())
                && !origin.equals(request.getHeader("Origin"))) {
            errors.write(response, CommonError.FORBIDDEN, null);
            return;
        }
        String name = SessionAuthenticator.cookieName(origin);
        String value = null;
        if (request.getCookies() != null)
            for (var cookie : request.getCookies()) {
                if (!cookie.getName().equals(name)) continue;
                if (value != null || !cookie.getValue().matches("[A-Za-z0-9%._~+/=-]{1,1024}")) {
                    errors.write(response, CommonError.UNAUTHORIZED, null);
                    return;
                }
                value = cookie.getValue();
            }
        if (value != null) {
            var session = authenticator.authenticate(value);
            if (session.setCookie() != null) response.addHeader("Set-Cookie", session.setCookie());
            if (session.error() != null) {
                errors.write(response, session.error(), null);
                return;
            }
            if (address != null) limiter.giveBack(anonymousLimit, address);
            if (refused(response, userLimit, session.user().id())) return;
            var context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(
                    UsernamePasswordAuthenticationToken.authenticated(
                            session.user(),
                            value,
                            session.user().permissions().stream()
                                    .map(SimpleGrantedAuthority::new)
                                    .toList()));
            SecurityContextHolder.setContext(context);
        }
        chain.doFilter(request, response);
    }

    private boolean refused(HttpServletResponse response, RateLimit limit, Object caller)
            throws IOException {
        try {
            limiter.check(limit, caller);
            return false;
        } catch (ApiException e) {
            errors.write(response, e.code(), e.details());
            return true;
        }
    }

    /**
     * The visitor's address, set by the proxy. Null for calls from the web server itself, which
     * must not share one limit.
     */
    private static String clientAddress(HttpServletRequest request) {
        String value = request.getHeader("X-Bandup-Client-Ip");
        if (value == null) return null;
        try {
            byte[] bytes = InetAddress.ofLiteral(value).getAddress();
            // One IPv6 visitor usually owns a whole /64.
            return HexFormat.of().formatHex(bytes, 0, Math.min(bytes.length, 8));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
