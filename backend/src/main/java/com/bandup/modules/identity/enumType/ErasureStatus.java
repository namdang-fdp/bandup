package com.bandup.modules.identity.enumType;

import java.util.Set;

/** How far the deletion of an account is. */
public enum ErasureStatus {
    /** Nothing is deleted yet, and it can be taken back until it starts. */
    WAITING,
    RUNNING,
    /** One part went wrong. It tries again by itself for a while, or when somebody asks. */
    FAILED,
    DONE,
    CANCELLED;

    public static final Set<ErasureStatus> OPEN = Set.of(WAITING, RUNNING, FAILED);
}
