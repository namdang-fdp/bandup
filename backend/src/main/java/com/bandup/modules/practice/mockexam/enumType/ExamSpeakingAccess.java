package com.bandup.modules.practice.mockexam.enumType;

/** Whether a learner may open the speaking room, and if not, why. */
public enum ExamSpeakingAccess {
    AVAILABLE,
    /** No AI here, or the room is switched off for this learner. */
    OFF,
    /** The plan has no whole speaking session. */
    LOCKED,
    /** No uses left in this period. */
    EXHAUSTED,
    /** The free uses wait to be claimed. */
    CLAIM_REQUIRED
}
