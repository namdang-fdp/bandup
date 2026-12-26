package com.bandup.modules.room.enumType;

/** Why a page is no longer in the call. */
public enum CallEnd {
    LEFT,
    /** The same person entered a call from another page. */
    MOVED,
    REMOVED,
    SILENT,
    LOCKED,
    /** Everybody's calls stop until next month. */
    PAUSED,
    FAILED
}
