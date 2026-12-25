package com.bandup.modules.content.generation.enumType;

/** Why there is no draft. */
public enum GenerationFailure {
    /** Every version broke a rule of the exam. */
    BROKE_RULES,
    /** The last version had a long run of words from a sample. */
    SAMPLE_COPIED,
    TOO_MANY_DRAFTS,
    AI_FAILED,
    TIMEOUT
}
