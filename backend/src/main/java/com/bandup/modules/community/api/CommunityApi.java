package com.bandup.modules.community.api;

import java.util.Set;
import java.util.UUID;

/** What learners are to each other, for modules that let them meet. */
public interface CommunityApi {
    /** Accepted friends of this learner. */
    Set<UUID> friends(UUID userId);

    /**
     * Everyone who blocked this learner or was blocked by them. Neither side may see the other, and
     * nobody is told which of the two it was.
     */
    Set<UUID> blocked(UUID userId);
}
