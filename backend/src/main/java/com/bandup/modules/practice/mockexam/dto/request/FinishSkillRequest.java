package com.bandup.modules.practice.mockexam.dto.request;

import com.bandup.modules.practice.attempt.dto.request.SaveAnswersRequest.AnswerItem;
import com.bandup.modules.practice.enumType.Skill;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** Names the skill, so pressing twice never hands in the one after it. */
public record FinishSkillRequest(
        @NotNull Skill skill,
        @Size(max = 100)
                @Schema(
                        description =
                                "What was not saved yet. Saved in the same step, or not at all")
                List<@NotNull @Valid AnswerItem> answers) {
    public FinishSkillRequest {
        answers = answers == null ? List.of() : answers;
    }
}
