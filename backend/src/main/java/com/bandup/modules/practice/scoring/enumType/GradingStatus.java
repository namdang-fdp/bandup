package com.bandup.modules.practice.scoring.enumType;

/** Only a FAILED grading can be asked for again; it cost nothing. */
public enum GradingStatus {
    QUEUED,
    SUCCEEDED,
    FAILED
}
