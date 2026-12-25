package com.bandup.modules.vocabulary.enumType;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/** What a learner can aim at. The exam ends at C1, but its learners see the next step as well. */
@Getter
@RequiredArgsConstructor
public enum IdeaLevel {
    B1("B2"),
    B2("C1"),
    C1("C2");

    private final String next;
}
