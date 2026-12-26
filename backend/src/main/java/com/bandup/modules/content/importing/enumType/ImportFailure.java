package com.bandup.modules.content.importing.enumType;

/** Why an import made no draft. The names of the FILE codes come from ai-service. */
public enum ImportFailure {
    FILE_TYPE,
    FILE_BROKEN,
    FILE_LOCKED,
    FILE_PAGES,
    FILE_TOO_LONG,
    FILE_TOO_DETAILED,
    FILE_TOO_SLOW,
    /** All files together are too long. */
    TOO_LONG,
    NO_TEXT,
    /** Text, but no part of a test in it. */
    NO_TEST,
    TOO_MANY_DRAFTS,
    AI_FAILED,
    TIMEOUT;

    public static ImportFailure of(String code) {
        for (var failure : values()) if (failure.name().equals(code)) return failure;
        return AI_FAILED;
    }
}
