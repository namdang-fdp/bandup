package com.bandup.modules.monitor.enumType;

public enum AlertKind {
    /** Money of AI this month against the budget. */
    AI_MONEY,
    CALL_GB,
    SPEECH_HOURS,
    /** A limit of the paid Azure Speech key was reached. Told once for each limit and month. */
    SPEECH_MONEY,
    ERRORS,
    SLOW_ROUTE,
    JOBS,
    SIGN_INS,
    SERVICE,
    /** Opened and closed at once: it is a note about one order. */
    PAYMENT
}
