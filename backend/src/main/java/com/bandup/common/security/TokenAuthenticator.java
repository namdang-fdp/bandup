package com.bandup.common.security;

import com.bandup.common.security.SessionAuthenticator.Principal;

import java.util.Optional;
import java.util.UUID;

/** Who a machine sends for. The identity module implements it. */
public interface TokenAuthenticator {
    /**
     * @param bulk whether it may send large amounts
     */
    record Token(UUID id, String name, boolean bulk) {}

    /** The user has only what a token may do, never what the person may do. */
    record Caller(Principal user, Token token) {}

    /** Empty when the token is unknown, revoked or expired, or its owner may not use it now. */
    Optional<Caller> authenticate(String token);
}
