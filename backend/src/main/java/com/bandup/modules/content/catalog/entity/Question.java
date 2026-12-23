package com.bandup.modules.content.catalog.entity;

import com.bandup.infrastructure.persistence.BaseEntity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(schema = "content", name = "question")
@Getter
@Setter
public class Question extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "group_id")
    @Setter(AccessLevel.PACKAGE)
    private QuestionGroup group;

    @Setter(AccessLevel.PACKAGE)
    private int orderIndex;

    /** The first number it takes on the paper. */
    private int number;

    @JdbcTypeCode(SqlTypes.JSON)
    private QuestionPrompt prompt;

    @JdbcTypeCode(SqlTypes.JSON)
    private AnswerKey answerKey;

    @JdbcTypeCode(SqlTypes.JSON)
    private Explanation explanation;

    private BigDecimal points;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex")
    @BatchSize(size = 100)
    @Setter(AccessLevel.NONE)
    private List<MediaAsset> media = new ArrayList<>();

    public void addMedia(MediaAsset asset) {
        asset.setQuestion(this);
        asset.setOrderIndex(media.size());
        media.add(asset);
    }

    Question copy() {
        var copy = new Question();
        copy.number = number;
        copy.prompt = prompt;
        copy.answerKey = answerKey;
        copy.explanation = explanation;
        copy.points = points;
        media.forEach(asset -> copy.addMedia(asset.copy()));
        return copy;
    }
}
