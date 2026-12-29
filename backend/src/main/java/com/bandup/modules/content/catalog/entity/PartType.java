package com.bandup.modules.content.catalog.entity;

import com.bandup.modules.content.catalog.enumType.QuestionType;

import java.util.UUID;

/** Query result: a kind of question some group of the part has. */
public record PartType(UUID sectionId, QuestionType type) {}
