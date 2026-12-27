package com.bandup.common.security;

import com.bandup.common.exception.CommonError;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Lets our own services in by their key. A learner's cookie means nothing here, and no proxy sends
 * anybody to these routes.
 */
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
class InternalKeyFilter extends OncePerRequestFilter {
    static final String AI_SERVICE = "service:ai";

    String key;
    SecurityConfiguration errors;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        String given = request.getHeader(HttpHeaders.AUTHORIZATION);
        // Without a key nobody gets in, not even with an empty one.
        if (key.isBlank() || given == null || !same(given, "Bearer " + key)) {
            errors.write(response, CommonError.UNAUTHORIZED, null);
            return;
        }
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(
                        AI_SERVICE, null, AuthorityUtils.createAuthorityList(AI_SERVICE)));
        SecurityContextHolder.setContext(context);
        chain.doFilter(request, response);
    }

    private static boolean same(String given, String expected) {
        return MessageDigest.isEqual(
                given.getBytes(StandardCharsets.UTF_8), expected.getBytes(StandardCharsets.UTF_8));
    }
}
