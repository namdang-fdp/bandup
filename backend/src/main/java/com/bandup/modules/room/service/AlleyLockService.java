package com.bandup.modules.room.service;

import java.util.UUID;

/** Takes the microphone and the chat of the alley from somebody several people reported. */
public interface AlleyLockService {
    boolean isLocked(UUID userId);

    /** Refuses with ALLEY_LOCKED. */
    void requireOpen(UUID userId);

    /** After a report about them. */
    void review(UUID userId);

    /** After an administrator handled a report about them: the last one gives everything back. */
    void settle(UUID userId);

    /** Without waiting for the reports. */
    void lift(UUID userId);
}
