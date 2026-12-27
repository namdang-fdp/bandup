package com.bandup.modules.intake.job;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.IntakeSolver;
import com.bandup.modules.intake.api.dto.IntakeActor;
import com.bandup.modules.intake.api.dto.IntakeContent;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.entity.ActionResult;
import com.bandup.modules.intake.entity.ActionTarget;
import com.bandup.modules.intake.entity.ItemSummary;
import com.bandup.modules.intake.entity.PackageAction;
import com.bandup.modules.intake.enumType.ActionKind;
import com.bandup.modules.intake.enumType.ActionStatus;
import com.bandup.modules.intake.enumType.ItemGroup;
import com.bandup.modules.intake.policy.ItemPolicy;
import com.bandup.modules.intake.repository.IntakeItemRepository;
import com.bandup.modules.intake.repository.IntakePackageRepository;
import com.bandup.modules.intake.repository.PackageActionRepository;
import com.bandup.modules.intake.service.IntakeTypeService;
import com.bandup.modules.intake.service.PackageReviewService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.context.JobContext;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Publishes, returns or takes down the items of one action, each on its own. The module that owns
 * the content keeps its rules: an item it refuses is left behind with the reason. SOLVE only asks
 * AI about them.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PackageActionJob {
    private static final int RETRIES = 3;

    PackageActionRepository actions;
    IntakePackageRepository packages;
    IntakeItemRepository items;
    IntakeTypeService types;
    List<IntakeSolver> solvers;
    PackageReviewService reviews;

    // Two packages with the same tests must not both look before one of them has published.
    // shortcut: the lock lives in this process, use a database lock before running a second backend
    // instance.
    ReentrantLock publishing = new ReentrantLock();

    @Job(name = "Carry out package action %0", retries = RETRIES)
    public void run(UUID actionId, JobContext context) {
        run(actionId, context != JobContext.Null && context.currentRetry() >= RETRIES);
    }

    /**
     * What a retry may repair leaves this method, so JobRunr tries again.
     *
     * @param last no more retry will come
     */
    public void run(UUID actionId, boolean last) {
        var action =
                actions.findById(actionId)
                        .filter(found -> found.getStatus() == ActionStatus.RUNNING)
                        .orElse(null);
        if (action == null) return;
        var handler =
                types.require(packages.findById(action.getPackageId()).orElseThrow().getType());
        Map<UUID, ItemSummary> known =
                items.summaries(action.getPackageId()).stream()
                        .collect(Collectors.toMap(ItemSummary::id, Function.identity()));
        var results = new ArrayList<>(action.getResults());
        var answered = results.stream().map(ActionResult::itemId).collect(Collectors.toSet());
        RuntimeException temporary = null;
        for (var target : action.getItems()) {
            if (answered.contains(target.id())) continue;
            try {
                var item = known.get(target.id());
                results.add(
                        action.getKind() == ActionKind.SOLVE
                                ? solve(handler, action, target, item)
                                : decide(handler, action, target, item));
            } catch (RuntimeException e) {
                log.warn("Item {} has to wait: {}", target.id(), e.getClass().getName());
                temporary = e;
                // AI that is down stays down for the next item, and every try takes minutes.
                if (action.getKind() == ActionKind.SOLVE) break;
                continue;
            }
            if (actions.progress(actionId, results, Instant.now()) == 0) return;
        }
        if (temporary != null && !last) throw temporary;
        reviews.end(actionId, temporary == null ? ActionStatus.COMPLETED : ActionStatus.FAILED);
    }

    private ActionResult decide(
            IntakeHandler<?> handler, PackageAction action, ActionTarget target, ItemSummary item) {
        var id = target.id();
        var content = handler.contents(List.of(id)).get(id);
        var actor = new IntakeActor(action.getActorId(), action.isOwnAllowed());
        var packageId = action.getPackageId();
        String reason = reason(action.getKind(), target, item, content);
        if (reason != null)
            return new ActionResult(id, reason.equals("ALREADY_PUBLISHED"), reason, null);
        try {
            switch (action.getKind()) {
                case PUBLISH -> {
                    publishing.lock();
                    try {
                        var news = handler.recheck(id);
                        if (!news.isEmpty()) return leave(item, news);
                        handler.publish(actor, packageId, id, target.revision());
                    } finally {
                        publishing.unlock();
                    }
                }
                case RETURN ->
                        handler.giveBack(actor, packageId, id, target.revision(), action.getNote());
                case RETRACT -> handler.retract(actor, packageId, id, action.getNote());
                case SOLVE -> throw new IllegalStateException();
            }
        } catch (ApiException e) {
            var status = e.code().status();
            if (status.is5xxServerError() || status.value() == 429) throw e;
            return new ActionResult(id, false, e.code().name(), null);
        }
        return new ActionResult(id, true, null, null);
    }

    private ActionResult solve(
            IntakeHandler<?> handler, PackageAction action, ActionTarget target, ItemSummary item) {
        var id = target.id();
        var content = handler.contents(List.of(id)).get(id);
        String reason = reason(ActionKind.SOLVE, target, item, content);
        if (reason != null) return new ActionResult(id, false, reason, null);
        if (ItemPolicy.solved(item, content))
            return new ActionResult(id, true, "ALREADY_SOLVED", null);
        var solver =
                solvers.stream()
                        .filter(one -> one.type().equals(handler.type()))
                        .findFirst()
                        .orElseThrow();
        var solution = solver.solve(action.getActorId(), action.getId(), id);
        var findings = new LinkedHashSet<>(item.findings());
        if (findings.addAll(solution.findings()))
            items.note(id, List.copyOf(findings), Instant.now());
        if (solution.reason() == null) items.solved(id, content.version());
        return new ActionResult(id, solution.reason() == null, solution.reason(), solution.text());
    }

    /** What stops this item before its module is asked. Null for nothing. */
    private static String reason(
            ActionKind kind, ActionTarget target, ItemSummary item, IntakeContent content) {
        if (content == null) return "DELETED";
        if (kind == ActionKind.RETRACT) return ItemPolicy.published(content) ? null : "NOT_WAITING";
        if (kind == ActionKind.PUBLISH && ItemPolicy.published(content)) return "ALREADY_PUBLISHED";
        if (!ItemPolicy.waiting(content)) return "NOT_WAITING";
        if (!target.revision().equals(content.revision())) return "CHANGED";
        if (kind == ActionKind.RETURN || kind == ActionKind.SOLVE) return null;
        if (ItemPolicy.edited(item, content)) return "CHANGED";
        return ItemPolicy.group(item, content) == ItemGroup.PASSED ? null : "NEEDS_REVIEW";
    }

    /** From now on a person has to look at it. */
    private ActionResult leave(ItemSummary item, List<IntakeFinding> news) {
        items.note(item.id(), news, Instant.now());
        return new ActionResult(item.id(), false, news.getFirst().code(), news.getFirst().text());
    }
}
