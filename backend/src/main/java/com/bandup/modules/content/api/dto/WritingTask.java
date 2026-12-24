package com.bandup.modules.content.api.dto;

/** One writing question with everything a learner reads for it. The type is a question type. */
public record WritingTask(String type, String prompt, boolean hasImage) {}
