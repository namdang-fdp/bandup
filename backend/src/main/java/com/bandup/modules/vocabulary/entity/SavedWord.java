package com.bandup.modules.vocabulary.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.vocabulary.enumType.SavedWordStatus;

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

import java.time.Instant;
import java.util.UUID;

/** A word somebody saved while reading, from the moment they handed in. Never log its text. */
@Entity
@Table(schema = "vocabulary", name = "saved_word")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SavedWord extends BaseEntity {
    private UUID ownerId;
    private UUID attemptId;
    private UUID testId;
    private String partCode;

    /** As in the marks of the attempt. */
    private String term;

    private String sentence;
    private int start;

    @Enumerated(EnumType.STRING)
    private SavedWordStatus status = SavedWordStatus.NEEDS_MEANING;

    /** Null without a card, and once the card was deleted. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vocab_item_id")
    private VocabItem item;

    /** Null unless AI was asked, which has ended. */
    private Instant askedAt;

    /** Its card has the first of several meanings, and the learner has not looked at them yet. */
    private boolean needsCheck;

    public SavedWord(
            UUID ownerId,
            UUID attemptId,
            UUID testId,
            String partCode,
            String term,
            String sentence,
            int start) {
        this.ownerId = ownerId;
        this.attemptId = attemptId;
        this.testId = testId;
        this.partCode = partCode;
        this.term = term;
        this.sentence = sentence;
        this.start = start;
    }

    /** A deck without room keeps nothing, so the word goes on needing a place. */
    public void settle(KeptWord kept) {
        item = kept.item();
        status =
                item == null
                        ? SavedWordStatus.NEEDS_MEANING
                        : kept.before() ? SavedWordStatus.KNOWN_BEFORE : SavedWordStatus.READY;
    }

    /** Has a card whose meaning was one of several. */
    public void remind() {
        needsCheck = status == SavedWordStatus.READY;
    }

    public void check() {
        needsCheck = false;
    }

    public void giveUp() {
        if (status == SavedWordStatus.WAITING) status = SavedWordStatus.NEEDS_MEANING;
    }
}
