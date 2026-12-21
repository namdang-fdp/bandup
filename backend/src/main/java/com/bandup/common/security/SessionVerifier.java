package com.bandup.common.security;

import java.util.Optional;
import java.util.UUID;

public interface SessionVerifier {
    record Principal(UUID id, String displayName) {}

    interface IdentityResolver {
        Optional<Principal> resolve(String subject, String name);
    }

    record Result(String subject, String name, String cookie) {}

    String cookieName();

    Result verify(String value);
}
