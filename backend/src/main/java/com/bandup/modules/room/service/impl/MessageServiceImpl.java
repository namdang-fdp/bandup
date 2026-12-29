package com.bandup.modules.room.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.community.api.CommunityApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.room.dto.request.SendMessageRequest;
import com.bandup.modules.room.dto.response.MessageResponse;
import com.bandup.modules.room.entity.MessageReaction;
import com.bandup.modules.room.entity.Room;
import com.bandup.modules.room.entity.RoomMessage;
import com.bandup.modules.room.entity.UnreadMessages;
import com.bandup.modules.room.enumType.ReactionKind;
import com.bandup.modules.room.enumType.RoomKind;
import com.bandup.modules.room.exception.RoomError;
import com.bandup.modules.room.mapper.MessageMapper;
import com.bandup.modules.room.policy.AlleyPolicy;
import com.bandup.modules.room.policy.RoomPolicy;
import com.bandup.modules.room.repository.MessageReactionRepository;
import com.bandup.modules.room.repository.RoomMemberRepository;
import com.bandup.modules.room.repository.RoomMessageRepository;
import com.bandup.modules.room.repository.RoomReportRepository;
import com.bandup.modules.room.service.AlleyLockService;
import com.bandup.modules.room.service.MessageService;
import com.bandup.modules.room.service.RoomAccessService;
import com.bandup.modules.room.service.RoomLiveService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class MessageServiceImpl implements MessageService {
    private static final RateLimit SEND_LIMIT = new RateLimit("room-message", 20, 1000);
    private static final RateLimit CHANGE_LIMIT = new RateLimit("room-message-change", 60, 3000);
    private static final Limit PAGE = Limit.of(50);

    /** After every real id. */
    private static final UUID END = new UUID(-1, -1);

    RoomMessageRepository messages;
    MessageReactionRepository reactions;
    RoomMemberRepository members;
    RoomReportRepository reports;
    RoomAccessService access;
    RoomLiveService live;
    CommunityApi community;
    IdentityApi identity;
    MessageMapper mapper;
    RoomPolicy policy;
    AlleyPolicy alleys;
    AlleyLockService silenced;
    RateLimiter limiter;

    @Override
    @Transactional(readOnly = true)
    public List<MessageResponse> page(UUID actorId, UUID roomId, UUID before) {
        access.inside(actorId, roomId);
        var hidden = hidden(actorId);
        var found =
                messages.findPage(
                        roomId,
                        before == null ? END : before,
                        members.readsFrom(roomId, actorId),
                        hidden,
                        PAGE);
        return responses(found, hidden);
    }

    @Override
    @Transactional
    public MessageResponse send(UUID actorId, UUID roomId, SendMessageRequest request) {
        var room = access.inside(actorId, roomId);
        var earlier = messages.findByUserIdAndClientId(actorId, request.clientId());
        if (earlier.isPresent()) return response(earlier.get(), hidden(actorId));
        requireFit(room, actorId, request.content());
        limiter.check(SEND_LIMIT, actorId);
        var quoted =
                request.replyToId() == null ? null : readable(actorId, roomId, request.replyToId());
        var message =
                messages.saveAndFlush(
                        new RoomMessage(
                                roomId,
                                actorId,
                                request.clientId(),
                                request.content().strip(),
                                quoted == null ? null : quoted.getId(),
                                Instant.now()));
        members.findActive(roomId, actorId).orElseThrow().setLastReadId(message.getId());
        broadcast(message);
        return response(message, hidden(actorId));
    }

    /** The alley shows words over heads, and not those of somebody several people reported. */
    private void requireFit(Room room, UUID actorId, String content) {
        if (room.isStudy()) return;
        silenced.requireOpen(actorId);
        if (content.strip().length() > AlleyPolicy.MESSAGE_LENGTH)
            throw new ApiException(
                    CommonError.INVALID_REQUEST, Map.of("limit", AlleyPolicy.MESSAGE_LENGTH));
    }

    @Override
    @Transactional
    public MessageResponse edit(UUID actorId, UUID roomId, UUID messageId, String content) {
        var room = access.inside(actorId, roomId);
        var message =
                messages.findByIdAndRoomId(messageId, roomId)
                        .filter(found -> found.getUserId().equals(actorId) && !found.isDeleted())
                        .orElseThrow(MessageServiceImpl::notFound);
        if (!message.isEditable(Instant.now()))
            throw new ApiException(RoomError.MESSAGE_TOO_OLD, null);
        requireFit(room, actorId, content);
        limiter.check(CHANGE_LIMIT, actorId);
        message.edit(content.strip(), Instant.now());
        messages.flush();
        broadcast(message);
        return response(message, hidden(actorId));
    }

    @Override
    @Transactional
    public void delete(UUID actorId, UUID roomId, UUID messageId) {
        var room = access.inside(actorId, roomId);
        var message =
                messages.findByIdAndRoomId(messageId, roomId)
                        .orElseThrow(MessageServiceImpl::notFound);
        if (!message.getUserId().equals(actorId) && !actorId.equals(room.getHostId()))
            throw new ApiException(RoomError.NOT_HOST, null);
        erase(message);
    }

    @Override
    @Transactional
    public void moderate(UUID messageId) {
        messages.findById(messageId).ifPresent(this::erase);
    }

    private void erase(RoomMessage message) {
        if (message.isDeleted()) return;
        reactions.deleteByMessageId(message.getId());
        message.delete(Instant.now());
        messages.flush();
        broadcast(message);
    }

    @Override
    @Transactional
    public MessageResponse react(UUID actorId, UUID roomId, UUID messageId, ReactionKind kind) {
        access.inside(actorId, roomId);
        var message = readable(actorId, roomId, messageId);
        limiter.check(CHANGE_LIMIT, actorId);
        reactions
                .findById(new MessageReaction.Key(messageId, actorId))
                .ifPresent(reactions::delete);
        reactions.flush();
        if (kind != null)
            reactions.saveAndFlush(new MessageReaction(messageId, actorId, kind, Instant.now()));
        broadcast(message);
        return response(message, hidden(actorId));
    }

    @Override
    @Transactional
    public void read(UUID actorId, UUID roomId, UUID messageId) {
        access.inside(actorId, roomId);
        messages.findByIdAndRoomId(messageId, roomId).orElseThrow(MessageServiceImpl::notFound);
        members.markRead(roomId, actorId, messageId);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Integer> unread(UUID actorId) {
        return messages.countUnread(actorId, hidden(actorId)).stream()
                .collect(Collectors.toMap(UnreadMessages::roomId, room -> (int) room.unread()));
    }

    @Override
    @Transactional
    public void deleteOld(Instant now) {
        messages.deleteBefore(RoomKind.STUDY, now.minus(policy.messagesKept()));
        messages.deleteBefore(RoomKind.ALLEY, now.minus(alleys.messagesKept()));
    }

    @Override
    @Transactional(readOnly = true)
    public RoomMessage readable(UUID actorId, UUID roomId, UUID messageId) {
        var hidden = hidden(actorId);
        var since = members.readsFrom(roomId, actorId);
        return messages.findByIdAndRoomId(messageId, roomId)
                .filter(found -> !found.isDeleted() && isShown(found, hidden))
                .filter(found -> !found.getCreatedAt().isBefore(since))
                .orElseThrow(MessageServiceImpl::notFound);
    }

    /**
     * Everybody gets the same text, except those who must not read the quoted author: they get it
     * without the quoted words.
     */
    private void broadcast(RoomMessage message) {
        var notForIt = kept(message);
        var full = response(message, Set.of());
        var quoted =
                message.getReplyToId() == null
                        ? null
                        : messages.findById(message.getReplyToId()).orElse(null);
        Set<UUID> notForQuoted = quoted == null ? Set.of() : kept(quoted);
        live.publish(
                message.getRoomId(),
                "message",
                full,
                reader -> !notForIt.contains(reader) && !notForQuoted.contains(reader));
        if (!notForQuoted.isEmpty())
            live.publish(
                    message.getRoomId(),
                    "message",
                    response(message, Set.of(quoted.getUserId())),
                    reader -> !notForIt.contains(reader) && notForQuoted.contains(reader));
    }

    private MessageResponse response(RoomMessage message, Set<UUID> hidden) {
        return responses(List.of(message), hidden).getFirst();
    }

    private List<MessageResponse> responses(List<RoomMessage> found, Set<UUID> hidden) {
        if (found.isEmpty()) return List.of();
        var quoted =
                messages
                        .findAllById(
                                found.stream()
                                        .map(RoomMessage::getReplyToId)
                                        .filter(Objects::nonNull)
                                        .collect(Collectors.toSet()))
                        .stream()
                        .collect(Collectors.toMap(RoomMessage::getId, Function.identity()));
        var names =
                identity.displayNames(
                        Stream.concat(found.stream(), quoted.values().stream())
                                .map(RoomMessage::getUserId)
                                .collect(Collectors.toSet()));
        var byMessage =
                reactions
                        .findByMessageIdInOrderByCreatedAt(
                                found.stream().map(RoomMessage::getId).toList())
                        .stream()
                        .filter(reaction -> !hidden.contains(reaction.getUserId()))
                        .collect(Collectors.groupingBy(MessageReaction::getMessageId));
        return found.stream()
                .map(message ->
                        mapper.toResponse(
                                message,
                                names.get(message.getUserId()),
                                quote(quoted.get(message.getReplyToId()), names, hidden),
                                grouped(byMessage.getOrDefault(message.getId(), List.of()))))
                .toList();
    }

    private static MessageResponse.Quote quote(
            RoomMessage quoted, Map<UUID, String> names, Set<UUID> hidden) {
        if (quoted == null) return null;
        boolean shown = isShown(quoted, hidden);
        return new MessageResponse.Quote(
                quoted.getId(),
                shown ? names.get(quoted.getUserId()) : null,
                shown ? quoted.getContent() : null);
    }

    private static List<MessageResponse.Reaction> grouped(Collection<MessageReaction> all) {
        var kinds = new LinkedHashMap<ReactionKind, List<UUID>>();
        for (var one : all)
            kinds.computeIfAbsent(one.getKind(), kind -> new ArrayList<>()).add(one.getUserId());
        return kinds.entrySet().stream()
                .map(kind -> new MessageResponse.Reaction(kind.getKey(), kind.getValue()))
                .toList();
    }

    /** People and messages this learner does not see. Never empty, as queries need. */
    private Set<UUID> hidden(UUID userId) {
        var hidden = new HashSet<>(community.blocked(userId));
        hidden.addAll(reports.findMessagesOf(userId));
        if (hidden.isEmpty()) hidden.add(new UUID(0, 0));
        return hidden;
    }

    private static boolean isShown(RoomMessage message, Set<UUID> hidden) {
        return !hidden.contains(message.getUserId()) && !hidden.contains(message.getId());
    }

    private Set<UUID> kept(RoomMessage message) {
        var kept = new HashSet<>(community.blocked(message.getUserId()));
        kept.addAll(reports.findReporters(message.getId()));
        return kept;
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
