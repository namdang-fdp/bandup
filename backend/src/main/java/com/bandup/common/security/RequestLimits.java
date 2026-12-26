package com.bandup.common.security;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import java.io.IOException;
import java.net.InetAddress;
import java.util.HexFormat;
import java.util.UUID;

/**
 * The limits on every request, shared by sessions and tokens. An address is counted before the
 * check of who is calling, and given back once somebody is known. Only looking first would let
 * parallel requests through.
 */
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
class RequestLimits {
    RateLimiter limiter;
    RateLimit anonymous;
    RateLimit user;
    SecurityConfiguration errors;

    /** Answers the request and returns true when the caller is over the limit. */
    boolean addressRefused(HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        String address = clientAddress(request);
        return address != null && refused(response, anonymous, address);
    }

    boolean userRefused(HttpServletRequest request, HttpServletResponse response, UUID userId)
            throws IOException {
        String address = clientAddress(request);
        if (address != null) limiter.giveBack(anonymous, address);
        return refused(response, user, userId);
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
