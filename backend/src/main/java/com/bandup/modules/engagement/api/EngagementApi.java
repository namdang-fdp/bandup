package com.bandup.modules.engagement.api;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;

public interface EngagementApi {
    /** Those of them who ever finished something that counts as learning. */
    Set<UUID> learned(Collection<UUID> userIds);
}
