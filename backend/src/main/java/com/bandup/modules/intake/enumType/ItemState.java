package com.bandup.modules.intake.enumType;

public enum ItemState {
    PENDING,
    /** It has content of its own now. Ask the handler what became of it. */
    CREATED,
    REJECTED
}
