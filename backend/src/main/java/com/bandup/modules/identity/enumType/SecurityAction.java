package com.bandup.modules.identity.enumType;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/** What an administrator can do to somebody else's account. */
@Getter
@RequiredArgsConstructor
public enum SecurityAction {
    LOCK("lock"),
    UNLOCK("unlock"),
    REVOKE_SESSIONS("revoke"),
    RESET_TWO_FACTOR("recovery");

    /** The auth service's name for it, also written to its audit log. */
    private final String command;
}
