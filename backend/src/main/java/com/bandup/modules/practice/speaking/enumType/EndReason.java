package com.bandup.modules.practice.speaking.enumType;

/** The names of ai-service, plus EXPIRED for a session that nobody finished. */
public enum EndReason {
    COMPLETED,
    TIME_UP,
    LEFT,
    DISCONNECTED,
    REVOKED,
    BUSY,
    FAILED,
    EXPIRED;

    /** Not the learner's doing, so whatever was said costs nothing. */
    public boolean ours() {
        return this == BUSY || this == FAILED || this == EXPIRED;
    }
}
