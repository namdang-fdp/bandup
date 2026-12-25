package com.bandup.modules.community.enumType;

public enum FriendshipStatus {
    PENDING,
    ACCEPTED,
    /** Only the one who declined knows; the other still sees a request that was sent. */
    DECLINED,
    /** Nothing between the two. The row stays, for its lock and for quietUntil. */
    ENDED
}
