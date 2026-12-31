package com.bandup.modules.vocabulary.enumType;

public enum WordSoundStatus {
    PENDING,
    READY,
    /** Given up after too many tries, until the voice changes. */
    FAILED
}
