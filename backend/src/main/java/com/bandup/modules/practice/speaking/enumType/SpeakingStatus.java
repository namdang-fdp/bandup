package com.bandup.modules.practice.speaking.enumType;

/** Only an ENDED session counts. A FAILED one was our fault, or never began, and cost nothing. */
public enum SpeakingStatus {
    CREATED,
    LIVE,
    ENDED,
    FAILED;

    public boolean open() {
        return this == CREATED || this == LIVE;
    }
}
