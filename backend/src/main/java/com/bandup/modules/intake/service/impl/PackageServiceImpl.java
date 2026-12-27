package com.bandup.modules.intake.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.security.TokenAuthenticator.Token;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.dto.IntakeCheck;
import com.bandup.modules.intake.api.dto.IntakeContent;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.dto.request.CreateIntakeUploadRequest;
import com.bandup.modules.intake.dto.request.ListPackagesRequest;
import com.bandup.modules.intake.dto.request.SendPackageRequest;
import com.bandup.modules.intake.dto.response.IntakeUploadResponse;
import com.bandup.modules.intake.dto.response.PackageCheckResponse;
import com.bandup.modules.intake.dto.response.PackageResponse;
import com.bandup.modules.intake.dto.response.PackageSummaryResponse;
import com.bandup.modules.intake.entity.IntakeItem;
import com.bandup.modules.intake.entity.IntakePackage;
import com.bandup.modules.intake.entity.ItemSummary;
import com.bandup.modules.intake.enumType.ItemState;
import com.bandup.modules.intake.exception.IntakeError;
import com.bandup.modules.intake.job.PackageJob;
import com.bandup.modules.intake.mapper.PackageMapper;
import com.bandup.modules.intake.policy.PackagePolicy;
import com.bandup.modules.intake.repository.IntakeItemRepository;
import com.bandup.modules.intake.repository.IntakePackageRepository;
import com.bandup.modules.intake.service.IntakeTypeService;
import com.bandup.modules.intake.service.PackageService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.cfg.JsonNodeFeature;

