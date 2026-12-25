package com.bandup.modules.content.importing.enumType;

/** JSON imports are COMPLETED at once. Imports by AI are EXTRACTING while they run. */
public enum ImportStatus {
    UPLOADED,
    EXTRACTING,
    NEEDS_REVIEW,
    COMPLETED,
    FAILED
}
