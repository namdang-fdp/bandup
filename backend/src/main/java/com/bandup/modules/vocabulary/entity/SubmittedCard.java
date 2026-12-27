package com.bandup.modules.vocabulary.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UuidGenerator;
import org.hibernate.type.SqlTypes;

import java.util.List;
import java.util.UUID;

/** One card of a {@link DeckSubmission}. Has no owner and no progress. */
@Entity
@Immutable
@Table(schema = "vocabulary", name = "deck_submission_card")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SubmittedCard {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "submission_id")
    private DeckSubmission submission;

    private String term;
    private String meaningVi;
    private String partOfSpeech;
    private String ipa;
    private String exampleEn;
    private String exampleVi;

    @JdbcTypeCode(SqlTypes.JSON)
    private List<String> collocations;

    public SubmittedCard(DeckSubmission submission, VocabItem item) {
        this.submission = submission;
        term = item.getTerm();
        meaningVi = item.getMeaningVi();
        partOfSpeech = item.getPartOfSpeech();
        ipa = item.getIpa();
        exampleEn = item.getExampleEn();
        exampleVi = item.getExampleVi();
        collocations = item.getCollocations() == null ? List.of() : item.getCollocations();
    }
}
