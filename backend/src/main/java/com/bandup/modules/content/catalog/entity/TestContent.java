package com.bandup.modules.content.catalog.entity;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.catalog.enumType.TestDifficulty;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestTopic;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/** Everything an author writes in a test, as one value. Stored as JSON in a snapshot. */
public record TestContent(
        ExamCode examCode,
        TestKind kind,
        String title,
        String description,
        Integer durationSeconds,
        SourceType sourceType,
        String sourceRef,
        TestTopic topic,
        TestDifficulty difficulty,
        List<Section> sections) {
    public record Section(
            UUID id,
            Skill skill,
            String partCode,
            String title,
            String instructions,
            Integer durationSeconds,
            SectionContent content,
            List<Media> media,
            List<Group> groups) {}

    public record Group(
            UUID id,
            QuestionType questionType,
            String instructions,
            GroupContent content,
            List<Media> media,
            List<Item> questions) {}

    public record Item(
            UUID id,
            int number,
            BigDecimal points,
            QuestionPrompt prompt,
            AnswerKey answerKey,
            Explanation explanation,
            List<Media> media) {}

    public record Media(UUID id, MediaKind kind, String mimeType, String objectKey) {}
}
