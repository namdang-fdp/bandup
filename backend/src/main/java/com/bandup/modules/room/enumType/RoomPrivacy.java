package com.bandup.modules.room.enumType;

/** Who may find a room and walk in. An invitation opens any of them. */
public enum RoomPrivacy {
    PUBLIC,
    /** Friends of the host. The code does not let anybody else in. */
    FRIENDS,
    /** Whoever has the code. */
    PRIVATE
}
