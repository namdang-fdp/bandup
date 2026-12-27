package com.bandup.modules.intake.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.security.TokenAuthenticator.Token;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.intake.api.IntakeEditor;
import com.bandup.modules.intake.api.IntakeItemApi;
import com.bandup.modules.intake.api.dto.IntakeCheck;
import com.bandup.modules.intake.api.dto.IntakeContent;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.dto.request.SendPackageRequest;
import com.bandup.modules.intake.dto.request.UpdateItemRequest;
import com.bandup.modules.intake.dto.response.ItemDetailResponse;
import com.bandup.modules.intake.entity.IntakeItem;
import com.bandup.modules.intake.entity.IntakePackage;
import com.bandup.modules.intake.enumType.ItemState;
import com.bandup.modules.intake.exception.IntakeError;
import com.bandup.modules.intake.mapper.PackageMapper;
import com.bandup.modules.intake.policy.ItemPolicy;
import com.bandup.modules.intake.policy.PackagePolicy;
import com.bandup.modules.intake.repository.IntakeItemRepository;
import com.bandup.modules.intake.repository.IntakePackageRepository;
import com.bandup.modules.intake.service.IntakeTypeService;
import com.bandup.modules.intake.service.ItemService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.UnaryOperator;

/**
 * The module of the content commits first and the findings follow, as in {@code PackageJob}. If the
 * second step is lost, the version no longer fits and a reviewer has to look at the item.
 */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ItemServiceImpl implements ItemService, IntakeItemApi {
    private static final int TRIES = 3;

    /** Enough to notice a change; it protects nothing. */
    private static final int VERSION_LENGTH = 16;

    IntakePackageRepository packages;
    IntakeItemRepository items;
    IntakeTypeService types;
    RateLimiter limiter;
    PackageMapper responses;
    ObjectMapper mapper;

    private record Own(IntakePackage sent, IntakeItem item) {}

    @Override
    public ItemDetailResponse get(UUID senderId, UUID itemId) {
        return response(senderId, own(senderId, itemId));
    }

    @Override
    public ItemDetailResponse update(
            UUID senderId, Token token, UUID itemId, UpdateItemRequest request) {
        var own = own(senderId, itemId);
        update(senderId, token.bulk(), own, editor(senderId, token.bulk(), own), request);
        return get(senderId, itemId);
    }

    private <T> void update(
            UUID senderId,
            boolean bulk,
            Own own,
            IntakeEditor<T> editor,
            UpdateItemRequest request) {
        var content = editable(own, editor);
        T before = editor.read(senderId, own.item().getId());
        if (!version(before).equals(request.version())
                || !replace(
                        senderId,
                        bulk,
                        own,
                        editor,
                        content,
                        before,
                        request.data(),
                        request.notes())) throw new ApiException(IntakeError.ITEM_OUTDATED, null);
    }

    @Override
    public <T> void change(
            UUID senderId, boolean bulk, UUID itemId, Class<T> type, UnaryOperator<T> change) {
        var own = own(senderId, itemId);
        var editor = editor(senderId, bulk, own);
        if (editor.dataType() != type)
            throw new ApiException(IntakeError.WRONG_TYPE, Map.of("type", editor.type()));
        @SuppressWarnings("unchecked") // Its data type was just compared.
        var known = (IntakeEditor<T>) editor;
        for (int i = 0; i < TRIES; i++) {
            var content = editable(own, known);
            T before = known.read(senderId, itemId);
            T after = change.apply(before);
            if (after.equals(before)
                    || replace(
                            senderId,
                            bulk,
                            own,
                            known,
                            content,
                            before,
                            mapper.valueToTree(after),
                            null)) return;
        }
        throw new ApiException(IntakeError.ITEM_OUTDATED, null);
    }

    /**
     * @return false when the content is no longer {@code before}
     */
    private <T> boolean replace(
            UUID senderId,
            boolean bulk,
            Own own,
            IntakeEditor<T> editor,
            IntakeContent content,
            T before,
            JsonNode data,
            List<SendPackageRequest.Note> notes) {
        UUID itemId = own.item().getId();
        // Reviewers read what is found in a package for everybody, and drafts are none of their
        // business.
        var check =
                new IntakeCheck(
                        ItemPolicy.waiting(content),
                        own.sent().isSubmit() ? null : senderId,
                        List.of(itemId));
        var checked = types.check(editor, check, List.of(data)).getFirst();
        if (!checked.accepted())
            throw new ApiException(
                    IntakeError.ITEM_REFUSED, responses.toResponses(checked.findings()));
        if (!editor.replace(senderId, !bulk, itemId, before, checked.data())) return false;
        List<IntakeFinding> findings = new ArrayList<>(checked.findings());
        findings.addAll(
                notes == null
                        ? own.item().getFindings().stream()
                                .filter(old -> old.code().equals(PackageServiceImpl.SENDER_NOTE))
                                .toList()
                        : PackageServiceImpl.findings(notes));
        var now = editor.contents(List.of(itemId)).get(itemId);
        items.changed(itemId, findings, now == null ? null : now.version(), Instant.now());
        return true;
    }

    @Override
    public void delete(UUID senderId, Token token, UUID itemId) {
        var own = own(senderId, itemId);
        var editor = editor(senderId, token.bulk(), own);
        if (ItemPolicy.waiting(editable(own, editor)))
            throw new ApiException(IntakeError.ITEM_NOT_EDITABLE, Map.of("state", "IN_REVIEW"));
        editor.delete(senderId, itemId);
    }

    private Own own(UUID senderId, UUID itemId) {
        return items.findById(itemId)
                .flatMap(item ->
                        packages.findByIdAndSenderId(item.getPackageId(), senderId)
                                .map(sent -> new Own(sent, item)))
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    /** What somebody may change with their token. */
    private IntakeEditor<?> editor(UUID senderId, boolean bulk, Own own) {
        var handler = types.requireSendable(senderId, bulk, own.sent().getType());
        if (!(handler instanceof IntakeEditor<?> editor))
            throw new ApiException(IntakeError.TYPE_NOT_EDITABLE, null);
        limiter.check(PackagePolicy.EDITS, senderId);
        return editor;
    }

    /** What nobody else can see yet. */
    private static IntakeContent editable(Own own, IntakeEditor<?> editor) {
        UUID itemId = own.item().getId();
        if (own.item().getState() == ItemState.PENDING)
            throw new ApiException(IntakeError.PACKAGE_BUSY, null);
        var content = editor.contents(List.of(itemId)).get(itemId);
        if (content == null) throw new ApiException(CommonError.NOT_FOUND, null);
        if (!ItemPolicy.unpublished(content))
            throw new ApiException(IntakeError.ITEM_NOT_EDITABLE, Map.of("state", content.state()));
        return content;
    }

    private ItemDetailResponse response(UUID senderId, Own own) {
        var item = own.item();
        var handler = types.require(own.sent().getType());
        var content =
                item.getState() == ItemState.CREATED
                        ? handler.contents(List.of(item.getId())).get(item.getId())
                        : null;
        String state =
                content != null
                        ? content.state()
                        : item.getState() == ItemState.CREATED ? "DELETED" : item.getState().name();
        Object current =
                content != null && handler instanceof IntakeEditor<?> editor
                        ? editor.read(senderId, item.getId())
                        : null;
        return new ItemDetailResponse(
                item.getId(),
                own.sent().getId(),
                own.sent().getType(),
                item.getRef(),
                state,
                current != null && ItemPolicy.unpublished(content) ? version(current) : null,
                current != null,
                current != null
                        ? mapper.valueToTree(current)
                        : item.getData() == null ? null : mapper.readTree(item.getData()),
                responses.toResponses(item.getFindings()));
    }

    private String version(Object content) {
        try {
            var hash =
                    MessageDigest.getInstance("SHA-256")
                            .digest(
                                    mapper.writeValueAsString(content)
                                            .getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash).substring(0, VERSION_LENGTH);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
