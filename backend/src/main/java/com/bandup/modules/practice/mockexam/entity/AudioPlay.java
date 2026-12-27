package com.bandup.modules.practice.mockexam.entity;

import java.time.Instant;
import java.util.UUID;

/**
 * A recording that was started. It goes on from there, whatever happens to the browser.
 *
 * @param startedAtMs a number, because the JSON mapper of Hibernate knows no Instant
 */
public record AudioPlay(UUID mediaId, long startedAtMs) {
    public Instant startedAt() {
        return Instant.ofEpochMilli(startedAtMs);
    }
}
