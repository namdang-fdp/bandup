package com.bandup.modules.vocabulary.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.vocabulary.enumType.ReviewDirection;
import com.bandup.modules.vocabulary.enumType.VocabSource;
import com.bandup.modules.vocabulary.enumType.WordLevel;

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
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.ArrayList;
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

    @JdbcTypeCode(SqlTypes.JSON)
    private List<String> wordFamily = List.of();

    @JdbcTypeCode(SqlTypes.JSON)
    private List<String> synonyms = List.of();

    @JdbcTypeCode(SqlTypes.JSON)
    private List<String> antonyms = List.of();

    @Enumerated(EnumType.STRING)
    private WordLevel level;

    private String topic;

    /** Where the word was met, and in which book or page. */
    private String sourceSentence;

    private String sourceRef;

    @Enumerated(EnumType.STRING)
    private VocabSource source = VocabSource.MANUAL;

    /** One per direction. */
    @OneToMany(mappedBy = "item", cascade = CascadeType.PERSIST)
    @OrderBy("direction")
    @Setter(AccessLevel.NONE)
    private List<ReviewState> states = new ArrayList<>();

    public VocabItem(Deck deck) {
        this.deck = deck;
        this.ownerId = deck.getOwnerId();
        for (var direction : ReviewDirection.values()) states.add(new ReviewState(this, direction));
    }

    public ReviewState state(ReviewDirection direction) {
        return states.stream()
                .filter(state -> state.getDirection() == direction)
                .findFirst()
                .orElseThrow();
    }
}
