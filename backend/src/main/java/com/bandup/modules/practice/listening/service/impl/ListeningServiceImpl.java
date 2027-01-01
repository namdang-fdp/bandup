package com.bandup.modules.practice.listening.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.ai.SpeechAccount;
import com.bandup.infrastructure.ai.SpeechGate;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.practice.event.SentencePracticedEvent;
import com.bandup.modules.practice.exception.PracticeError;
import com.bandup.modules.practice.listening.dto.request.ListClipsRequest;
import com.bandup.modules.practice.listening.dto.request.SentenceDictationRequest;
import com.bandup.modules.practice.listening.dto.response.ClipDetailResponse;
import com.bandup.modules.practice.listening.dto.response.ClipResponse;
import com.bandup.modules.practice.listening.dto.response.OpenSentenceResponse;
import com.bandup.modules.practice.listening.dto.response.SentenceDictationResponse;
import com.bandup.modules.practice.listening.dto.response.SentenceShadowingResponse;
import com.bandup.modules.practice.listening.dto.response.SentenceWordResponse;
import com.bandup.modules.practice.listening.entity.Clip;
import com.bandup.modules.practice.listening.entity.ClipSentence;
import com.bandup.modules.practice.listening.entity.PracticeResult;
import com.bandup.modules.practice.listening.entity.PracticeTotal;
import com.bandup.modules.practice.listening.entity.SentencePractice;
import com.bandup.modules.practice.listening.entity.SentenceTotal;
import com.bandup.modules.practice.listening.entity.SentenceTry;
import com.bandup.modules.practice.listening.entity.SpeechAssessment;
import com.bandup.modules.practice.listening.entity.SpokenText;
import com.bandup.modules.practice.listening.enumType.DictationWordStatus;
import com.bandup.modules.practice.listening.enumType.Difficulty;
import com.bandup.modules.practice.listening.enumType.PracticeKind;
import com.bandup.modules.practice.listening.mapper.ListeningMapper;
import com.bandup.modules.practice.listening.policy.GivenWordsPolicy;
import com.bandup.modules.practice.listening.policy.RecordingPolicy;
import com.bandup.modules.practice.listening.policy.SoundToFixPolicy;
import com.bandup.modules.practice.listening.repository.ClipRepository;
import com.bandup.modules.practice.listening.repository.ClipSentenceRepository;
import com.bandup.modules.practice.listening.repository.SentencePracticeRepository;
import com.bandup.modules.practice.listening.repository.SentenceTryRepository;
import com.bandup.modules.practice.listening.service.ListeningService;
import com.bandup.modules.practice.policy.TextPolicy;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.io.InputStream;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ListeningServiceImpl implements ListeningService {
    private static final RateLimit SHADOWING = new RateLimit("practice-shadowing", 20, 50);

    /** ai-service gives up after 10 seconds, waiting for its turn included. */
    private static final Duration ASSESSMENT_TIMEOUT = Duration.ofSeconds(12);

    private record Target(UUID clipId, UUID preparationId, int index, String text) {}

    private record Recording(SpokenText sentence, String audio, List<SpeechAccount> accounts) {}

    ControlApi control;
    AiGate gate;
    SpeechGate speech;
    ClipRepository clips;
    ClipSentenceRepository sentences;
    SentencePracticeRepository practices;
    SentenceTryRepository tries;
    ContentApi content;
    AiServiceAdapter ai;
    RateLimiter limiter;
    ListeningMapper mapper;
    TransactionTemplate transaction;
    ApplicationEventPublisher events;

    @Override
    @Transactional(readOnly = true)
    public Page<ClipResponse> list(UUID actorId, ListClipsRequest request) {
        var wanted = PageRequest.of(request.page(), request.size());
        var page =
                Boolean.TRUE.equals(request.practised())
                        ? clips.findPractised(
                                actorId, request.source(), request.topic(), request.level(), wanted)
                        : clips.findOpen(
                                request.source(), request.topic(), request.level(), wanted);
        var ids = page.map(Clip::getId).getContent();
        if (ids.isEmpty()) return page.map(clip -> null);
        var posters = content.clipPosters(ids);
        var totals =
                sentences.count(ids).stream()
                        .collect(
                                Collectors.toMap(
                                        SentenceTotal::clipId, total -> (int) total.sentences()));
        var progress =
                practices.count(actorId, ids).stream()
                        .collect(Collectors.groupingBy(PracticeTotal::clipId));
        return page.map(clip -> {
            var mine = progress.getOrDefault(clip.getId(), List.of());
            return mapper.toResponse(
                    clip,
                    posters.get(clip.getId()),
                    totals.get(clip.getId()),
                    done(mine, PracticeKind.DICTATION),
                    done(mine, PracticeKind.SHADOWING),
                    latest(mine.stream().map(PracticeTotal::lastAt).toList()));
        });
    }

    private static int done(List<PracticeTotal> progress, PracticeKind kind) {
        return progress.stream()
                .filter(item -> item.kind() == kind)
                .mapToInt(item -> (int) item.done())
                .sum();
    }

    private static Instant latest(List<Instant> times) {
        return times.stream().max(Instant::compareTo).orElse(null);
    }

    @Override
    @Transactional(readOnly = true)
    public ClipDetailResponse get(UUID actorId, UUID clipId) {
        var clip = open(actorId, clipId);
        var media = content.clipMedia(clip.getSourceId(), clipId);
        var mine = practices.findByUserIdAndClipId(actorId, clipId);
        var dictation = byIndex(mine, PracticeKind.DICTATION);
        var shadowing = byIndex(mine, PracticeKind.SHADOWING);
        var all = sentences.findByClipIdOrderBySentenceIndex(clipId);
        var summary =
                mapper.toResponse(
                        clip,
                        media.posterUrl(),
                        all.size(),
                        dictation.size(),
                        shadowing.size(),
                        latest(mine.stream().map(SentencePractice::getUpdatedAt).toList()));
        return new ClipDetailResponse(
                summary,
                media.urls(),
                clip.getSourceName(),
                clip.getSourceUrl(),
                clip.isBurnedInCaptions(),
                gate.accepting()
                        && control.open(ControlApi.SHADOWING, actorId)
                        && !speech.shadowing().isEmpty(),
                all.stream()
                        .map(sentence -> {
                            var written = dictation.get(sentence.getSentenceIndex());
                            var spoken = shadowing.get(sentence.getSentenceIndex());
                            boolean known = written != null || spoken != null;
                            return mapper.toResponse(
                                    sentence, known ? sentence.getText() : null, written, spoken);
                        })
                        .toList());
    }

    private static Map<Integer, SentencePractice> byIndex(
            List<SentencePractice> practices, PracticeKind kind) {
        return practices.stream()
                .filter(practice -> practice.getKind() == kind)
                .collect(Collectors.toMap(SentencePractice::getSentenceIndex, Function.identity()));
    }

    @Override
    @Transactional(readOnly = true)
    public OpenSentenceResponse open(UUID actorId, UUID clipId, int index) {
        open(actorId, clipId);
        var sentence = sentence(clipId, index);
        var words = TextPolicy.words(sentence.getText());
        var ipa = sentence.getIpa();
        return new OpenSentenceResponse(
                index,
                sentence.getText(),
                IntStream.range(0, words.size())
                        .mapToObj(i ->
                                new SentenceWordResponse(
                                        words.get(i), ipa == null ? null : ipa.get(i)))
                        .toList(),
                sentence.getTranslation(),
                GivenWordsPolicy.positions(clipId, index, words.size(), Difficulty.EASY),
                GivenWordsPolicy.positions(clipId, index, words.size(), Difficulty.MEDIUM));
    }

    @Override
    public SentenceDictationResponse dictation(
            UUID actorId, UUID clipId, int index, SentenceDictationRequest request) {
        var target = target(actorId, clipId, index);
        var words = TextPolicy.words(target.text());
        var typed = request.words();
        if (typed.size() != words.size()
                || request.revealed().stream().anyMatch(place -> place >= words.size()))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        var given = GivenWordsPolicy.positions(clipId, index, words.size(), request.difficulty());
        List<DictationWordStatus> result = new ArrayList<>();
        for (int i = 0; i < words.size(); i++) {
            if (given.contains(i)) result.add(DictationWordStatus.GIVEN);
            else if (request.revealed().contains(i)) result.add(DictationWordStatus.REVEALED);
            else
                result.add(
                        TextPolicy.normalize(words.get(i))
                                        .equals(TextPolicy.normalize(typed.get(i)))
                                ? DictationWordStatus.CORRECT
                                : DictationWordStatus.WRONG);
        }
        int correct = (int) result.stream().filter(DictationWordStatus.CORRECT::equals).count();
        int scored = words.size() - given.size();
        int score = Math.round(100f * correct / scored);
        int best =
                store(
                        actorId,
                        target,
                        PracticeKind.DICTATION,
                        score,
                        new PracticeResult(
                                new PracticeResult.Written(request.difficulty(), typed, result),
                                null));
        return new SentenceDictationResponse(score, best, correct, scored, result);
    }

    @Override
    public SentenceShadowingResponse shadowing(
            UUID actorId, UUID clipId, int index, InputStream recording) throws IOException {
        var target = target(actorId, clipId, index);
        if (!gate.accepting() || !control.open(ControlApi.SHADOWING, actorId))
            throw new ApiException(PracticeError.SPEECH_OFF, null);
        var accounts = speech.shadowing();
        if (accounts.isEmpty()) throw new ApiException(PracticeError.SPEECH_OFF, null);
        limiter.check(SHADOWING, actorId);
        byte[] wav = recording.readNBytes(RecordingPolicy.MAX_BYTES + 1);
        if (!RecordingPolicy.accepts(wav))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        var assessment = assess(actorId, target, wav, accounts);
        // The contract: without speech every score is null, the best one too.
        if (!assessment.heard())
            return new SentenceShadowingResponse(
                    false, null, null, null, null, null, null, List.of(), null);
        int best =
                store(
                        actorId,
                        target,
                        PracticeKind.SHADOWING,
                        assessment.score(),
                        new PracticeResult(null, assessment));
        return mapper.toResponse(
                assessment, best, SoundToFixPolicy.choose(assessment.words()).orElse(null));
    }

    private SpeechAssessment assess(
            UUID actorId, Target target, byte[] wav, List<SpeechAccount> accounts) {
        var sentence = SpokenText.of(target.text());
        try {
            var result =
                    ai.post(
                                    "/internal/v1/speech-assessments",
                                    // Every try is a new recording.
                                    UUID.randomUUID(),
                                    actorId,
                                    new Recording(
                                            sentence,
                                            Base64.getEncoder().encodeToString(wav),
                                            accounts),
                                    SpeechAssessment.class,
                                    ASSESSMENT_TIMEOUT)
                            .result();
            if (result.fits(sentence.words().size())) return result;
        } catch (AiUnavailableException e) {
            limiter.giveBack(SHADOWING, actorId);
        } catch (AiRefusedException e) {
            // The recording was fine, so this is not the learner's fault, but it may have cost
            // money: the turn stays used.
        }
        throw new ApiException(PracticeError.SPEECH_BUSY, null);
    }

    /** Returns the best score so far. */
    private int store(
            UUID actorId, Target target, PracticeKind kind, int score, PracticeResult result) {
        try {
            return add(actorId, target, kind, score, result);
        } catch (DataIntegrityViolationException e) {
            // Another request stored the first try at the same moment; now there is a row to
            // update.
            return add(actorId, target, kind, score, result);
        }
    }

    private int add(
            UUID actorId, Target target, PracticeKind kind, int score, PracticeResult result) {
        return Objects.requireNonNull(
                transaction.execute(status -> {
                    // The sentence may have been replaced since it was scored.
                    clips.findSharedById(target.clipId())
                            .filter(clip -> clip.getPreparationId().equals(target.preparationId()))
                            .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
                    var practice =
                            practices
                                    .findLockedByUserIdAndClipIdAndKindAndSentenceIndex(
                                            actorId, target.clipId(), kind, target.index())
                                    .orElseGet(SentencePractice::new);
                    practice.setUserId(actorId);
                    practice.setClipId(target.clipId());
                    practice.setSentenceIndex(target.index());
                    practice.setKind(kind);
                    practice.add(score, result);
                    practices.save(practice);
                    report(actorId, target, kind, score, result);
                    return practice.getBestScore();
                }));
    }

    /** Keeps the try itself and tells other modules, in the transaction that counts it. */
    private void report(
            UUID actorId, Target target, PracticeKind kind, int score, PracticeResult result) {
        var one = new SentenceTry();
        one.setUserId(actorId);
        one.setClipId(target.clipId());
        one.setSentenceIndex(target.index());
        one.setText(target.text());
        one.setKind(kind);
        one.setScore(score);
        one.setResult(result);
        one.setReceivedAt(Instant.now());
        tries.save(one);
        events.publishEvent(
                new SentencePracticedEvent(
                        one.getId(),
                        actorId,
                        target.clipId(),
                        target.index(),
                        kind.name(),
                        null,
                        one.getReceivedAt()));
    }

    private Target target(UUID actorId, UUID clipId, int index) {
        var clip = open(actorId, clipId);
        return new Target(
                clipId, clip.getPreparationId(), index, sentence(clipId, index).getText());
    }

    /** Up to five minutes after content closed it, a clip is still open here. */
    private Clip open(UUID actorId, UUID clipId) {
        var clip =
                clips.findByIdAndOpenTrue(clipId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        // A clip of a test comes with its transcript.
        content.checkExamSeal(actorId, clip.getSourceId());
        return clip;
    }

    private ClipSentence sentence(UUID clipId, int index) {
        return sentences
                .findByClipIdAndSentenceIndex(clipId, index)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }
}
