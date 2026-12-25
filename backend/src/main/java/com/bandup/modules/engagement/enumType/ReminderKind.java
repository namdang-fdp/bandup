package com.bandup.modules.engagement.enumType;

/** What a reminder says; auth has a mail for each. */
public enum ReminderKind {
    /** There is a streak and nothing was studied today. */
    STREAK_RISK,
    /** Studied today, but less than the goal. */
    GOAL_UNMET,
    /** No streak and nothing studied today. */
    START,
    /** The last one before they stop, until the learner studies again. */
    LAST
}
