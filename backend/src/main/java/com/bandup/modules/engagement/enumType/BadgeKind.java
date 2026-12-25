package com.bandup.modules.engagement.enumType;

/** What a badge counts. Each of these only grows, so the order of events does not matter. */
public enum BadgeKind {
    /** Days of the longest streak. */
    STREAK,
    /** Different cards. */
    WORDS,
    /** Different tests. */
    TESTS,
    /** Different sentences, dictation and shadowing apart. */
    SENTENCES,
    XP
}