import java.io.OutputStream;
import java.security.DigestOutputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PackageServiceImpl implements PackageService {
    IntakePackageRepository packages;
    IntakeItemRepository items;
    IntakeTypeService types;
    IdentityApi identity;
    RateLimiter limiter;
    JobScheduler jobs;
    TransactionTemplate transaction;
    ObjectMapper mapper;
    PackageMapper responses;

    @Override
    public PackageCheckResponse check(UUID senderId, Token token, SendPackageRequest request) {
        var handler = accept(senderId, token, request);
        limiter.check(PackagePolicy.CHECKS, senderId);
        var checked =
                types.check(
                        handler,
                        new IntakeCheck(request.submit(), senderId, List.of()),
                        data(request));
        var result = new ArrayList<PackageCheckResponse.Item>();
        for (int i = 0; i < checked.size(); i++) {
            var item = request.items().get(i);
            result.add(
                    new PackageCheckResponse.Item(
                            item.ref(),
                            checked.get(i).accepted(),
                            responses.toResponses(withNotes(checked.get(i).findings(), item))));
        }
        return new PackageCheckResponse(result);
    }

    @Override
    public PackageResponse send(UUID senderId, Token token, SendPackageRequest request) {
        String hash = hash(request);
        var known = packages.findBySenderIdAndSenderRef(senderId, request.senderRef());
        if (known.isPresent()) return same(known.get(), hash);
        var handler = accept(senderId, token, request);
        var limit = PackagePolicy.packages(token.bulk());
        limiter.check(limit, senderId);
        IntakePackage saved;
        try {
            saved = transaction.execute(status -> store(senderId, token, request, hash, handler));
        } catch (DataIntegrityViolationException e) {
            // The same request arrived twice at once, and the unique index let one in.
            limiter.giveBack(limit, senderId);
            return same(
                    packages.findBySenderIdAndSenderRef(senderId, request.senderRef())
                            .orElseThrow(() -> e),
                    hash);
        }
        // After the commit, or the job could start before its package is there. If this is lost,
        // PackageUpkeepJob queues it again.
        UUID id = saved.getId();
        jobs.<PackageJob>enqueue(JobIds.stable("intake.package", id), job -> job.run(id));
        return response(saved);
    }

    private PackageResponse same(IntakePackage known, String hash) {
        if (!known.getContentHash().equals(hash))
            throw new ApiException(IntakeError.SENDER_REF_USED, null);
        return response(known);
    }

    /** What can be refused before looking at any item. */
    private IntakeHandler<?> accept(UUID senderId, Token token, SendPackageRequest request) {
        var handler = sendable(senderId, token, request.type());
        int max = PackagePolicy.items(token.bulk());
        if (request.items().size() > max)
            throw new ApiException(IntakeError.TOO_MANY_ITEMS, Map.of("max", max));
        var refs = new HashSet<String>();
        for (var item : request.items())
            if (!refs.add(item.ref()))
                throw new ApiException(IntakeError.DUPLICATE_REF, Map.of("ref", item.ref()));
        if (request.submit() && request.source() == null)
            throw new ApiException(IntakeError.SOURCE_REQUIRED, null);
        return handler;
    }

    private IntakeHandler<?> sendable(UUID senderId, Token token, String type) {
        var handler = types.require(type);
        if (handler.bulkOnly() && !token.bulk())
            throw new ApiException(IntakeError.BULK_TOKEN_REQUIRED, null);
        if (!identity.hasPermission(senderId, handler.sendPermission()))
            throw new ApiException(CommonError.FORBIDDEN, null);
        return handler;
    }

    @Override
    public IntakeUploadResponse upload(
            UUID senderId, Token token, CreateIntakeUploadRequest request) {
        return responses.toResponse(
                sendable(senderId, token, request.type())
                        .upload(senderId, token.bulk(), request.kind(), request.contentType()));
    }

    private static List<JsonNode> data(SendPackageRequest request) {
        return request.items().stream().map(SendPackageRequest.Item::data).toList();
    }

    /** What the machine found comes first, then what the sender is not sure of. */
    private static List<IntakeFinding> withNotes(
            List<IntakeFinding> findings, SendPackageRequest.Item item) {
        return Stream.concat(
                        findings.stream(),
                        item.notes().stream()
                                .map(note ->
                                        new IntakeFinding(
                                                false,
                                                "SENDER_NOTE",
                                                note.part(),
                                                note.group(),
                                                note.question(),
                                                note.text().strip(),
                                                null)))
                .toList();
    }

    private IntakePackage store(
            UUID senderId,
            Token token,
            SendPackageRequest request,
            String hash,
            IntakeHandler<?> handler) {
        var sent = new IntakePackage();
        sent.setSenderId(senderId);
        sent.setSenderRef(request.senderRef());
        sent.setContentHash(hash);
        sent.setType(handler.type());
        sent.setTitle(request.title().strip());
        if (request.source() != null) {
            sent.setSourceKind(request.source().kind());
            sent.setSourceName(request.source().name().strip());
            sent.setSourceUrl(request.source().url());
        }
        sent.setSubmit(request.submit());
        sent.setBulk(token.bulk());
        sent.setTokenId(token.id());
        sent.setTokenName(token.name());
        packages.saveAndFlush(sent);
        // Whatever cannot be read is refused now, and the job never sees it.
        var read = types.read(handler, data(request));
        for (int i = 0; i < read.size(); i++) {
            var item = new IntakeItem();
            item.setPackageId(sent.getId());
            item.setOrderIndex(i);
            item.setRef(request.items().get(i).ref());
            if (read.get(i).accepted()) {
                item.setState(ItemState.PENDING);
                item.setData(mapper.writeValueAsString(request.items().get(i).data()));
            } else {
                item.setState(ItemState.REJECTED);
            }
            item.setFindings(withNotes(read.get(i).findings(), request.items().get(i)));
            items.save(item);
        }
        items.flush();
        return sent;
    }

    /** Of the request as we understood it. The order of fields in the JSON does not matter. */
    private String hash(SendPackageRequest request) {
        try {
            var digest = MessageDigest.getInstance("SHA-256");
            // Written into the digest piece by piece: a package may be 10 MB.
            mapper.writer()
                    .with(JsonNodeFeature.WRITE_PROPERTIES_SORTED)
                    .writeValue(
                            new DigestOutputStream(OutputStream.nullOutputStream(), digest),
                            request);
            return HexFormat.of().formatHex(digest.digest());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Override
    public Page<PackageSummaryResponse> list(UUID senderId, ListPackagesRequest request) {
        var found =
                packages.findOf(
                        senderId,
                        request.senderRef(),
                        request.type(),
                        PageRequest.of(request.page(), request.size()));
        Map<UUID, List<ItemSummary>> inside =
                items.summaries(found.map(IntakePackage::getId).getContent()).stream()
                        .collect(Collectors.groupingBy(ItemSummary::packageId));
        return found.map(sent -> {
            var all = inside.getOrDefault(sent.getId(), List.of());
            Map<String, Long> now =
                    contents(sent, all).values().stream()
                            .collect(
                                    Collectors.groupingBy(
                                            IntakeContent::state, Collectors.counting()));
            return responses.toResponse(
                    sent,
                    all.size(),
                    count(all, ItemState.PENDING),
                    count(all, ItemState.REJECTED),
                    now.getOrDefault("DRAFT", 0L).intValue(),
                    now.getOrDefault("IN_REVIEW", 0L).intValue(),
                    now.getOrDefault("PUBLISHED", 0L).intValue(),
                    now.getOrDefault("ARCHIVED", 0L).intValue());
        });
    }

    private static int count(List<ItemSummary> all, ItemState state) {
        return (int) all.stream().filter(item -> item.state() == state).count();
    }

    @Override
    public PackageResponse get(UUID senderId, UUID packageId) {
        return response(
                packages.findByIdAndSenderId(packageId, senderId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null)));
    }

    private Map<UUID, IntakeContent> contents(IntakePackage sent, List<ItemSummary> all) {
        return types.require(sent.getType())
                .contents(
                        all.stream()
                                .filter(item -> item.state() == ItemState.CREATED)
                                .map(ItemSummary::id)
                                .toList());
    }

    private PackageResponse response(IntakePackage sent) {
        var all = items.summaries(sent.getId());
        var contents = contents(sent, all);
        return responses.toResponse(
                sent,
                count(all, ItemState.PENDING) > 0,
                all.stream()
                        .map(item -> responses.toResponse(item, contents.get(item.id())))
                        .toList());
    }
}
