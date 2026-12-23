package com.bandup.modules.content.catalog.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.content.catalog.enumType.QuestionType;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(schema = "content", name = "question_group")
@Getter
@Setter
public class QuestionGroup extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "section_id")
    @Setter(AccessLevel.PACKAGE)
    private TestSection section;

    @Setter(AccessLevel.PACKAGE)
    private int orderIndex;

    @Enumerated(EnumType.STRING)
    private QuestionType questionType;

    private String instructions;

    @JdbcTypeCode(SqlTypes.JSON)
    private GroupContent content;

    @OneToMany(mappedBy = "group", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex")
    @BatchSize(size = 100)
    @Setter(AccessLevel.NONE)
    private List<Question> questions = new ArrayList<>();

    @OneToMany(mappedBy = "group", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex")
    @BatchSize(size = 100)
    @Setter(AccessLevel.NONE)
    private List<MediaAsset> media = new ArrayList<>();

    public void addQuestion(Question question) {
        question.setGroup(this);
        question.setOrderIndex(questions.size());
        questions.add(question);
    }

    public void addMedia(MediaAsset asset) {
        asset.setGroup(this);
        asset.setOrderIndex(media.size());
        media.add(asset);
    }

    QuestionGroup copy() {
        var copy = new QuestionGroup();
        copy.questionType = questionType;
        copy.instructions = instructions;
        copy.content = content;
        questions.forEach(question -> copy.addQuestion(question.copy()));
        media.forEach(asset -> copy.addMedia(asset.copy()));
        return copy;
    }
}
