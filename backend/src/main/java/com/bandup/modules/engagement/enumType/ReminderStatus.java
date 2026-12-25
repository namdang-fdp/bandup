package com.bandup.modules.engagement.enumType;

public enum ReminderStatus {
    SCHEDULED,
    SENT,
    /** Not wanted any more, or the account gets no mail. */
    SKIPPED,
    /** Could not be sent in time. */
    FAILED
}
