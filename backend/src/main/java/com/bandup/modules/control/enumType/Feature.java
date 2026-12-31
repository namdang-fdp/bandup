package com.bandup.modules.control.enumType;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

/** The names are those of ControlApi. */
@Getter
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public enum Feature {
    ROOMS(null, true),
    CALLS(ROOMS, true),
    ALLEY(ROOMS, true),
    AI(null, false),
    SPEAKING_ROOM(AI, true),
    WRITING_GRADING(AI, true),
    IDEA_FEEDBACK(AI, true),
    SHADOWING(AI, true),
    TEST_IMPORT(AI, true),
    TEST_GENERATION(AI, true),
    TRANSCRIPT_DRAFT(AI, true),
    /** Does nothing since BAND-147. The version before still reads it. */
    WORD_MEANINGS(AI, true),
    TOM(AI, true),
    MOCK_EXAM(null, true),
    SIGN_UP(null, false);

    /** Closed together with this one. */
    Feature parent;

    /** Whether it can be open for chosen people only. */
    boolean personal;
}
