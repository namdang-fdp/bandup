package com.bandup.modules.practice.listening.service.impl;

import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.ListeningClip;
import com.bandup.modules.content.api.dto.ListeningSource;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.practice.listening.entity.Clip;
import com.bandup.modules.practice.listening.entity.ClipPreparation;
import com.bandup.modules.practice.listening.entity.ClipSentence;
import com.bandup.modules.practice.listening.entity.ClipState;
import com.bandup.modules.practice.listening.entity.ClipTranslation;
import com.bandup.modules.practice.listening.entity.PreparationWork;
import com.bandup.modules.practice.listening.entity.SpokenText;
import com.bandup.modules.practice.listening.entity.TranslationWork;
import com.bandup.modules.practice.listening.enumType.ClipTiming;
import com.bandup.modules.practice.listening.job.ClipPreparationJob;
import com.bandup.modules.practice.listening.job.ClipTranslationJob;
import com.bandup.modules.practice.listening.mapper.ListeningMapper;
import com.bandup.modules.practice.listening.repository.ClipRepository;
import com.bandup.modules.practice.listening.repository.ClipSentenceRepository;
import com.bandup.modules.practice.listening.repository.SentencePracticeRepository;
import com.bandup.modules.practice.listening.service.ClipService;
import com.bandup.modules.practice.policy.SentencePolicy;
import com.bandup.modules.practice.policy.TextPolicy;
import com.bandup.modules.practice.policy.TranslationPolicy;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HexFormat;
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
public class ClipServiceImpl implements ClipService {
    ControlApi control;
    AiGate gate;
    ClipRepository clips;
    ClipSentenceRepository sentences;
    SentencePracticeRepository practices;
    ContentApi content;
    JobScheduler jobs;
    ListeningMapper mapper;
    TransactionTemplate transaction;

    @Override
    public void compareWithContent() {
        var known = clips.findStates().stream().collect(Collectors.groupingBy(ClipState::sourceId));
        List<RuntimeException> failures = new ArrayList<>();
        for (var source : content.listeningSources()) {
            var stored = known.remove(source.id());
            // shortcut: a source without any sentence leaves no row, so it is read every time;
            // remember such sources once there are hundreds.
            if (stored != null && upToDate(stored, source)) continue;
            try {
                transaction.executeWithoutResult(status -> read(source));
            } catch (RuntimeException e) {
                // One broken source must not keep the others from being read.
                failures.add(e);
            }
        }
        known.forEach((sourceId, stored) -> {
            if (stored.stream().anyMatch(ClipState::open))
                transaction.executeWithoutResult(status ->
                        clips.findLockedBySourceId(sourceId).forEach(clip -> clip.setOpen(false)));
        });
        if (!failures.isEmpty())
            throw new IllegalStateException(
                    failures.size() + " listening sources could not be read", failures.getFirst());
    }

    @Override
    @Transactional
    public void reread(UUID sourceId) {
        content.listeningSources().stream()
                .filter(source -> source.id().equals(sourceId))
                .forEach(this::read);
    }

    /** All closed means that the source is back, perhaps with the version it had before. */
    private static boolean upToDate(List<ClipState> stored, ListeningSource source) {
        return stored.stream().anyMatch(ClipState::open)
                && stored.stream().allMatch(clip -> clip.sourceVersion().equals(source.version()));
    }

    private void read(ListeningSource source) {
        var stored =
                clips.findLockedBySourceId(source.id()).stream()
                        .collect(Collectors.toMap(Clip::getId, Function.identity()));
        for (var clip : stored.values()) {
            clip.setSourceVersion(source.version());
            clip.setOpen(false);
        }
        for (var current : content.listeningClips(source.id())) {
            var texts = SentencePolicy.split(current.transcript());
            if (!texts.isEmpty()) store(source, stored, current, texts);
        }
    }

    private void store(
            ListeningSource source,
            Map<UUID, Clip> stored,
            ListeningClip current,
            List<String> texts) {
        var clip = stored.getOrDefault(current.id(), new Clip(current.id()));
        mapper.copy(current, clip);
        clip.setSourceId(source.id());
        clip.setSourceVersion(source.version());
        clip.setOpen(true);
        // Of the sentences, so that new speaker names or formatting keep everybody's results.
        String hash = hash(texts);
        boolean changed = !hash.equals(clip.getTranscriptHash());
        if (changed) {
            clip.setTranscriptHash(hash);
            clip.setDurationMs(null);
            clip.setTiming(ClipTiming.WAITING);
            clip.setPreparationId(UUID.randomUUID());
            clip.setTranslationTries(0);
        }
        clips.save(clip);
        if (!changed) return;
        practices.deleteAllOf(clip.getId());
        sentences.deleteAllOf(clip.getId());
        for (int i = 0; i < texts.size(); i++) {
            var sentence = new ClipSentence();
            sentence.setClipId(clip.getId());
            sentence.setSentenceIndex(i);
            sentence.setText(texts.get(i));
            sentence.setWordCount(TextPolicy.words(texts.get(i)).size());
            sentences.save(sentence);
        }
    }

