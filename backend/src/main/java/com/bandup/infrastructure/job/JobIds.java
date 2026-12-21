package com.bandup.infrastructure.job;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

/** Stable JobRunr job IDs, so enqueueing the same work twice creates one job. */
public final class JobIds {

    private JobIds() {}

    /** The same {@code kind} and {@code id} always give the same job ID (name-based UUID). */
    public static UUID stable(String kind, UUID id) {
        return UUID.nameUUIDFromBytes((kind + ":" + id).getBytes(StandardCharsets.UTF_8));
    }
}
