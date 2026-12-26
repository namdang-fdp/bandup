package com.bandup.modules.content.importing.enumType;

/** What a person has to look at after an import. */
public enum ImportMarkCode {
    /** These words are not in the text of the files. */
    NOT_IN_SOURCE,
    /** The answer does not stand next to the number of its question in the files. */
    ANSWER_UNCONFIRMED,
    /** The files hold no answers for this part, so all of them are empty. */
    NO_ANSWERS,
    /** A picture belongs here. */
    IMAGE,
    UNREADABLE,
    /** Another number of questions than this part has in the exam. */
    QUESTION_COUNT
}
