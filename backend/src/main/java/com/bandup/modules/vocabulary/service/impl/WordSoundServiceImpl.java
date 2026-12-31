package com.bandup.modules.vocabulary.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.vocabulary.entity.SaidWord;
import com.bandup.modules.vocabulary.entity.VocabItem;
import com.bandup.modules.vocabulary.entity.WordSound;
import com.bandup.modules.vocabulary.enumType.WordSoundStatus;
import com.bandup.modules.vocabulary.policy.WordSoundPolicy;
import com.bandup.modules.vocabulary.repository.SubmittedCardRepository;
import com.bandup.modules.vocabulary.repository.WordSoundRepository;
import com.bandup.modules.vocabulary.service.WordSoundService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class WordSoundServiceImpl implements WordSoundService {
    public static final String PURPOSE = "word-sounds";

    /** For an address, as a whole class may share one. What the proxy keeps is not counted. */
    private static final RateLimit FILES = new RateLimit("word-sound", 600, 20_000);

    /** Far more than a word takes: about 6 kB for every second. */
    private static final long LARGEST = 1L << 20;

    /** Longer than a request can take, so that nobody else asks for the word meanwhile. */
    private static final Duration HOLD = Duration.ofMinutes(2);

    WordSoundRepository sounds;
    SubmittedCardRepository cards;
    ObjectStorage storage;
    RateLimiter limiter;

    @Override
    @Transactional(readOnly = true)
    public WordSoundPolicy.Files of(Collection<VocabItem> items) {
        var terms =
                items.stream()
                        .map(item -> WordSoundPolicy.normalised(item.getTerm()))
                        .collect(Collectors.toSet());
        if (terms.isEmpty()) return new WordSoundPolicy.Files(Map.of());
        return new WordSoundPolicy.Files(
                sounds.findReady(terms).stream()
                        .collect(Collectors.toMap(WordSound::getKey, WordSound::getSoundId)));
    }

    /*
     * shortcut: reads every published word and every file on each run; keep what was looked at
     * when there are tens of thousands of words.
     */
    @Override
    @Transactional(readOnly = true)
    public List<Wanted> wanted(String voice, int most) {
        var words = new LinkedHashMap<WordSound.Key, String>();
        for (SaidWord word : cards.findPublishedWords())
            WordSoundPolicy.key(word.term(), word.ipa())
                    .ifPresent(
                            key -> words.putIfAbsent(key, WordSoundPolicy.spelling(word.term())));
        Map<WordSound.Key, WordSound> known =
                sounds.findAll().stream()
                        .collect(Collectors.toMap(WordSound::getKey, Function.identity()));
        Function<Wanted, Integer> tried =
                wanted -> {
                    var row = known.get(wanted.key());
                    return row == null || !voice.equals(row.getMakingVoice()) ? 0 : row.getTries();
                };
        return words.entrySet().stream()
                .map(word -> new Wanted(word.getKey(), word.getValue()))
                .filter(wanted -> {
                    var row = known.get(wanted.key());
                    return row == null
                            || !voice.equals(row.getMakingVoice())
                            || row.getStatus() == WordSoundStatus.PENDING;
                })
                .sorted(Comparator.comparing(tried))
                .limit(most)
                .toList();
    }

    @Override
    @Transactional
    public Optional<UUID> claim(WordSound.Key key, String voice, Instant now) {
        sounds.insert(key.term(), key.said(), UUID.randomUUID(), voice);
        var row = sounds.findLockedByKey(key).orElseThrow();
        return row.claim(voice, now, now.plus(HOLD))
                ? Optional.of(row.getMakingId())
                : Optional.empty();
    }

    @Override
    @Transactional
    public void made(UUID requestId) {
        sounds.findLockedByMakingId(requestId).ifPresent(WordSound::made);
    }

    @Override
    @Transactional
    public void release(UUID requestId) {
        sounds.findLockedByMakingId(requestId).ifPresent(WordSound::release);
    }

    @Override
    @Transactional
    public void gaveNothing(UUID requestId, boolean refused) {
        sounds.findLockedByMakingId(requestId)
                .filter(row -> !row.gaveNothing(refused, WordSoundPolicy.MOST_TRIES))
                .ifPresent(
                        row -> log.warn("Gave up reading the word {} aloud", row.getKey().term()));
    }

    /** No transaction: the storage is asked after the row was found. */
    @Override
    public byte[] file(UUID soundId, String address) {
        if (address != null) limiter.check(FILES, address);
        if (!sounds.existsBySoundId(soundId)) throw new ApiException(CommonError.NOT_FOUND, null);
        return storage.read(ObjectStorage.keyOf(PURPOSE, soundId), LARGEST);
    }
}
