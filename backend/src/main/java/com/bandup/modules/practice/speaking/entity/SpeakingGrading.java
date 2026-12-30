package com.bandup.modules.practice.speaking.entity;

import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.entity.GradingFeedback;
import com.bandup.modules.practice.scoring.enumType.GradingStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.SQLRestriction;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * One try to grade a session, in the table that essays use too. Its id is also the request id for
 * the AI service. Kept forever with its rubric, prompt version and model, to compare with human
 * examiners.
 */
@Entity
@Table(schema = "practice", name = "ai_grading")
@SQLRestriction("kind = 'SPEAKING'")
@Getter
@Setter
public class SpeakingGrading {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "speaking_session_id")
    private SpeakingSession session;

    @Enumerated(EnumType.STRING)
    private Skill kind = Skill.SPEAKING;

    @Enumerated(EnumType.STRING)
    private GradingStatus status = GradingStatus.QUEUED;

    private String rubricCode;

    /** The language of the feedback when it was asked for, so that every retry sends the same. */
    private String language;

    private String model;
    private Integer promptVersion;

    @JdbcTypeCode(SqlTypes.JSON)
    private List<SpeakingMark> criteria;

    @JdbcTypeCode(SqlTypes.JSON)
    private GradingFeedback feedback;

    private BigDecimal overallScore;

    /** Null when it was graded before answers got feedback of their own. */
    @JdbcTypeCode(SqlTypes.JSON)
    private List<AnswerFeedback> answers;

    /** The answer to look at first. */
    private Integer weakestTurn;

    /** Set while feedback that was missing is asked for again: the request id for the service. */
    private UUID answersRequestId;

    private Instant answersRequestedAt;

    /** A short code, never content. */
    private String error;

    private Instant requestedAt;
    private Instant completedAt;

    public void endAnswersRequest() {
        answersRequestId = null;
        answersRequestedAt = null;
    }
}
