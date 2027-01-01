package com.bandup.modules.content.catalog.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.catalog.enumType.TestDifficulty;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.catalog.enumType.TestTopic;

import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.BatchSize;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** One exam paper. Only a DRAFT may change; learners see PUBLISHED and ARCHIVED ones. */
@Entity
@Table(schema = "content", name = "test")
@Getter
@Setter
public class ExamTest extends BaseEntity {
    @Enumerated(EnumType.STRING)
    private ExamCode examCode;

    @Enumerated(EnumType.STRING)
    private TestKind kind;

    private String title;
    private String description;
    private Integer durationSeconds;

    @Enumerated(EnumType.STRING)
    private TestStatus status = TestStatus.DRAFT;

    @Enumerated(EnumType.STRING)
    private SourceType sourceType;

    private String sourceRef;

    /** Null when nobody said. A full test is often about many things. */
    @Enumerated(EnumType.STRING)
    private TestTopic topic;

    @Enumerated(EnumType.STRING)
    private TestDifficulty difficulty;

    /** Such as "Cambridge IELTS 18"; null when it is from no book. */
    private String book;

    private Integer bookTest;

    private UUID derivedFromTestId;
    private UUID createdBy;
    private Instant publishedAt;

    /** The item of a package it came from, the same in every later version. */
    private UUID intakeItemId;

    /**
     * Goes up with every save, so a save based on an older copy can be refused. A new version
     * counts on from the one before.
     */
    private int editVersion;

    @OneToMany(mappedBy = "test", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex")
    @BatchSize(size = 100)
    @Setter(AccessLevel.NONE)
    private List<TestSection> sections = new ArrayList<>();

    /** See QuestionPrintPolicy. */
    @ElementCollection
    @CollectionTable(
            schema = "content",
            name = "question_print",
            joinColumns = @JoinColumn(name = "test_id"))
    @Column(name = "hash")
    @Setter(AccessLevel.NONE)
    private Set<UUID> prints = new HashSet<>();

    /** Which rules made the prints; 0 for none. */
    @Setter(AccessLevel.NONE)
    private int printsVersion;

    /** Learners may read it. A replaced version stays readable for those who took it. */
    public boolean isVisible() {
        return status == TestStatus.PUBLISHED || status == TestStatus.ARCHIVED;
    }

    /** The server decides this for good: learners must know what they practise with. */
    public boolean isAiGenerated() {
        return sourceType == SourceType.AI_GENERATED;
    }

    /**
     * Replaces the whole tree. Hibernate inserts before it deletes, so a stored test must first be
     * emptied and flushed, or the new rows collide on their order.
     */
    public void replaceSections(List<TestSection> replacement) {
        sections.clear();
        for (var section : replacement) {
            section.setTest(this);
            section.setOrderIndex(sections.size());
            sections.add(section);
        }
    }

    public void setPrints(Set<UUID> found, int version) {
        prints.clear();
        prints.addAll(found);
        printsVersion = version;
    }

    /** The next version, without its content. */
    public ExamTest next(UUID author) {
        var draft = new ExamTest();
        draft.sourceType = sourceType;
        draft.derivedFromTestId = getId();
        draft.createdBy = author;
        draft.intakeItemId = intakeItemId;
        draft.editVersion = editVersion;
        return draft;
    }

    /** A draft of the next version. It shares the stored files, never the rows. */
    public ExamTest revise(UUID author) {
        var draft = next(author);
        draft.examCode = examCode;
        draft.kind = kind;
        draft.title = title;
        draft.description = description;
        draft.durationSeconds = durationSeconds;
        draft.sourceRef = sourceRef;
        draft.topic = topic;
        draft.difficulty = difficulty;
        draft.book = book;
        draft.bookTest = bookTest;
        draft.replaceSections(sections.stream().map(TestSection::copy).toList());
        return draft;
    }
}
