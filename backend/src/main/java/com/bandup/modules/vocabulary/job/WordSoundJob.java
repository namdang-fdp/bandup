package com.bandup.modules.vocabulary.job;

import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.realtime.RealtimeScheduler;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.vocabulary.policy.WordSoundPolicy;
import com.bandup.modules.vocabulary.service.WordSoundService;
import com.bandup.modules.vocabulary.service.WordSoundService.Wanted;
import com.bandup.modules.vocabulary.service.impl.WordSoundServiceImpl;

import jakarta.annotation.PostConstruct;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/**
 * Has the words of published decks read into files, a few at a time. It repeats on the clock of
 * this process and not as a JobRunr job: the version before this one would find a stored job that
 * it does not know, and fail on it for good after a revert (BAND-133).
 */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class WordSoundJob {
    static final int BATCH = 100;

    private static final String FEATURE = "word-sound";

    /** Nobody asked for these words, so no learner is charged in the ledger. */
    private static final UUID NOBODY = new UUID(0, 0);

    /** Longer than the deadline of ai-service for one word. */
    private static final Duration TIMEOUT = Duration.ofSeconds(40);

    private record Order(String text, String ipa, String uploadUrl) {}

    private record Made(int sizeBytes) {}

    WordSoundService sounds;
    AiServiceAdapter ai;
    AiGate gate;
    ObjectStorage storage;
    RealtimeScheduler scheduler;

    @NonFinal
    @Value("${bandup.vocabulary.sound-interval:PT5M}")
    Duration pause;

    @PostConstruct
    void start() {
        if (storage.configured() && ai.configured()) scheduler.every(pause, this::run);
    }

    public void run() {
        String voice;
        BigDecimal spent;
        try {
            // Empty while it is off, and an ai-service from before has no such route.
            voice =
                    ai.list("/internal/v1/word-voices", String.class).stream()
                            .findFirst()
                            .orElse(null);
            if (voice == null) return;
            spent = spentThisMonth();
        } catch (AiUnavailableException e) {
            log.debug("Words are not read now: {}", e.getMessage());
            return;
        }
        for (var word : sounds.wanted(voice, BATCH)) {
            if (!gate.accepting() || spent.compareTo(WordSoundPolicy.MONTHLY_USD) >= 0) return;
            var id = sounds.claim(word.key(), voice, Instant.now());
            if (id.isEmpty()) continue;
            if (!read(word, id.get())) return;
            spent =
                    spent.add(
                            WordSoundPolicy.CHARACTER_USD.multiply(
                                    BigDecimal.valueOf(word.text().length())));
        }
    }

    /** False when the rest of the words should wait for another run. */
    private boolean read(Wanted word, UUID id) {
        try {
            String key = ObjectStorage.keyOf(WordSoundServiceImpl.PURPOSE, id);
            String said = word.key().said();
            ai.post(
                    "/internal/v1/word-sounds",
                    id,
                    NOBODY,
                    new Order(
                            word.text(),
                            said.isEmpty() ? null : said,
                            storage.presignInternalWrite(key, TIMEOUT.multipliedBy(2))),
                    Made.class,
                    TIMEOUT);
            sounds.made(id);
            return true;
        } catch (AiRefusedException e) {
            log.warn("No sound of a word: {}", e.getMessage());
            sounds.gaveNothing(id, true);
            // About this word alone. Anything else may be true of every word.
            return "AI_FAILED".equals(e.getMessage());
        } catch (AiUnavailableException e) {
            log.warn("Words are not read now: {}", e.getMessage());
            // Only then was the voice asked. An old ai-service, a ledger that is down or a call
            // that still runs say nothing about the word.
            if ("AI_UNAVAILABLE".equals(e.getMessage())) sounds.gaveNothing(id, false);
            else sounds.release(id);
            return false;
        } catch (RuntimeException e) {
            sounds.release(id);
            throw e;
        }
    }

    private BigDecimal spentThisMonth() {
        var now = Instant.now();
        return ai.usage(AiGate.startOfMonth(now), now, null).stream()
                .filter(row -> row.feature().equals(FEATURE))
                .map(AiServiceAdapter.Usage::cost)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
