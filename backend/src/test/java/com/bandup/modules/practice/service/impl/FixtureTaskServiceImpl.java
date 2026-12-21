package com.bandup.modules.practice.service.impl;

import com.bandup.modules.practice.event.FixtureTaskRequestedEvent;
import com.bandup.modules.practice.service.FixtureTaskService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.boot.test.context.TestComponent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@TestComponent
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class FixtureTaskServiceImpl implements FixtureTaskService {
    JdbcTemplate jdbc;
    ApplicationEventPublisher events;

    @Override
    @Transactional
    public UUID request(String input) {
        UUID id = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO practice.fixture_task (id, input, status) VALUES (?, ?, 'PENDING')",
                id,
                input);
        events.publishEvent(new FixtureTaskRequestedEvent(id));
        return id;
    }

    @Override
    @Transactional
    public UUID requestThenFail(String input) {
        request(input);
        throw new IllegalStateException("rolled back on purpose");
    }
}
