package com.bandup.modules.vocabulary.service.impl;

import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.vocabulary.dto.request.ListWordsRequest;
import com.bandup.modules.vocabulary.dto.response.DueWordResponse;
import com.bandup.modules.vocabulary.dto.response.ReviewTodayResponse;
import com.bandup.modules.vocabulary.dto.response.WordResponse;
import com.bandup.modules.vocabulary.entity.DailyLoad;
import com.bandup.modules.vocabulary.entity.ReviewLog;
import com.bandup.modules.vocabulary.entity.Schedule;
import com.bandup.modules.vocabulary.entity.VocabItem;
import com.bandup.modules.vocabulary.enumType.ReviewActivity;
import com.bandup.modules.vocabulary.enumType.ReviewDirection;
import com.bandup.modules.vocabulary.enumType.ReviewRating;
import com.bandup.modules.vocabulary.enumType.ReviewStatus;
import com.bandup.modules.vocabulary.enumType.WordFilter;
import com.bandup.modules.vocabulary.mapper.DeckMapper;
import com.bandup.modules.vocabulary.policy.DailyLimitPolicy;
import com.bandup.modules.vocabulary.policy.DailyLimitPolicy.Day;
import com.bandup.modules.vocabulary.policy.SchedulePolicy;
import com.bandup.modules.vocabulary.repository.DeckRepository;
import com.bandup.modules.vocabulary.repository.ReviewLogRepository;
import com.bandup.modules.vocabulary.repository.ReviewStateRepository;
import com.bandup.modules.vocabulary.repository.VocabItemRepository;
import com.bandup.modules.vocabulary.service.ReviewService;
import com.bandup.modules.vocabulary.service.WordSoundService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ReviewServiceImpl implements ReviewService {
    private static final int ROUND = 20;

    DeckRepository decks;
    VocabItemRepository items;
    ReviewStateRepository states;
    ReviewLogRepository logs;
    DeckMapper mapper;
    IdentityApi identity;
    WordSoundService sounds;

    @Override
    @Transactional
    public List<ReviewTodayResponse> today(UUID actorId) {
        rebuild(actorId);
        var day = day(actorId);
        var loads = states.findLoads(actorId, day.start(), day.end());
        return Arrays.stream(ReviewDirection.values())
                .map(direction -> {
                    var plan = DailyLimitPolicy.plan(load(loads, direction));
                    return new ReviewTodayResponse(
                            direction,
                            plan.reviews() + plan.unseen(),
                            plan.unseen(),
                            plan.waiting());
                })
                .toList();
    }

    @Override
    @Transactional
    public List<DueWordResponse> due(UUID actorId, ReviewDirection direction) {
        rebuild(actorId);
        var day = day(actorId);
        var plan =
                DailyLimitPolicy.plan(
                        load(states.findLoads(actorId, day.start(), day.end()), direction));
        List<UUID> ids = new ArrayList<>();
        int reviews = Math.min(plan.reviews(), ROUND);
        if (reviews > 0)
            ids.addAll(states.findDueItems(actorId, direction, day.end(), Limit.of(reviews)));
        int unseen = Math.min(plan.unseen(), ROUND - reviews);
        if (unseen > 0) ids.addAll(states.findUnseenItems(actorId, direction, Limit.of(unseen)));

        var byId =
                items.findByIdIn(ids).stream()
                        .collect(Collectors.toMap(VocabItem::getId, Function.identity()));
        var twins =
                direction == ReviewDirection.VI_EN
                        ? twins(actorId, byId.values())
                        : List.<VocabItem>of();
        var now = Instant.now();
        var files = sounds.of(byId.values());
        return ids.stream()
                .map(byId::get)
                .map(item -> {
                    var schedule = item.state(direction).schedule();
                    return new DueWordResponse(
                            item.getDeck().getId(),
                            mapper.toResponse(item, files),
                            days(schedule, ReviewRating.HARD, now),
                            days(schedule, ReviewRating.GOOD, now),
                            twins.stream()
                                    .filter(twin -> !twin.getId().equals(item.getId()))
                                    .filter(twin -> meaning(twin).equals(meaning(item)))
                                    .map(VocabItem::getTerm)
                                    .toList());
                })
                .toList();
    }

    @Override
    @Transactional
    public Page<WordResponse> words(UUID actorId, ListWordsRequest request) {
        rebuild(actorId);
        var day = day(actorId);
        var pattern = "%" + request.query().replaceAll("([\\\\%_])", "\\\\$1") + "%";
        var found =
                items.search(
                        actorId,
                        pattern,
                        request.filter() == WordFilter.DUE,
                        request.filter() == WordFilter.HARD,
                        day.end(),
                        PageRequest.of(request.page(), request.size()));
        // Loads the states of the whole page at once.
        items.findByIdIn(found.map(VocabItem::getId).toList());
        return found.map(item ->
                new WordResponse(
                        item.getId(),
                        item.getTerm(),
                        item.getMeaningVi(),
                        item.getIpa(),
                        item.getDeck().getId(),
                        item.getDeck().getTitle(),
                        item.getStates().stream()
                                .map(state ->
                                        new WordResponse.Due(
                                                state.getDirection(),
                                                state.getState() == ReviewStatus.NEW
                                                        ? null
                                                        : day.until(state.getDueAt())))
                                .toList()));
    }

    @Override
    @Transactional
    public void rebuild(UUID userId) {
        for (var deckId : states.findDecksToRebuild(userId, SchedulePolicy.VERSION)) {
            // The lock every answer takes, so none is added meanwhile.
            if (decks.findLockedByIdAndOwnerId(deckId, userId).isEmpty()) continue;
            var old = states.findToRebuild(deckId, SchedulePolicy.VERSION);
            var history =
                    logs.findByReviewStateInOrderById(old).stream()
                            .collect(Collectors.groupingBy(log -> log.getReviewState().getId()));
            for (var state : old)
                state.moveTo(
                        replay(
                                state.getCreatedAt(),
                                history.getOrDefault(state.getId(), List.of())),
                        SchedulePolicy.VERSION);
        }
    }

    private static Schedule replay(Instant addedAt, List<ReviewLog> history) {
        var schedule = Schedule.startingAt(addedAt);
        for (var log : history)
            schedule =
                    SchedulePolicy.next(
                            schedule,
                            log.getActivity(),
                            log.isHeard(),
                            log.getRating(),
                            log.getReviewedAt());
        return schedule;
    }

    private Day day(UUID userId) {
        return Day.at(Instant.now(), identity.timeZone(userId));
    }

    private static DailyLoad load(List<DailyLoad> loads, ReviewDirection direction) {
        return loads.stream()
                .filter(load -> load.direction() == direction)
                .findFirst()
                .orElse(new DailyLoad(direction, 0, 0, 0, 0));
    }

    private static int days(Schedule schedule, ReviewRating rating, Instant now) {
        return SchedulePolicy.daysAfter(schedule, ReviewActivity.FLASHCARD, rating, now);
    }

    private List<VocabItem> twins(UUID actorId, Collection<VocabItem> asked) {
        return items.findByMeanings(
                actorId, asked.stream().map(ReviewServiceImpl::meaning).toList());
    }

    private static String meaning(VocabItem item) {
        return item.getMeaningVi().toLowerCase(Locale.ROOT);
    }
}
