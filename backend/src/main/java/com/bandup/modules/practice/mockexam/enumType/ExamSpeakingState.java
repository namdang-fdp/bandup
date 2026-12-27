package com.bandup.modules.practice.mockexam.enumType;

/** Where the speaking part of an exam stands once the papers are handed in. */
public enum ExamSpeakingState {
    /** It can be spoken now, unless the access says otherwise. */
    READY,
    /** A room is open. */
    OPEN,
    GRADING,
    GRADED,
    /** Spoken, but the grading failed. Asking again is free. */
    GRADING_FAILED,
    SKIPPED,
    /** Nobody spoke in time. */
    EXPIRED
}
