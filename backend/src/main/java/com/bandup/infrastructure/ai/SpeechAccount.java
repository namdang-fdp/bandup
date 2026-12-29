package com.bandup.infrastructure.ai;

/** The two keys of Azure Speech, as ai-service calls them. */
public enum SpeechAccount {
    /** F0. It takes one call at a time, and other projects of the owner use it too. */
    FREE,
    /** S0. Every second and every character costs money. */
    PAID
}
