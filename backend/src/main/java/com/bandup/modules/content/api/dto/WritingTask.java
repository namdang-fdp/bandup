package com.bandup.modules.content.api.dto;

import java.util.List;

/**
 * One writing question with everything a learner reads for it. The type is a question type.
 *
 * @param images short links to its pictures, for the AI service only
 */
public record WritingTask(String type, String prompt, List<String> images) {}
