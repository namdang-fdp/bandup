package com.bandup.modules.engagement.service;

import com.bandup.modules.engagement.enumType.ActivitySource;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface ActivityService {
    /**
     * One answer, or a whole attempt with all of its answers.
     *
     * @param item the card, sentence or test, which gives its {@code xp} once a day
     */
    record Piece(Instant at, long millis, int answers, String item, int xp) {}

    /**
     * Adds one source to the days it belongs to on the learner's clock. The same source counts
     * once, however often and in whatever order it arrives.
     */
    void record(ActivitySource source, UUID sourceId, UUID userId, List<Piece> pieces);

    /**
     * Focus on the clock of a study room, split at midnight on the learner's clock. Once a day
     * holds a few minutes of it, the learner studied that day. It gives no minutes and no XP, as
     * words and tests done meanwhile count on their own.
     */
    void recordFocus(UUID sourceId, UUID userId, Instant startedAt, Instant endedAt);
}
