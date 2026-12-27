package com.bandup.modules.intake.enumType;

public enum ActionStatus {
    RUNNING,
    COMPLETED,
    /** Stopped without an answer for some items. Starting again takes the rest. */
    FAILED
}
