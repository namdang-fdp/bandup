package com.bandup.modules.content.catalog.service.impl;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.DuplicateResponse;
import com.bandup.modules.content.catalog.entity.SharedQuestions;
import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.catalog.policy.QuestionPrintPolicy;
import com.bandup.modules.content.catalog.repository.ExamTestRepository;
import com.bandup.modules.content.catalog.service.DuplicateService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DuplicateServiceImpl implements DuplicateService {
    private static final int BATCH = 50;

    ExamTestRepository tests;
    TransactionTemplate transaction;

    @Override
    public List<List<DuplicateResponse>> find(
            List<SaveTestRequest> asked, Collection<UUID> exceptItems) {
        List<List<DuplicateResponse>> result = new ArrayList<>();
        Map<UUID, List<Integer>> earlier = new HashMap<>();
        for (int i = 0; i < asked.size(); i++) {
            var prints = QuestionPrintPolicy.prints(asked.get(i));
            List<DuplicateResponse> found = new ArrayList<>();
            published(prints, exceptItems).ifPresent(found::add);
            Map<Integer, Integer> shared = new HashMap<>();
            for (var print : prints) {
                var places = earlier.computeIfAbsent(print, key -> new ArrayList<>());
                places.forEach(place -> shared.merge(place, 1, Integer::sum));
                places.add(i);
            }
            shared.entrySet().stream()
                    .max(Map.Entry.comparingByValue())
                    .ifPresent(most ->
                            found.add(
                                    new DuplicateResponse(
                                            null,
                                            asked.get(most.getKey()).title(),
                                            most.getValue(),
                                            prints.size())));
            result.add(found);
        }
        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<DuplicateResponse> findPublished(UUID testId) {
        return tests.findById(testId)
                .flatMap(test -> published(QuestionPrintPolicy.prints(test), List.of()));
    }

    private Optional<DuplicateResponse> published(Set<UUID> prints, Collection<UUID> exceptItems) {
        if (prints.isEmpty()) return Optional.empty();
        return most(tests.findSharing(prints, exceptItems, Limit.of(1)), prints);
    }

    @Override
    public Optional<DuplicateResponse> findOwn(
            SaveTestRequest test, UUID ownerId, Collection<UUID> exceptItems) {
        var prints = QuestionPrintPolicy.prints(test);
        if (prints.isEmpty()) return Optional.empty();
        return most(tests.findOwnSharing(prints, ownerId, exceptItems, Limit.of(1)), prints);
    }

    private static Optional<DuplicateResponse> most(List<SharedQuestions> found, Set<UUID> prints) {
        return found.stream()
                .findFirst()
                .map(most ->
                        new DuplicateResponse(
                                most.testId(),
                                most.title(),
                                Math.toIntExact(most.count()),
                                prints.size()));
    }

    @Override
    public boolean printMissing() {
        var ids = tests.findUnprinted(QuestionPrintPolicy.VERSION, Limit.of(BATCH));
        // One by one and under the lock: writing a test back must not undo an archiving.
        for (var id : ids)
            transaction.executeWithoutResult(status ->
                    tests.findLockedById(id)
                            .filter(test -> test.getStatus() != TestStatus.ARCHIVED)
                            .ifPresent(test ->
                                    test.setPrints(
                                            QuestionPrintPolicy.prints(test),
                                            QuestionPrintPolicy.VERSION)));
        return ids.size() == BATCH;
    }
}
