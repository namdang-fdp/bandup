package com.bandup.modules.intake.job;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.dto.IntakeCheck;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.entity.IntakeItem;
import com.bandup.modules.intake.entity.IntakePackage;
import com.bandup.modules.intake.enumType.ItemState;
import com.bandup.modules.intake.repository.IntakeItemRepository;
import com.bandup.modules.intake.repository.IntakePackageRepository;
import com.bandup.modules.intake.service.IntakeTypeService;
import com.bandup.modules.intake.service.IntakeTypeService.Checked;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Turns the items of one package into content, each on its own. The module that owns the content
 * commits first and this one afterwards, so a job that dies in between runs again: the handler then
 * gives the content it already made for the item.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PackageJob {
    IntakePackageRepository packages;
    IntakeItemRepository items;
    IntakeTypeService types;
    ObjectMapper mapper;

    /** PackageUpkeepJob queues it again when these tries were not enough. */
    @Job(name = "Take in package %0", retries = 3)
    public void run(UUID packageId) {
        var sent = packages.findById(packageId).orElse(null);
        if (sent != null) take(sent, types.require(sent.getType()));
    }

    private <T> void take(IntakePackage sent, IntakeHandler<T> handler) {
        var readable =
                items.findByPackageIdOrderByOrderIndex(sent.getId()).stream()
                        .filter(item -> item.getData() != null)
                        .toList();
        if (readable.stream().noneMatch(item -> item.getState() == ItemState.PENDING)) return;
        // All of them, also those that are done: copies inside one package must be found.
        var checked =
                types.check(
                        handler,
                        new IntakeCheck(
                                sent.isSubmit(),
                                // Reviewers read what is found, and drafts are none of their
                                // business.
                                sent.isSubmit() ? null : sent.getSenderId(),
                                readable.stream().map(IntakeItem::getId).toList()),
                        readable.stream().map(item -> mapper.readTree(item.getData())).toList());
        RuntimeException temporary = null;
        for (int i = 0; i < readable.size(); i++) {
            var item = readable.get(i);
            if (item.getState() != ItemState.PENDING) continue;
            try {
                take(sent, handler, item, checked.get(i));
            } catch (RuntimeException e) {
                log.warn("Item {} has to wait: {}", item.getId(), e.getClass().getName());
                temporary = e;
            }
        }
        if (temporary != null) throw temporary;
    }

    private <T> void take(
            IntakePackage sent, IntakeHandler<T> handler, IntakeItem item, Checked<T> checked) {
        var findings = new ArrayList<>(checked.findings());
        // Until now an item holds only the notes of its sender.
        findings.addAll(item.getFindings());
        if (!checked.accepted()) {
            finish(item, ItemState.REJECTED, findings, null);
            return;
        }
        try {
            handler.create(sent.getSenderId(), !sent.isBulk(), item.getId(), checked.data());
        } catch (ApiException e) {
            findings.addFirst(refusal(e));
            finish(item, ItemState.REJECTED, findings, null);
            return;
        }
        if (sent.isSubmit())
            try {
                handler.submit(sent.getSenderId(), !sent.isBulk(), item.getId());
            } catch (ApiException e) {
                // It stays a draft of the sender.
                findings.addFirst(refusal(e));
            }
        var content = handler.contents(List.of(item.getId())).get(item.getId());
        finish(item, ItemState.CREATED, findings, content == null ? null : content.version());
    }

    /** Throws the exception again when trying later may help. */
    private static IntakeFinding refusal(ApiException e) {
        var status = e.code().status();
        if (status.is5xxServerError() || status.value() == 429) throw e;
        return new IntakeFinding(true, e.code().name(), null, null, null, null, null);
    }

    private void finish(
            IntakeItem item, ItemState state, List<IntakeFinding> findings, Integer version) {
        items.finish(item.getId(), state, findings, version, Instant.now());
    }
}
