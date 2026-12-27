package com.bandup.modules.content.catalog.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.content.api.ExamWatch;
import com.bandup.modules.content.catalog.exception.CatalogError;
import com.bandup.modules.content.catalog.repository.ExamTestRepository;
import com.bandup.modules.content.catalog.service.ExamSealService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ExamSealServiceImpl implements ExamSealService {
    ExamWatch watch;
    ExamTestRepository tests;

    @Override
    @Transactional(readOnly = true)
    public boolean sealed(UUID userId, UUID testId) {
        return among(watch.running(userId), testId);
    }

    @Override
    @Transactional(readOnly = true)
    public boolean sealedUntilSpoken(UUID userId, UUID testId) {
        return among(watch.unfinished(userId), testId);
    }

    @Override
    @Transactional(readOnly = true)
    public void check(UUID userId, UUID testId) {
        if (sealed(userId, testId)) throw refused();
    }

    @Override
    @Transactional(readOnly = true)
    public void checkUntilSpoken(UUID userId, UUID testId) {
        if (sealedUntilSpoken(userId, testId)) throw refused();
    }

    /** Hardly anybody is in an exam, so this rarely looks any further than the first line. */
    private boolean among(Set<UUID> taken, UUID testId) {
        if (taken.isEmpty()) return false;
        var origin = origin(testId);
        return taken.stream().anyMatch(id -> origin(id).equals(origin));
    }

    /** The first version, which all others come from. */
    private UUID origin(UUID testId) {
        var origin = testId;
        for (var before = Optional.of(testId);
                before.isPresent();
                before = tests.findDerivedFrom(origin)) origin = before.get();
        return origin;
    }

    private static ApiException refused() {
        return new ApiException(CatalogError.TEST_UNDER_EXAM, null);
    }
}
