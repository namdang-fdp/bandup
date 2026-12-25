package com.bandup.modules.content.importing.enumType;

public enum ImportStep {
    /** Files become text. */
    READING,
    /** Pages without letters of their own are read from their pictures. */
    TRANSCRIBING,
    /** Where each part and its answers are. */
    OUTLINE,
    /** One part after another. */
    COPYING
}
