package com.bandup.modules.intake.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.IntakeSolver;
import com.bandup.modules.intake.api.dto.IntakeContent;
import com.bandup.modules.intake.dto.request.ListReviewPackagesRequest;
import com.bandup.modules.intake.dto.request.PackageItemsRequest;
import com.bandup.modules.intake.dto.response.PackageActionResponse;
import com.bandup.modules.intake.dto.response.ReviewPackageResponse;
import com.bandup.modules.intake.dto.response.ReviewPackageSummaryResponse;
import com.bandup.modules.intake.dto.response.SolveCostResponse;
import com.bandup.modules.intake.entity.ActionTarget;
import com.bandup.modules.intake.entity.IntakePackage;
import com.bandup.modules.intake.entity.ItemSummary;
import com.bandup.modules.intake.entity.ItemView;
import com.bandup.modules.intake.entity.PackageAction;
import com.bandup.modules.intake.enumType.ActionKind;
import com.bandup.modules.intake.enumType.ActionStatus;
import com.bandup.modules.intake.enumType.ItemGroup;
import com.bandup.modules.intake.enumType.ItemState;
import com.bandup.modules.intake.event.PackageDecidedEvent;
import com.bandup.modules.intake.exception.IntakeError;
import com.bandup.modules.intake.job.PackageActionJob;
import com.bandup.modules.intake.mapper.PackageMapper;
import com.bandup.modules.intake.policy.ItemPolicy;
import com.bandup.modules.intake.policy.SamplePolicy;
import com.bandup.modules.intake.repository.IntakeItemRepository;
import com.bandup.modules.intake.repository.IntakePackageRepository;
import com.bandup.modules.intake.repository.ItemViewRepository;
import com.bandup.modules.intake.repository.PackageActionRepository;
import com.bandup.modules.intake.service.IntakeTypeService;
import com.bandup.modules.intake.service.PackageReviewService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.context.JobContext;
import org.jobrunr.scheduling.JobScheduler;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PackageReviewServiceImpl implements PackageReviewService {
    private static final RateLimit COSTS = new RateLimit("intake-solve-cost", 30, 500);

    IntakePackageRepository packages;
    IntakeItemRepository items;
    ItemViewRepository views;
    PackageActionRepository actions;
    IntakeTypeService types;
    IdentityApi identity;
    ApplicationEventPublisher events;
    JobScheduler jobs;
    TransactionTemplate transaction;
    List<IntakeSolver> solvers;
    RateLimiter limiter;
    PackageMapper mapper;

    @Override
    public Page<ReviewPackageSummaryResponse> list(
            Principal actor, ListReviewPackagesRequest request) {
        var found =
                packages.findBySubmitTrueAndTypeInOrderByIdDesc(
                        types.reviewable(actor.permissions()),
                        PageRequest.of(request.page(), request.size()));
        var inside =
                items.summaries(found.map(IntakePackage::getId).getContent()).stream()
                        .collect(Collectors.groupingBy(ItemSummary::packageId));
        var names = identity.displayNames(found.map(IntakePackage::getSenderId).getContent());
        return found.map(sent -> {
            var all = inside.getOrDefault(sent.getId(), List.of());
            var contents = contents(sent, all);
            Map<ItemGroup, Long> open =
                    all.stream()
                            .filter(item ->
                                    item.state() != ItemState.CREATED
                                            || ItemPolicy.waiting(contents.get(item.id())))
                            .collect(
                                    Collectors.groupingBy(
                                            item -> ItemPolicy.group(item, contents.get(item.id())),
                                            Collectors.counting()));
            return new ReviewPackageSummaryResponse(
                    sent.getId(),
                    sent.getType(),
                    sent.getTitle(),
                    mapper.source(sent),
                    names.get(sent.getSenderId()),
                    sent.getCreatedAt(),
                    all.size(),
                    open.getOrDefault(ItemGroup.PENDING, 0L).intValue(),
                    open.getOrDefault(ItemGroup.PASSED, 0L).intValue(),
                    open.getOrDefault(ItemGroup.NEEDS_REVIEW, 0L).intValue(),
                    open.getOrDefault(ItemGroup.REJECTED, 0L).intValue(),
                    (int) contents.values().stream().filter(ItemPolicy::published).count());
        });
    }

    private Map<UUID, IntakeContent> contents(IntakePackage sent, Collection<ItemSummary> all) {
        return types.require(sent.getType())
                .contents(
                        all.stream()
                                .filter(item -> item.state() == ItemState.CREATED)
                                .map(ItemSummary::id)
                                .toList());
    }

    private IntakePackage require(Principal actor, UUID packageId) {
        return packages.findById(packageId)
                .filter(IntakePackage::isSubmit)
                .filter(sent ->
                        actor.permissions()
                                .contains(types.require(sent.getType()).reviewPermission()))
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    /** One reading of a package. */
    private record Seen(
            List<ItemSummary> items,
            Map<UUID, IntakeContent> contents,
            Set<UUID> samples,
            Set<UUID> read) {
        int samplesRead() {
            return (int) samples.stream().filter(read::contains).count();
        }
    }

    private Seen look(UUID reviewerId, IntakePackage sent) {
        var all = items.summaries(sent.getId());
        var contents = contents(sent, all);
        Map<UUID, Set<UUID>> opened =
                views
                        .findByReviewerIdAndItemIdIn(
                                reviewerId, all.stream().map(ItemSummary::id).toList())
                        .stream()
                        .collect(
                                Collectors.groupingBy(
                                        ItemView::getItemId,
                                        Collectors.mapping(
                                                ItemView::getRevision, Collectors.toSet())));
        // An item the reviewer opened and published on its own still counts. Otherwise each of
        // those would ask for one more sample.
        var read =
                all.stream()
                        .map(ItemSummary::id)
                        .filter(id -> {
                            var content = contents.get(id);
                            var revisions = opened.getOrDefault(id, Set.of());
                            return ItemPolicy.waiting(content)
                                    ? revisions.contains(content.revision())
                                    : ItemPolicy.published(content) && !revisions.isEmpty();
                        })
                        .collect(Collectors.toSet());
        var passed =
                all.stream()
                        .filter(item ->
                                ItemPolicy.group(item, contents.get(item.id())) == ItemGroup.PASSED)
                        .map(ItemSummary::id)
                        .filter(id -> ItemPolicy.waiting(contents.get(id)) || read.contains(id))
                        .toList();
        return new Seen(
                all,
                contents,
                new HashSet<>(SamplePolicy.pick(sent.getId(), reviewerId, passed)),
                read);
    }

    @Override
    public ReviewPackageResponse get(Principal actor, UUID packageId) {
        var sent = require(actor, packageId);
        var seen = look(actor.id(), sent);
        boolean own = sent.getSenderId().equals(actor.id());
        boolean decides = mayDecide(actor, types.require(sent.getType()));
        return new ReviewPackageResponse(
                sent.getId(),
                sent.getType(),
                sent.getTitle(),
                mapper.source(sent),
                identity.displayNames(List.of(sent.getSenderId())).get(sent.getSenderId()),
                sent.getTokenName(),
                sent.getCreatedAt(),
                pending(seen.items()),
                own,
                decides && (!own || admin(actor)),
                decides,
                solver(sent).isPresent(),
                new ReviewPackageResponse.Samples(seen.samples().size(), seen.samplesRead()),
                seen.items().stream().map(item -> response(item, seen)).toList(),
                actions.findFirstByPackageIdOrderByIdDesc(packageId)
                        .map(mapper::toResponse)
                        .orElse(null));
    }

    private ReviewPackageResponse.Item response(ItemSummary item, Seen seen) {
        var content = seen.contents().get(item.id());
        return new ReviewPackageResponse.Item(
                item.id(),
                item.ref(),
                ItemPolicy.group(item, content),
                ItemPolicy.edited(item, content),
                mapper.toResponses(item.findings()),
                ItemPolicy.waiting(content) ? content.revision() : null,
                seen.samples().contains(item.id()),
                seen.read().contains(item.id()),
                ItemPolicy.solved(item, content),
                mapper.toResponse(content));
    }

    private static boolean pending(List<ItemSummary> all) {
        return all.stream().anyMatch(item -> item.state() == ItemState.PENDING);
    }

    private static boolean mayDecide(Principal actor, IntakeHandler<?> handler) {
        return actor.permissions().contains(handler.publishPermission());
    }

    /** Only ADMIN has this permission, and only with MFA and a sign-in under 12 hours old. */
    private static boolean admin(Principal actor) {
        return actor.permissions().contains("user:manage");
    }

    @Override
    @Transactional
    public void view(Principal actor, UUID packageId, UUID itemId, UUID revision) {
        var sent = require(actor, packageId);
        if (!items.existsByIdAndPackageId(itemId, packageId))
            throw new ApiException(CommonError.NOT_FOUND, null);
        var content = types.require(sent.getType()).contents(List.of(itemId)).get(itemId);
        if (!ItemPolicy.waiting(content) || !revision.equals(content.revision()))
            throw new ApiException(IntakeError.ITEM_CHANGED, null);
        views.insert(itemId, actor.id(), revision, Instant.now());
    }

    @Override
    public PackageActionResponse publish(
            Principal actor, UUID packageId, List<PackageItemsRequest.Item> chosen) {
        var sent = require(actor, packageId);
        requireDecider(actor, sent);
        if (sent.getSenderId().equals(actor.id()) && !admin(actor))
            throw new ApiException(IntakeError.OWN_PACKAGE, null);
        var seen = look(actor.id(), sent);
        var targets = targets(seen.items(), chosen);
        if (seen.samplesRead() < seen.samples().size())
            throw new ApiException(
                    IntakeError.SAMPLES_UNREAD,
                    Map.of("needed", seen.samples().size(), "read", seen.samplesRead()));
        return start(actor, sent, ActionKind.PUBLISH, seen.items(), targets, null, id -> {});
    }

    @Override
    public PackageActionResponse giveBack(
            Principal actor, UUID packageId, List<PackageItemsRequest.Item> chosen, String note) {
        var sent = require(actor, packageId);
        var all = items.summaries(packageId);
        return start(actor, sent, ActionKind.RETURN, all, targets(all, chosen), note, id -> {});
    }

    @Override
    public PackageActionResponse retract(Principal actor, UUID packageId, String note) {
        var sent = require(actor, packageId);
        requireDecider(actor, sent);
        var all = items.summaries(packageId);
        var contents = contents(sent, all);
        var targets =
                all.stream()
                        .filter(item -> ItemPolicy.published(contents.get(item.id())))
                        .map(item -> new ActionTarget(item.id(), null))
                        .toList();
        return start(actor, sent, ActionKind.RETRACT, all, targets, note, id -> {});
    }

    private Optional<IntakeSolver> solver(IntakePackage sent) {
        return solvers.stream().filter(one -> one.type().equals(sent.getType())).findFirst();
    }

    private IntakeSolver requireSolver(IntakePackage sent) {
        return solver(sent).orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    @Override
    public SolveCostResponse solveCost(
            Principal actor, UUID packageId, List<PackageItemsRequest.Item> chosen) {
        var sent = require(actor, packageId);
        var solver = requireSolver(sent);
        limiter.check(COSTS, actor.id());
        var all = items.summaries(packageId);
        targets(all, chosen);
        // Those that are solved already cost nothing.
        var ids = chosen.stream().map(PackageItemsRequest.Item::id).collect(Collectors.toSet());
        var contents = contents(sent, all);
        var open =
                all.stream()
                        .filter(item -> ids.contains(item.id()))
                        .filter(item -> !ItemPolicy.solved(item, contents.get(item.id())))
                        .map(ItemSummary::id)
                        .toList();
        return mapper.toResponse(solver.cost(actor.id(), open));
    }

    @Override
    public PackageActionResponse solve(
            Principal actor, UUID packageId, List<PackageItemsRequest.Item> chosen) {
        var sent = require(actor, packageId);
        var solver = requireSolver(sent);
        var all = items.summaries(packageId);
        var targets = targets(all, chosen);
        solver.requireReady(actor.id());
        return start(
                actor,
                sent,
                ActionKind.SOLVE,
                all,
                targets,
                null,
                id -> solver.start(actor.id(), id));
    }

    private void requireDecider(Principal actor, IntakePackage sent) {
        if (!mayDecide(actor, types.require(sent.getType())))
            throw new ApiException(CommonError.FORBIDDEN, null);
    }

    private static List<ActionTarget> targets(
            List<ItemSummary> all, List<PackageItemsRequest.Item> chosen) {
        var known = all.stream().map(ItemSummary::id).collect(Collectors.toSet());
        // Also refuses an id that comes twice.
        if (!chosen.stream().allMatch(item -> known.remove(item.id())))
            throw new ApiException(CommonError.NOT_FOUND, null);
        return chosen.stream().map(item -> new ActionTarget(item.id(), item.revision())).toList();
    }

    private PackageActionResponse start(
            Principal actor,
            IntakePackage sent,
            ActionKind kind,
            List<ItemSummary> all,
            List<ActionTarget> targets,
            String note,
            Consumer<UUID> stored) {
        // Its samples and its items are not final yet.
        if (pending(all)) throw new ApiException(IntakeError.PACKAGE_BUSY, null);
        var action = new PackageAction();
        action.setPackageId(sent.getId());
        action.setActorId(actor.id());
        action.setKind(kind);
        action.setOwnAllowed(admin(actor));
        action.setNote(note);
        action.setItems(targets);
        action.setResults(List.of());
        action.setStatus(ActionStatus.RUNNING);
        try {
            transaction.executeWithoutResult(status -> {
                actions.saveAndFlush(action);
                stored.accept(action.getId());
            });
        } catch (DataIntegrityViolationException e) {
            // The unique index lets one action run for each package.
            throw new ApiException(IntakeError.PACKAGE_BUSY, null);
        }
        // Committed by now. If this is lost, PackageUpkeepJob ends the action.
        UUID id = action.getId();
        jobs.<PackageActionJob>enqueue(job -> job.run(id, JobContext.Null));
        return mapper.toResponse(action);
    }

    @Override
    @Transactional
    public void end(UUID actionId, ActionStatus status) {
        if (actions.end(actionId, status, Instant.now()) == 0) return;
        var action = actions.findById(actionId).orElseThrow();
        var sent = packages.findById(action.getPackageId()).orElseThrow();
        if (action.getKind() == ActionKind.SOLVE) {
            // Nothing the sender has to know: nobody decided anything.
            solver(sent).ifPresent(solver -> solver.end(actionId));
            return;
        }
        int count =
                (int)
                        action.getResults().stream()
                                .filter(result -> result.done() && result.reason() == null)
                                .count();
        if (count == 0) return;
        events.publishEvent(
                new PackageDecidedEvent(
                        actionId,
                        sent.getId(),
                        sent.getSenderId(),
                        sent.getTitle(),
                        action.getKind().name(),
                        count,
                        action.getNote(),
                        sent.getSenderId().equals(action.getActorId()),
                        Instant.now()));
    }
}
