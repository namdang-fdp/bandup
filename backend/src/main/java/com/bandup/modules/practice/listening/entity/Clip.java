package com.bandup.modules.practice.listening.entity;

import com.bandup.modules.practice.listening.enumType.ClipMediaKind;
import com.bandup.modules.practice.listening.enumType.ClipSource;
import com.bandup.modules.practice.listening.enumType.ClipTiming;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

/** A copy of what content has, cut into sentences. The id is the one content uses. */
@Entity
@Table(schema = "practice", name = "clip")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Clip {
    @Id
    @Setter(AccessLevel.NONE)
    private UUID id;

    private UUID sourceId;
    private Instant sourceVersion;

    @Enumerated(EnumType.STRING)
    private ClipSource source;

    private String title;
    private String testTitle;
    private String partCode;
    private String topic;
    private String level;
    private String sourceName;
    private String sourceUrl;

    @Enumerated(EnumType.STRING)
    private ClipMediaKind mediaKind;

    private boolean burnedInCaptions;
    private String transcriptHash;
    private Integer durationMs;

    @Enumerated(EnumType.STRING)
    private ClipTiming timing;

    /** Changes together with the sentences, so it also tells whether they are still the same. */
    private UUID preparationId;

    /** Rounds of translation that ended with sentences still missing. */
    private int translationTries;

    private boolean open;
    private Instant publishedAt;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant createdAt;

    @UpdateTimestamp private Instant updatedAt;

    public Clip(UUID id) {
        this.id = id;
    }

    /** Nothing of the source is left in it, and nobody can open it. */
    public void empty() {
        open = false;
        title = null;
        testTitle = null;
        topic = null;
        sourceName = null;
        sourceUrl = null;
        transcriptHash = "";
        timing = ClipTiming.NONE;
    }
}
