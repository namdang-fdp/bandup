package com.bandup.modules.content.generation.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Section;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.exception.AiWorkError;
import com.bandup.modules.content.generation.service.PartSolvingService;
import com.bandup.modules.content.importing.entity.ImportMark;
import com.bandup.modules.content.service.AiWorkService;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.intake.api.IntakeSolver;
import com.bandup.modules.intake.api.dto.IntakeCost;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.api.dto.IntakeSolution;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

/** Tests of packages, solved like the ones AI writes. */
@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestSolverServiceImpl implements IntakeSolver {
    private static final Duration ESTIMATE_TIMEOUT = Duration.ofSeconds(15);

    record Sizes(List<Integer> sizes) {}

    record Costs(List<Cost> parts) {}

    record Cost(BigDecimal expected, BigDecimal most) {}

    TestDraftService drafts;
    PartSolvingService solver;
    AiWorkService work;
    AiServiceAdapter ai;

    @Override
    public String type() {
        return "TEST";
    }

    @Override
    public IntakeCost cost(UUID actorId, Collection<UUID> itemIds) {
        var sizes =
                drafts.findByIntakeItems(itemIds).values().stream()
                        .map(ExamTest::getId)
                        .map(drafts::toRequest)
                        .flatMap(test ->
                                readable(test).stream()
                                        .map(part -> solver.size(test.examCode(), part)))
                        .toList();
        var left = work.leftForPackages();
        if (sizes.isEmpty()) return new IntakeCost(BigDecimal.ZERO, BigDecimal.ZERO, left);
        List<Cost> costs;
        try {
            costs = costs(actorId, sizes);
        } catch (AiUnavailableException | AiRefusedException e) {
            log.warn("No estimate: {}", e.getMessage());
            throw new ApiException(AiWorkError.AI_WORK_UNAVAILABLE, null);
        }
        return new IntakeCost(
                costs.stream().map(Cost::expected).reduce(BigDecimal.ZERO, BigDecimal::add),
                costs.stream().map(Cost::most).reduce(BigDecimal.ZERO, BigDecimal::add),
                left);
    }

    private List<Cost> costs(UUID actorId, List<Integer> sizes) {
        return ai.post(
                        "/internal/v1/part-check-estimates",
                        UUID.randomUUID(),
                        actorId,
                        new Sizes(sizes),
                        Costs.class,
                        ESTIMATE_TIMEOUT)
                .result()
                .parts();
    }

    private List<Section> readable(SaveTestRequest test) {
        return test.sections().stream()
                .filter(part -> solver.hasKey(part) && !solver.text(part).isBlank())
                .toList();
    }

    @Override
    public void requireReady(UUID actorId) {
        work.requireReady(actorId, ControlApi.AI);
        if (work.leftForPackages().signum() == 0)
            throw new ApiException(AiWorkError.AI_BUDGET_SPENT, null);
    }

    @Override
    public void start(UUID actorId, UUID actionId) {
        work.start(actorId, actionId);
    }

    @Override
    public IntakeSolution solve(UUID actorId, UUID actionId, UUID itemId) {
        var stored = drafts.findByIntakeItems(List.of(itemId)).get(itemId);
        if (stored == null) return new IntakeSolution("DELETED", null, List.of());
        var test = drafts.toRequest(stored.getId());
        var parts = readable(test);
        List<IntakeFinding> findings = new ArrayList<>();
        try {
            for (var part : parts) {
                // One by one: what the last part really cost is in the ledger now.
                var most =
                        costs(actorId, List.of(solver.size(test.examCode(), part)))
                                .getFirst()
                                .most();
                if (most.compareTo(work.leftForPackages()) > 0)
                    return new IntakeSolution("NOT_SOLVED", null, findings);
                var requestId =
                        JobIds.stable(
                                "content.package-check:" + actionId + ":" + part.partCode(),
                                itemId);
                solver.solve("part-checks", requestId, actorId, test.examCode(), part).stream()
                        .map(TestSolverServiceImpl::finding)
                        .forEach(findings::add);
            }
        } catch (AiRefusedException e) {
            log.warn("Item {} was not solved: {}", itemId, e.getMessage());
            return new IntakeSolution("AI_FAILED", null, findings);
        }
        String unheard =
                test.sections().stream()
                        .filter(part -> solver.hasKey(part) && !parts.contains(part))
                        .map(Section::partCode)
                        .collect(Collectors.joining(", "));
        return unheard.isEmpty()
                ? new IntakeSolution(null, null, findings)
                : new IntakeSolution("NO_TRANSCRIPT", unheard, findings);
    }

    private static IntakeFinding finding(ImportMark mark) {
        return new IntakeFinding(
                false,
                mark.code().name(),
                mark.partCode(),
                mark.group(),
                mark.question(),
                mark.text(),
                null);
    }

    @Override
    public void end(UUID actionId) {
        work.end(actionId);
    }
}
