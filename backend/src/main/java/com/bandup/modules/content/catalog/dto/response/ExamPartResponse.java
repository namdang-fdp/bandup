package com.bandup.modules.content.catalog.dto.response;

import com.bandup.modules.content.catalog.enumType.QuestionType;

import java.util.Set;

/** One part of an exam and what may stand in it. Part practice takes any number of questions. */
public record ExamPartResponse(
        String code, int minQuestions, int maxQuestions, Set<QuestionType> questionTypes) {}
