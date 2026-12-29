package com.bandup.modules.practice.speaking.enumType;

/** Why somebody is no longer in the queue. The browser knows these names. */
public enum QueueExit {
    /** They are in the room. */
    ENTERED,
    LEFT,
    /** Called twice without an answer. */
    MISSED,
    /** No page was connected for too long. */
    ABSENT,
    /** The room was full after all, too many times. */
    BUSY,
    /** The room was switched off, or the budget of the month is used up. */
    CLOSED
}
