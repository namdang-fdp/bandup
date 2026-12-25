package com.bandup.modules.engagement.service;

import com.bandup.modules.engagement.enumType.ActivitySource;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface ActivityService {
    /** One answer, or a whole attempt with all of its answers. */
    record Piece(Instant at, long millis, int answers) {}

    /**
     * Adds one source to the days it belongs to on the learner's clock. The same source counts
     * once, however often and in whatever order it arrives.
     */
    void record(ActivitySource source, UUID sourceId, UUID userId, List<Piece> pieces);
}
