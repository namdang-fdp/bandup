package com.bandup.modules.practice.mockexam.service.impl;

import com.bandup.modules.content.api.ExamWatch;
import com.bandup.modules.practice.mockexam.repository.MockExamRunRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/** Apart from MockExamServiceImpl, which needs the module that asks this. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ExamWatchServiceImpl implements ExamWatch {
    MockExamRunRepository runs;

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> running(UUID userId) {
        return runs.findRunningTests(userId);
    }

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> unfinished(UUID userId) {
        var tests = new HashSet<>(running(userId));
        tests.addAll(runs.findUnspokenTests(userId, Instant.now()));
        return tests;
    }
}
