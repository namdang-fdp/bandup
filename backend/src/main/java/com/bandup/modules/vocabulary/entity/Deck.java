package com.bandup.modules.vocabulary.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.vocabulary.enumType.DeckVisibility;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

/** Has no list of its words: the database deletes them along with the deck. */
@Entity
@Table(schema = "vocabulary", name = "deck")
@Getter
@Setter
public class Deck extends BaseEntity {
    private UUID ownerId;
    private String title;
    private String description;

    @Enumerated(EnumType.STRING)
    private DeckVisibility visibility = DeckVisibility.PRIVATE;

    /** Copies of a deck name the same file. */
    private String coverObjectKey;

    /** The owner's fastest matching game; null before the first. */
    private Integer matchBestMs;
}
