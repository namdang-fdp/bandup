package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.dto.request.AddIdeaQuestionsRequest;
import com.bandup.modules.vocabulary.enumType.IdeaKind;
import com.bandup.modules.vocabulary.enumType.IdeaQuestionStatus;
import com.bandup.modules.vocabulary.enumType.IdeaTopic;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

/** Only its status changes: answers point at its text. Better words are a new question. */
@Entity
@Table(schema = "vocabulary", name = "idea_question")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class IdeaQuestion {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private int position;

    @Enumerated(EnumType.STRING)
    private IdeaTopic topic;

    @Enumerated(EnumType.STRING)
    private IdeaKind kind;

    private String promptEn;
    private String promptVi;

    @Enumerated(EnumType.STRING)
    @Setter
    private IdeaQuestionStatus status;

    /** Null when it was written on the web. */
    private UUID intakeItemId;

    @CreationTimestamp private Instant createdAt;

    public IdeaQuestion(
            int position,
            AddIdeaQuestionsRequest.Question question,
            IdeaQuestionStatus status,
            UUID intakeItemId) {
        this.position = position;
        topic = question.topic();
        kind = question.kind();
        promptEn = question.promptEn();
        promptVi = question.promptVi();
        this.status = status;
        this.intakeItemId = intakeItemId;
    }
}
