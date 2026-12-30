package com.bandup.common.standing;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/**
 * What learners have reached, for the signs over their heads in the alley. The engagement module
 * answers and the room module asks. It is here because engagement listens to the events of room, so
 * room cannot call it.
 */
public interface LearnerStandings {
    /** By user id, for each of them. */
    Map<UUID, Standing> standings(Collection<UUID> userIds);
}
