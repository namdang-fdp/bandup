package com.bandup.common.security;

import jakarta.servlet.http.HttpServletRequest;

import java.net.InetAddress;
import java.util.HexFormat;

/** Where a request comes from. Never store or log it. */
public final class ClientAddress {
    private ClientAddress() {}

    /**
     * The visitor's address, set by the proxy. Null for calls from the web server itself, which
     * must not share one limit.
     */
    public static String of(HttpServletRequest request) {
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
