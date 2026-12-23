package com.bandup.modules.practice.scoring.entity;

import java.math.BigDecimal;
import java.util.UUID;

/** What one answer earned. It is correct when it earned everything the question gives. */
public record AnswerMark(UUID questionId, boolean correct, BigDecimal points) {}
