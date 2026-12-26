package com.bandup.modules.vocabulary.enumType;

/** How an answer was given. A new game adds its own value here and in the database. */
public enum ReviewActivity {
    FLASHCARD,
    CHOICE,
    TYPING,
    /** Typing the word that is missing in its example sentence. */
    CLOZE
}
