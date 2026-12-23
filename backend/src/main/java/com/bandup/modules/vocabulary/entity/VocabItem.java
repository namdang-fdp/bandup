package com.bandup.modules.vocabulary.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.vocabulary.enumType.VocabSource;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;
import java.util.UUID;

/** One card of a deck: a word or phrase and what the learner wants to remember about it. */
@Entity
@Table(schema = "vocabulary", name = "vocab_item")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class VocabItem extends BaseEntity {
    @Setter(AccessLevel.NONE)
    private UUID ownerId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "deck_id")
    @Setter(AccessLevel.NONE)
    private Deck deck;

    private String term;
    private String meaningVi;
    private String partOfSpeech;
    private String ipa;
    private String exampleEn;
    private String exampleVi;

    @JdbcTypeCode(SqlTypes.JSON)
    private List<String> collocations;

    @Enumerated(EnumType.STRING)
    private VocabSource source = VocabSource.MANUAL;

    public VocabItem(Deck deck) {
        this.deck = deck;
        this.ownerId = deck.getOwnerId();
    }
}
