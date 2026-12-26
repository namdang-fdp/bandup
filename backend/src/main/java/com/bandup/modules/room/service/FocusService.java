package com.bandup.modules.room.service;

import com.bandup.modules.room.entity.StudyTimer;
import com.bandup.modules.room.entity.StudyTimer.Shift;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Turns the clock into minutes of each learner. A minute counts while the clock runs, is in focus
 * and the learner is there. Nobody studies twice at the same time.
 */
public interface FocusService {
    /** The clock moved. The caller holds its lock. */
    void follow(StudyTimer timer, List<Shift> shifts);

    /** This learner starts alone, so whatever else they had running ends. */
    void takeOver(UUID userId, StudyTimer timer, Instant now);

    /** Somebody opened a room whose clock may be running. */
    void arrive(UUID userId, UUID roomId, Instant now);

    void leave(UUID userId, UUID roomId, Instant now);

    /**
     * A page answered.
     *
     * @param active whether the person touched it since the last time
     */
    void seen(UUID userId, Set<UUID> roomIds, boolean active, Instant now);

    /** Ends what everybody forgot, and tells other modules about finished focus. */
    void sweep(Instant now);
}
