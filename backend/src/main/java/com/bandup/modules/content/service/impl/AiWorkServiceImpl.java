package com.bandup.modules.content.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.modules.content.exception.AiWorkError;
import com.bandup.modules.content.policy.AiBudgetPolicy;
import com.bandup.modules.content.repository.RunningAiWorkRepository;
import com.bandup.modules.content.service.AiWorkService;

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
import java.util.function.Predicate;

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
    public void requireReady(UUID userId) {
        var spent = usd(costsOfToday(), AiBudgetPolicy::counts);
        if (budget.spent(spent)) throw new ApiException(AiWorkError.AI_BUDGET_SPENT, null);
        if (running.existsById(userId)) throw new ApiException(AiWorkError.AI_WORK_RUNNING, null);
    }

    @Override
    public BigDecimal leftForPackages() {
        var costs = costsOfToday();
        return budget.usdPerDay()
                .subtract(usd(costs, AiBudgetPolicy::counts))
                .min(budget.packagesUsdPerDay().subtract(usd(costs, AiBudgetPolicy::ofPackages)))
                .max(BigDecimal.ZERO);
    }

    private List<AiServiceAdapter.Cost> costsOfToday() {
        var now = Instant.now();
        try {
            return ai.costs(AiBudgetPolicy.startOfDay(now), now);
        } catch (AiUnavailableException e) {
            log.warn("The costs of today cannot be read: {}", e.getMessage());
            throw new ApiException(AiWorkError.AI_WORK_UNAVAILABLE, null);
        }
    }

    private static BigDecimal usd(List<AiServiceAdapter.Cost> costs, Predicate<String> features) {
        return costs.stream()
                .filter(cost -> features.test(cost.feature()))
                .map(AiServiceAdapter.Cost::usd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void start(UUID userId, UUID jobId) {
        if (running.insertIfAbsent(userId, jobId, Instant.now()) == 0)
            throw new ApiException(AiWorkError.AI_WORK_RUNNING, null);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void end(UUID jobId) {
        running.end(jobId);
    }
}
