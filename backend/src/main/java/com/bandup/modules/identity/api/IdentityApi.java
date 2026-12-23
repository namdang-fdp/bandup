package com.bandup.modules.identity.api;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

public interface IdentityApi {
    /** Names by user id. Unknown ids are left out. */
    Map<UUID, String> displayNames(Collection<UUID> userIds);
}
