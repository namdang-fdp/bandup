package com.bandup.modules.engagement.service;

import com.bandup.modules.engagement.dto.response.LeagueResponse;

import java.time.Instant;
import java.util.UUID;

/** Everything here shows and ranks only learners who are visible at that moment. */
public interface LeagueService {
    LeagueResponse get(UUID actorId, Instant now);

    /** Again and again until the learner leaves or studies nothing for a whole week. */
    LeagueResponse join(UUID actorId, Instant now);

    LeagueResponse leave(UUID actorId, Instant now);

    /**
     * Closes the week when it is time, opens the next one and finds groups for those without. Doing
     * it again, or twice at once, changes nothing.
     */
    void settle(Instant now);

    /** The smaller id comes first. An older revision than the known one is ignored. */
    void changeFriendship(
            UUID userId, UUID otherId, boolean friends, boolean blocked, int revision);
}
