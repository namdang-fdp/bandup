package com.bandup.modules.practice.attempt.entity;

import java.util.List;

/** Option keys for a picked answer, text for a typed or written one. */
public record AnswerContent(List<String> choices, String text) {}
