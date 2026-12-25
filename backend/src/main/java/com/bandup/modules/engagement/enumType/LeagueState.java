package com.bandup.modules.engagement.enumType;

public enum LeagueState {
    /** The learner is hidden, so they see nobody either. */
    HIDDEN,
    /** Not taking part. */
    OUT,
    /** Too few learners take part. */
    WAITING,
    /** Taking part, but not in a group yet. */
    PLACING,
    OPEN
}
