package com.bandup.modules.community.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.community.dto.response.FriendResponse;
import com.bandup.modules.community.entity.Friendship;
import com.bandup.modules.community.enumType.FriendRelation;
import com.bandup.modules.community.enumType.FriendshipStatus;
import com.bandup.modules.community.event.FriendshipChangedEvent;
import com.bandup.modules.community.exception.CommunityError;
import com.bandup.modules.community.mapper.FriendMapper;
import com.bandup.modules.community.repository.BlockRepository;
import com.bandup.modules.community.repository.FriendshipRepository;
import com.bandup.modules.community.service.FriendService;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.identity.api.dto.LearnerCard;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class FriendServiceImpl implements FriendService {
    private static final RateLimit REQUEST_LIMIT = new RateLimit("friend-request", 10, 20);
    private static final RateLimit SEARCH_LIMIT = new RateLimit("friend-search", 30, 500);
    private static final int SEARCH_SIZE = 10;
    private static final int MAX_FRIENDS = 200;

    /** Friends come first, so no flood of requests pushes one out. */
    private static final Limit LISTED = Limit.of(500);

    FriendshipRepository friendships;
    BlockRepository blocks;
    IdentityApi identity;
    FriendMapper mapper;
    RateLimiter limiter;
    ApplicationEventPublisher events;

    @Override
    @Transactional(readOnly = true)
    public List<FriendResponse> list(UUID actorId) {
        Map<UUID, FriendRelation> relations = new LinkedHashMap<>();
        for (Friendship pair : friendships.findOpen(actorId, LISTED))
            relations.put(pair.other(actorId), pair.relationOf(actorId));
        for (UUID blocked : blocks.blockedBy(actorId))
            relations.put(blocked, FriendRelation.BLOCKED);
        relations.keySet().removeAll(new HashSet<>(blocks.blockersOf(actorId)));
        var cards = identity.learnerCards(relations.keySet());
        return relations.entrySet().stream()
                .filter(entry -> isShown(cards.get(entry.getKey())))
                .map(entry -> mapper.toResponse(cards.get(entry.getKey()), entry.getValue()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<FriendResponse> search(UUID actorId, String text) {
        requireVisible(actorId);
        limiter.check(SEARCH_LIMIT, actorId);
        var except = new HashSet<>(blocks.blockedBy(actorId));
        except.addAll(blocks.blockersOf(actorId));
        except.add(actorId);
        return identity.searchLearners(text, except, SEARCH_SIZE).stream()
                .map(card -> mapper.toResponse(card, relation(actorId, card.id())))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public FriendResponse get(UUID actorId, UUID otherId) {
        var card = shown(actorId, otherId);
        return mapper.toResponse(card, relation(actorId, otherId));
    }

    @Override
    @Transactional
    public FriendResponse request(UUID actorId, UUID otherId) {
        requireVisible(actorId);
        var pair = lock(actorId, otherId);
        var card = shown(actorId, otherId);
        if (blocks.existsByBlockerIdAndBlockedId(actorId, otherId)) throw notFound();
        switch (pair.relationOf(actorId)) {
            case RECEIVED -> befriend(pair);
            case NONE -> {
                // The other one still waits for the answer this learner declined to give.
                if (pair.getStatus() == FriendshipStatus.DECLINED) befriend(pair);
                else {
                    limiter.check(REQUEST_LIMIT, actorId);
                    pair.ask(actorId, Instant.now());
                }
            }
            default -> {}
        }
        return mapper.toResponse(card, pair.relationOf(actorId));
    }

    @Override
    @Transactional
    public FriendResponse accept(UUID actorId, UUID otherId) {
        requireVisible(actorId);
        var pair = lock(actorId, otherId);
        var card = shown(actorId, otherId);
        switch (pair.relationOf(actorId)) {
            case RECEIVED -> befriend(pair);
            case FRIENDS -> {}
            default -> throw notFound();
        }
        return mapper.toResponse(card, FriendRelation.FRIENDS);
    }

    @Override
    @Transactional
    public void remove(UUID actorId, UUID otherId) {
        friendships
                .findLockedByPair(actorId, otherId)
                .ifPresent(pair -> {
                    switch (pair.relationOf(actorId)) {
                        case RECEIVED -> pair.decline(Instant.now());
                        case SENT -> pair.end();
                        case FRIENDS -> {
                            pair.end();
                            publish(pair, false);
                        }
                        default -> {}
                    }
                });
    }

    @Override
    @Transactional
    public void block(UUID actorId, UUID otherId) {
        // Someone hidden can be blocked, or hiding for a moment would be a way around it.
        if (actorId.equals(otherId) || identity.learnerCards(List.of(otherId)).isEmpty()) return;
        var pair = lock(actorId, otherId);
        if (blocks.insertIfAbsent(actorId, otherId, Instant.now()) == 0) return;
        pair.end();
        if (!blocks.existsByBlockerIdAndBlockedId(otherId, actorId)) publish(pair, true);
    }

    @Override
    @Transactional
    public void unblock(UUID actorId, UUID otherId) {
        friendships
                .findLockedByPair(actorId, otherId)
                .ifPresent(pair -> {
                    if (blocks.remove(actorId, otherId) == 1
                            && !blocks.existsByBlockerIdAndBlockedId(otherId, actorId))
                        publish(pair, false);
                });
    }

    // shortcut: two pairs at once may pass the limit by one, lock per learner if that matters.
    private void befriend(Friendship pair) {
        if (friendships.countFriends(pair.getRequesterId()) >= MAX_FRIENDS
                || friendships.countFriends(pair.getAddresseeId()) >= MAX_FRIENDS)
            throw new ApiException(CommunityError.FRIENDS_FULL, null);
        pair.accept(Instant.now());
        publish(pair, false);
    }

    private void publish(Friendship pair, boolean blocked) {
        UUID a = pair.getRequesterId();
        UUID b = pair.getAddresseeId();
        events.publishEvent(
                new FriendshipChangedEvent(
                        UUID.randomUUID(),
                        a.compareTo(b) < 0 ? a : b,
                        a.compareTo(b) < 0 ? b : a,
                        pair.getStatus() == FriendshipStatus.ACCEPTED,
                        blocked,
                        pair.nextRevision()));
    }

    /** Everything that changes a pair goes through its row, one after the other. */
    private Friendship lock(UUID actorId, UUID otherId) {
        if (actorId.equals(otherId)) throw notFound();
        friendships.insertIfAbsent(actorId, otherId, Instant.now());
        return friendships.findLockedByPair(actorId, otherId).orElseThrow();
    }

    private FriendRelation relation(UUID actorId, UUID otherId) {
        if (blocks.existsByBlockerIdAndBlockedId(actorId, otherId)) return FriendRelation.BLOCKED;
        return friendships
                .findByPair(actorId, otherId)
                .map(pair -> pair.relationOf(actorId))
                .orElse(FriendRelation.NONE);
    }

    private LearnerCard shown(UUID actorId, UUID otherId) {
        var card = identity.learnerCards(List.of(otherId)).get(otherId);
        if (!isShown(card)
                || actorId.equals(otherId)
                || blocks.existsByBlockerIdAndBlockedId(otherId, actorId)) throw notFound();
        return card;
    }

    private void requireVisible(UUID actorId) {
        if (!isShown(identity.learnerCards(List.of(actorId)).get(actorId)))
            throw new ApiException(CommunityError.PAGE_HIDDEN, null);
    }

    private static boolean isShown(LearnerCard card) {
        return card != null && card.visible();
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
