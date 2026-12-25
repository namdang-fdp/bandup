package com.bandup.modules.community.event;

import java.util.UUID;

/**
 * What two learners are to each other now, published whenever that changes. Events may come twice,
 * late or in another order: keep the highest {@code revision} of a pair and ignore the rest.
 * Turning a public page off publishes nothing, so ask for the learners' cards when showing them.
 *
 * @param userId the smaller of the two ids, so a pair is always written the same way
 * @param blocked at least one of them blocked the other; they are not friends then
 */
public record FriendshipChangedEvent(
        UUID id, UUID userId, UUID otherId, boolean friends, boolean blocked, int revision) {}
