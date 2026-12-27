package com.bandup.common.security;

import com.bandup.common.exception.CommonError;
import com.bandup.common.request.RequestLogFilter;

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
import java.util.Set;

@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
class SessionFilter extends OncePerRequestFilter {
    SessionAuthenticator authenticator;
    RequestLimits limits;
    SecurityConfiguration errors;
    String origin;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getServletPath().startsWith("/api/")
                // A bad token must not fall back to the cookie beside it.
                || TokenFilter.claims(request);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        if (limits.addressRefused(request, response)) return;
        if (SecurityConfiguration.PUBLIC_WRITES.matches(request)) {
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
            RequestLogFilter.user(request, session.user().id());
            if (limits.userRefused(request, response, session.user().id())) return;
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
}
