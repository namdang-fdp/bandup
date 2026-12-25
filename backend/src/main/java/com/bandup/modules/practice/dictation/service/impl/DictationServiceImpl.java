package com.bandup.modules.practice.dictation.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.AudioClip;
import com.bandup.modules.practice.dictation.dto.request.DictationRequest;
import com.bandup.modules.practice.dictation.dto.response.DictationCheckResponse;
import com.bandup.modules.practice.dictation.dto.response.DictationClipResponse;
import com.bandup.modules.practice.dictation.dto.response.DictationDetailResponse;
import com.bandup.modules.practice.dictation.entity.DictationSentence;
import com.bandup.modules.practice.dictation.enumType.WordStatus;
import com.bandup.modules.practice.dictation.policy.WordDiffPolicy;
import com.bandup.modules.practice.dictation.repository.DictationSentenceRepository;
import com.bandup.modules.practice.dictation.service.DictationService;
import com.bandup.modules.practice.exception.PracticeError;
import com.bandup.modules.practice.policy.SentencePolicy;
import com.bandup.modules.practice.policy.TextPolicy;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DictationServiceImpl implements DictationService {
    DictationSentenceRepository tries;
    ContentApi content;
    TransactionTemplate transaction;

    @Override
    @Transactional(readOnly = true)
    public List<DictationClipResponse> clips(UUID actorId, UUID testId) {
        var clips = open(testId);
        var tried =
                tries
                        .findByUserIdAndClipIdIn(
                                actorId, clips.stream().map(AudioClip::id).toList())
                        .stream()
                        .collect(Collectors.groupingBy(DictationSentence::getClipId));
        return clips.stream()
                .map(clip -> summary(clip, tried.getOrDefault(clip.id(), List.of())))
                .toList();
    }

    private static DictationClipResponse summary(AudioClip clip, List<DictationSentence> tried) {
        return new DictationClipResponse(
                clip.id(),
                clip.partCode(),
                clip.title(),
                SentencePolicy.split(clip.transcript()).size(),
                tried.size(),
                tried.stream().mapToInt(DictationSentence::getCorrectWords).sum(),
                tried.stream().mapToInt(DictationSentence::getTotalWords).sum());
    }

    @Override
    @Transactional(readOnly = true)
    public DictationDetailResponse clip(UUID actorId, UUID testId, UUID clipId) {
        var clip = open(testId, clipId);
        var sentences = SentencePolicy.split(clip.transcript());
        var tried =
                tries.findByUserIdAndClipIdIn(actorId, List.of(clipId)).stream()
                        .sorted(Comparator.comparingInt(DictationSentence::getSentenceIndex))
                        .map(row -> compare(sentences, row.getSentenceIndex(), row.getResponse()))
                        .toList();
        return new DictationDetailResponse(
                clip.id(),
                clip.partCode(),
                clip.title(),
                clip.audioUrls(),
                sentences.stream().map(sentence -> TextPolicy.words(sentence).size()).toList(),
                tried);
    }

    @Override
    public DictationCheckResponse check(
            UUID actorId, UUID testId, UUID clipId, int index, DictationRequest request) {
        var sentences = SentencePolicy.split(open(testId, clipId).transcript());
        if (index < 0 || index >= sentences.size())
            throw new ApiException(CommonError.NOT_FOUND, null);
        var result = compare(sentences, index, request.text());
        try {
            store(actorId, testId, clipId, result);
        } catch (DataIntegrityViolationException e) {
            // Another request stored the first try at the same moment; now there is a row to
            // update.
            store(actorId, testId, clipId, result);
        }
        return result;
    }

    private void store(UUID actorId, UUID testId, UUID clipId, DictationCheckResponse result) {
        transaction.executeWithoutResult(status -> {
            var row =
                    tries.findByUserIdAndClipIdAndSentenceIndex(actorId, clipId, result.index())
                            .orElseGet(DictationSentence::new);
            row.setUserId(actorId);
            row.setTestId(testId);
            row.setClipId(clipId);
            row.setSentenceIndex(result.index());
            row.setResponse(result.typed());
            row.setCorrectWords(result.correctWords());
            row.setTotalWords(result.totalWords());
            tries.save(row);
        });
    }

    private static DictationCheckResponse compare(List<String> sentences, int index, String typed) {
        String sentence = sentences.get(index);
        var words = WordDiffPolicy.compare(sentence, typed);
        int correct =
                (int) words.stream().filter(word -> word.status() == WordStatus.CORRECT).count();
        return new DictationCheckResponse(
                index, sentence, typed, correct, TextPolicy.words(sentence).size(), words);
    }

    private List<AudioClip> open(UUID testId) {
        if (!content.outline(testId).open())
            throw new ApiException(PracticeError.TEST_NOT_OPEN, null);
        return content.clips(testId);
    }

    private AudioClip open(UUID testId, UUID clipId) {
        return open(testId).stream()
                .filter(clip -> clip.id().equals(clipId))
                .findFirst()
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }
}
