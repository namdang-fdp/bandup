package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.WordSoundStatus;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.Instant;
import java.util.UUID;

/**
 * The file that reads one word of the public decks aloud. A new voice is made next to the old file,
 * which is served until the new one is there.
 */
@Entity
@Table(schema = "vocabulary", name = "word_sound")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WordSound {
    /**
     * @param term in lower case, see WordSoundPolicy
     * @param said how to say it, for a word that is said in more than one way; else empty
     */
    @Embeddable
    public record Key(String term, String said) implements Serializable {}

    @EmbeddedId private Key key;

    @Enumerated(EnumType.STRING)
    private WordSoundStatus status;

    private UUID soundId;
    private String voice;
    private UUID makingId;
    private String makingVoice;
    private int tries;
    private Instant claimedUntil;

    /**
     * Takes the word, so that nobody else asks for it until then.
     *
     * @return false when there is nothing to make, or somebody else holds it
     */
    public boolean claim(String wanted, Instant now, Instant until) {
        if (!wanted.equals(makingVoice)) {
            status = WordSoundStatus.PENDING;
            makingId = UUID.randomUUID();
            makingVoice = wanted;
            tries = 0;
            claimedUntil = null;
        }
        if (status != WordSoundStatus.PENDING || claimedUntil != null && claimedUntil.isAfter(now))
            return false;
        tries++;
        claimedUntil = until;
        return true;
    }

    public void made() {
        status = WordSoundStatus.READY;
        soundId = makingId;
        voice = makingVoice;
        claimedUntil = null;
    }

    /** Nothing was asked of the voice, so it was no try. */
    public void release() {
        tries--;
        claimedUntil = null;
    }

    /**
     * @param refused the same request would be refused again, so the next try is another one
     * @return false once the word is given up
     */
    public boolean gaveNothing(boolean refused, int most) {
        claimedUntil = null;
        if (refused) makingId = UUID.randomUUID();
        if (tries >= most) status = WordSoundStatus.FAILED;
        return status == WordSoundStatus.PENDING;
    }
}
