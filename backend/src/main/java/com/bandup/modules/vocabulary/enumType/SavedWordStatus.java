package com.bandup.modules.vocabulary.enumType;

/** What became of a word that was saved while reading. */
public enum SavedWordStatus {
    /** AI was asked what it means. */
    WAITING,
    /** It has a card that was made for it. */
    READY,
    /** Nobody knew it; the learner writes the meaning. */
    NEEDS_MEANING,
    /** The learner had a card with this word already. */
    KNOWN_BEFORE
}
