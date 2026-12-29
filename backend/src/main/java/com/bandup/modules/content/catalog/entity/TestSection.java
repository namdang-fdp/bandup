package com.bandup.modules.content.catalog.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestTopic;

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
import java.util.Optional;

@Entity
@Table(schema = "content", name = "section")
@Getter
@Setter
public class TestSection extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "test_id")
    @Setter(AccessLevel.PACKAGE)
    private ExamTest test;

    @Setter(AccessLevel.PACKAGE)
    private int orderIndex;

    @Enumerated(EnumType.STRING)
    private Skill skill;

    private String partCode;
    private String title;
    private String instructions;
    private Integer durationSeconds;

    /** What the part is about, when somebody said. Not part of a draft as its author sends it. */
    @Enumerated(EnumType.STRING)
    private TestTopic topic;

    @JdbcTypeCode(SqlTypes.JSON)
    private SectionContent content;

    @OneToMany(mappedBy = "section", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex")
    @BatchSize(size = 100)
    @Setter(AccessLevel.NONE)
    private List<QuestionGroup> groups = new ArrayList<>();

    @OneToMany(mappedBy = "section", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex")
    @BatchSize(size = 100)
    @Setter(AccessLevel.NONE)
    private List<MediaAsset> media = new ArrayList<>();

    public void addGroup(QuestionGroup group) {
        group.setSection(this);
        group.setOrderIndex(groups.size());
        groups.add(group);
    }

    public void addMedia(MediaAsset asset) {
        asset.setSection(this);
        asset.setOrderIndex(media.size());
        media.add(asset);
    }

    public Optional<MediaAsset> cover() {
        return media.stream().filter(asset -> asset.getKind() == MediaKind.COVER).findFirst();
    }

    /** What belongs to the questions. */
    public List<MediaAsset> getPaperMedia() {
        return media.stream().filter(asset -> asset.getKind() != MediaKind.COVER).toList();
    }

    TestSection copy() {
        var copy = new TestSection();
        copy.skill = skill;
        copy.partCode = partCode;
        copy.title = title;
        copy.instructions = instructions;
        copy.durationSeconds = durationSeconds;
        copy.topic = topic;
        copy.content = content;
        groups.forEach(group -> copy.addGroup(group.copy()));
        media.forEach(asset -> copy.addMedia(asset.copy()));
        return copy;
    }
}
