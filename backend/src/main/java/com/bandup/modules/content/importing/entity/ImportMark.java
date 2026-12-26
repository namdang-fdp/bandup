package com.bandup.modules.content.importing.entity;

import com.bandup.modules.content.importing.enumType.ImportMarkCode;

/**
 * A place by its position: the ids of parts and questions change with every save.
 *
 * @param group position in the part, from 0; null for the part itself
 * @param question number of the question; null for the group itself
 * @param text the words in question
 */
public record ImportMark(
        ImportMarkCode code, String partCode, Integer group, Integer question, String text) {}
