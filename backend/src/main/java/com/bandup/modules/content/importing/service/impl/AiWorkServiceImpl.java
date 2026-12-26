package com.bandup.modules.content.importing.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.modules.content.importing.exception.ImportError;
import com.bandup.modules.content.importing.policy.AiBudgetPolicy;
import com.bandup.modules.content.importing.repository.RunningAiWorkRepository;
import com.bandup.modules.content.importing.service.AiWorkService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@EnableConfigurationProperties(AiBudgetPolicy.class)
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AiWorkServiceImpl implements AiWorkService {
    RunningAiWorkRepository running;
    AiServiceAdapter ai;
    AiBudgetPolicy budget;

    @Override
    public void requireBudget() {
        var now = Instant.now();
        List<AiServiceAdapter.Cost> costs;
        try {
            costs = ai.costs(AiBudgetPolicy.startOfDay(now), now);
        } catch (AiUnavailableException e) {
            log.warn("The costs of today cannot be read: {}", e.getMessage());
            throw new ApiException(ImportError.AI_WORK_UNAVAILABLE, null);
        }
        var spent =
                costs.stream()
                        .filter(cost -> AiBudgetPolicy.counts(cost.feature()))
                        .map(AiServiceAdapter.Cost::usd)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (budget.spent(spent)) throw new ApiException(ImportError.AI_BUDGET_SPENT, null);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void start(UUID userId, UUID jobId) {
        if (running.insertIfAbsent(userId, jobId, Instant.now()) == 0)
            throw new ApiException(ImportError.AI_WORK_RUNNING, null);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void end(UUID jobId) {
        running.end(jobId);
    }
}
