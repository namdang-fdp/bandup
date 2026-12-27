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

import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

/**
 * Machines with a token. A request with an Authorization header is theirs alone: its cookie is
 * ignored, and it opens nothing outside the gate. Stands before the CSRF check, so a token sent to
 * another route is answered 401 and not 403. MCP is for tokens only, so it always counts here.
 */
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
class TokenFilter extends OncePerRequestFilter {
    private static final String BEARER = "Bearer ";
    private static final long BODY = 2_000_000;
    private static final long BULK_BODY = 10_000_000;

    TokenAuthenticator authenticator;
    RequestLimits limits;
    SecurityConfiguration errors;

    static boolean claims(HttpServletRequest request) {
        if (SecurityConfiguration.MCP.matches(request)) return true;
        return request.getHeader(HttpHeaders.AUTHORIZATION) != null
                && request.getServletPath().startsWith("/api/")
                && !SecurityConfiguration.PUBLIC_WRITES.matches(request);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !claims(request);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        if (limits.addressRefused(request, response)) return;
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        var caller =
                SecurityConfiguration.TOKEN_ROUTES.matches(request)
                                && header != null
                                && header.startsWith(BEARER)
                        ? authenticator.authenticate(header.substring(BEARER.length())).orElse(null)
                        : null;
        if (caller == null) {
            errors.write(response, CommonError.UNAUTHORIZED, null);
            return;
        }
        RequestLogFilter.user(request, caller.user().id());
        if (limits.userRefused(request, response, caller.user().id())) return;
        if (!Set.of("GET", "HEAD", "OPTIONS").contains(request.getMethod())) {
            long length = request.getContentLengthLong();
            if (length < 0) {
                errors.write(response, CommonError.LENGTH_REQUIRED, null);
                return;
            }
            if (length > (caller.token().bulk() ? BULK_BODY : BODY)) {
                errors.write(response, CommonError.CONTENT_TOO_LARGE, null);
                return;
            }
        }
        var authentication =
                UsernamePasswordAuthenticationToken.authenticated(
                        caller.user(),
                        null,
                        caller.user().permissions().stream()
                                .map(SimpleGrantedAuthority::new)
                                .toList());
        authentication.setDetails(caller.token());
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        chain.doFilter(request, response);
    }
}
