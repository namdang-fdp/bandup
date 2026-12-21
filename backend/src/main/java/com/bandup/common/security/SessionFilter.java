package com.bandup.common.security;

import com.bandup.common.exception.CommonError;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Set;

@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
class SessionFilter extends OncePerRequestFilter {
    SessionVerifier verifier;
    SessionVerifier.IdentityResolver identities;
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
        if (!Set.of("GET", "HEAD", "OPTIONS").contains(request.getMethod())
                && !origin.equals(request.getHeader("Origin"))) {
            errors.write(response, CommonError.FORBIDDEN);
            return;
        }
        String value = null;
        if (request.getCookies() != null)
            for (var cookie : request.getCookies()) {
                if (!cookie.getName().equals(verifier.cookieName())) continue;
                if (value != null || !cookie.getValue().matches("[A-Za-z0-9%._~+/=-]{1,1024}")) {
                    errors.write(response, CommonError.UNAUTHORIZED);
                    return;
                }
                value = cookie.getValue();
            }
        if (value != null) {
            SessionVerifier.Result result;
            try {
                result = verifier.verify(value);
            } catch (RuntimeException e) {
                errors.write(response, CommonError.AUTH_UNAVAILABLE);
                return;
            }
            if (result.cookie() != null) response.addHeader("Set-Cookie", result.cookie());
            if (result.subject() == null) {
                errors.write(response, CommonError.UNAUTHORIZED);
                return;
            }
            var principal = identities.resolve(result.subject(), result.name());
            if (principal.isEmpty()) {
                errors.write(response, CommonError.FORBIDDEN);
                return;
            }
            var context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(
                    UsernamePasswordAuthenticationToken.authenticated(
                            principal.get(), null, List.of()));
            SecurityContextHolder.setContext(context);
        }
        chain.doFilter(request, response);
    }
}