    private static String hash(List<String> texts) {
        try {
            byte[] bytes = String.join("\n", texts).getBytes(StandardCharsets.UTF_8);
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Override
    @Transactional
    public void empty(Collection<UUID> sourceIds) {
        for (UUID sourceId : sourceIds)
            for (var clip : clips.findLockedBySourceId(sourceId)) {
                clip.empty();
                sentences.deleteAllOf(clip.getId());
            }
    }

    @Override
    public void enqueueWaiting() {
        if (!gate.accepting() || !control.running(ControlApi.SHADOWING)) return;
        // JobRunr ignores an id it still has, also of a job that failed for good. The date gives
        // such a clip another chance the next day, the version one when it is published again.
        // ai-service knows the preparation id, so even two jobs at once pay only once.
        String day = LocalDate.now(ZoneOffset.UTC).toString();
        for (var clip : clips.findByTimingAndOpenTrue(ClipTiming.WAITING)) {
            UUID clipId = clip.getId();
            UUID preparationId = clip.getPreparationId();
            jobs.<ClipPreparationJob>enqueue(
                    JobIds.stable(
                            ClipPreparationJob.KIND + ":" + day + ":" + clip.getSourceVersion(),
                            preparationId),
                    job -> job.run(clipId, preparationId));
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<PreparationWork> prepare(UUID clipId, UUID preparationId) {
        return clips.findByIdAndOpenTrue(clipId)
                .filter(clip -> waiting(clip, preparationId))
                .map(clip ->
                        new PreparationWork(
                                clip.getSourceId(),
                                sentences.findByClipIdOrderBySentenceIndex(clipId).stream()
                                        .map(sentence -> SpokenText.of(sentence.getText()))
                                        .toList()));
    }

    @Override
    @Transactional
    public void finish(UUID clipId, UUID preparationId, ClipPreparation answer) {
        var clip = clips.findLockedById(clipId).orElse(null);
        if (clip == null || !waiting(clip, preparationId)) return;
        var stored = sentences.findByClipIdOrderBySentenceIndex(clipId);
        clip.setTiming(ClipTiming.NONE);
        if (!answer.fits(stored.stream().map(ClipSentence::getWordCount).toList())) return;
        clip.setDurationMs(answer.durationMs());
        if (answer.timed()) clip.setTiming(ClipTiming.READY);
        for (int i = 0; i < stored.size(); i++) {
            var sentence = stored.get(i);
            mapper.copy(answer.sentences().get(i), sentence);
            if (!answer.timed()) {
                sentence.setStartMs(null);
                sentence.setEndMs(null);
            }
        }
    }

    @Override
    @Transactional
    public void giveUp(UUID clipId, UUID preparationId) {
        clips.findLockedById(clipId)
                .filter(clip -> waiting(clip, preparationId))
                .ifPresent(clip -> clip.setTiming(ClipTiming.NONE));
    }

    @Override
    public void enqueueUntranslated() {
        if (!gate.accepting() || !control.running(ControlApi.AI)) return;
        // As above: one job per round and day, and the next day another chance after an outage.
        String day = LocalDate.now(ZoneOffset.UTC).toString();
        for (var clip : clips.findUntranslated(TranslationPolicy.MAX_TRIES)) {
            UUID clipId = clip.getId();
            UUID preparationId = clip.getPreparationId();
            int tries = clip.getTranslationTries();
            jobs.<ClipTranslationJob>enqueue(
                    JobIds.stable(ClipTranslationJob.KIND + ":" + day + ":" + tries, preparationId),
                    job -> job.run(clipId, preparationId, tries));
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<TranslationWork> untranslated(UUID clipId, UUID preparationId, int tries) {
        var clip = clips.findByIdAndOpenTrue(clipId).orElse(null);
        if (clip == null || !inRound(clip, preparationId, tries)) return List.of();
        var missing =
                sentences.findByClipIdAndTranslationIsNullOrderBySentenceIndex(clipId).stream()
                        .map(one ->
                                new TranslationPolicy.Line(one.getSentenceIndex(), one.getText()))
                        .toList();
        return TranslationPolicy.groups(missing, tries).stream()
                .map(group -> work(group, tries))
                .toList();
    }

    private static TranslationWork work(List<TranslationPolicy.Line> group, int tries) {
        var texts = group.stream().map(TranslationPolicy.Line::text).toList();
        String name = ClipTranslationJob.KIND + ":" + tries + ":" + hash(texts);
        return new TranslationWork(
                UUID.nameUUIDFromBytes(name.getBytes(StandardCharsets.UTF_8)),
                group.getFirst().index(),
                texts);
    }

    @Override
    @Transactional
    public boolean translated(
            UUID clipId, UUID preparationId, TranslationWork work, ClipTranslation answer) {
        var clip = clips.findLockedById(clipId).orElse(null);
        if (clip == null || !clip.getPreparationId().equals(preparationId)) return false;
        for (var one : sentences.findByClipIdAndTranslationIsNullOrderBySentenceIndex(clipId)) {
            int place = one.getSentenceIndex() - work.first();
            if (place >= 0 && place < work.texts().size())
                one.setTranslation(answer.translations().get(place));
        }
        return clip.isOpen();
    }

    @Override
    @Transactional
    public void endRound(UUID clipId, UUID preparationId, int tries) {
        var clip = clips.findLockedById(clipId).orElse(null);
        if (clip == null || !inRound(clip, preparationId, tries)) return;
        int missing = sentences.countByClipIdAndTranslationIsNull(clipId);
        if (missing == 0) return;
        clip.setTranslationTries(tries + 1);
        if (tries + 1 == TranslationPolicy.MAX_TRIES)
            log.warn("Clip {} stays without {} translations", clipId, missing);
    }

    private static boolean inRound(Clip clip, UUID preparationId, int tries) {
        return clip.getPreparationId().equals(preparationId)
                && clip.getTranslationTries() == tries
                && tries < TranslationPolicy.MAX_TRIES;
    }

    private static boolean waiting(Clip clip, UUID preparationId) {
        return clip.getTiming() == ClipTiming.WAITING
                && clip.getPreparationId().equals(preparationId);
    }
}
