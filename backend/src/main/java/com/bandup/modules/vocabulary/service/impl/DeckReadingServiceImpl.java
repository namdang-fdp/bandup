package com.bandup.modules.vocabulary.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.TestName;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.practice.api.dto.LatestPart;
import com.bandup.modules.vocabulary.dto.request.LinkDeckRequest;
import com.bandup.modules.vocabulary.dto.response.DeckReadingResponse;
import com.bandup.modules.vocabulary.policy.ReadingSourcePolicy;
import com.bandup.modules.vocabulary.repository.DeckRepository;
import com.bandup.modules.vocabulary.repository.DeckSubmissionRepository;
import com.bandup.modules.vocabulary.service.DeckReadingService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckReadingServiceImpl implements DeckReadingService {
    DeckRepository decks;
    DeckSubmissionRepository submissions;
    ContentApi content;
    PracticeApi practice;

    @Override
    @Transactional(readOnly = true)
    public DeckReadingResponse reading(UUID actorId, UUID testId, String partCode) {
        if (testId == null || !visible(testId)) return null;
        var versions = content.versions(testId);
        var last =
                practice.latestParts(actorId).stream()
                        .filter(part ->
                                part.partCode().equals(partCode)
                                        && versions.contains(part.testId()))
                        .findFirst()
                        .map(DeckReadingServiceImpl::submission)
                        .orElse(null);
        // A new version may have lost the part.
        var openTestId = content.publishedVersions(List.of(testId)).get(testId);
        var sectionId = openTestId == null ? null : sectionId(openTestId, partCode);
        return new DeckReadingResponse(
                sectionId == null ? null : openTestId, sectionId, partCode, last);
    }

    private static DeckReadingResponse.Submission submission(LatestPart part) {
        return new DeckReadingResponse.Submission(
                part.attemptId(), part.rawScore(), part.maxScore(), part.submittedAt());
    }

    @Override
    @Transactional(readOnly = true)
    public boolean exists(UUID testId, String partCode) {
        return visible(testId) && sectionId(testId, partCode) != null;
    }

    private boolean visible(UUID testId) {
        return content.titles(List.of(testId)).containsKey(testId);
    }

    private UUID sectionId(UUID testId, String partCode) {
        return content.outline(testId).sections().stream()
                .filter(section -> section.partCode().equals(partCode))
                .map(TestOutline.Section::id)
                .findFirst()
                .orElse(null);
    }

    @Override
    @Transactional
    public void choose(UUID deckId, LinkDeckRequest request) {
        var testId = request.testId();
        var partCode = request.partCode();
        if (testId != null && !exists(testId, partCode))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        var copies = submissions.findByDeckIdIn(List.of(deckId));
        if (copies.isEmpty()) throw new ApiException(CommonError.NOT_FOUND, null);
        var deck = decks.findLockedById(deckId).orElseThrow();
        deck.choose(testId, partCode);
        copies.forEach(copy -> copy.link(testId, partCode));
        decks.chooseForCopies(deckId, testId, partCode);
    }

    @Override
    @Transactional
    public void linkAll() {
        var sources = new HashSet<>(decks.findUnlinkedSources());
        sources.addAll(submissions.findUnlinkedSources());
        if (sources.isEmpty()) return;
        var tests = content.testNames();
        for (var source : sources)
            ReadingSourcePolicy.read(source).ifPresent(reading -> link(source, reading, tests));
    }

    private void link(String source, ReadingSourcePolicy.Reading reading, List<TestName> tests) {
        var test = ReadingSourcePolicy.find(reading.test(), tests).orElse(null);
        if (test == null) return;
        var testId =
                content.publishedVersions(List.of(test.id())).getOrDefault(test.id(), test.id());
        if (sectionId(testId, reading.partCode()) == null) return;
        decks.link(source, testId, reading.partCode());
        submissions.link(source, testId, reading.partCode());
    }
}
