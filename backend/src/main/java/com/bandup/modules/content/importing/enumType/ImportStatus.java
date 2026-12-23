package com.bandup.modules.content.importing.enumType;

/** JSON imports are COMPLETED at once. The other states belong to imports that read files. */
public enum ImportStatus {
    UPLOADED,
    EXTRACTING,
    NEEDS_REVIEW,
    COMPLETED,
    FAILED
}
