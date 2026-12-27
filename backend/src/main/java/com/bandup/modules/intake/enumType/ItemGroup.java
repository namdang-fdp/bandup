package com.bandup.modules.intake.enumType;

/** What a reviewer has to do with an item. */
public enum ItemGroup {
    PENDING,
    REJECTED,
    /** The machine noticed something, or somebody edited it after the machine looked. */
    NEEDS_REVIEW,
    PASSED
}
