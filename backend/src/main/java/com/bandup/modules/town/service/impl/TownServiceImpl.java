package com.bandup.modules.town.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.town.dto.request.TomLineRequest;
import com.bandup.modules.town.dto.request.TomTurnRequest;
import com.bandup.modules.town.dto.response.TomTurnResponse;
import com.bandup.modules.town.dto.response.TomVisitResponse;
import com.bandup.modules.town.entity.TomVisit;
import com.bandup.modules.town.enumType.TomAbsence;
import com.bandup.modules.town.enumType.TomDoubt;
import com.bandup.modules.town.enumType.TomDrink;
import com.bandup.modules.town.enumType.TomStep;
import com.bandup.modules.town.exception.TownError;
import com.bandup.modules.town.policy.VisitPolicy;
import com.bandup.modules.town.repository.TomVisitRepository;
import com.bandup.modules.town.service.TownService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TownServiceImpl implements TownService {
    /** More than one visit needs, as a line that nobody heard costs money but is not counted. */
    private static final RateLimit TURNS = new RateLimit("town-turns", 15, 60);

    /** ai-service gives up after 11 seconds. */
    private static final Duration TURN_TIMEOUT = Duration.ofSeconds(12);

    /** What ai-service reads. Exactly one of audio and text. */
    private record Line(
            TomStep step,
            TomDrink drink,
            TomDoubt doubt,
            List<TomLineRequest> recent,
            byte[] audio,
            String text) {}

    private record Reply(String heard, String say, boolean answered, TomDrink suggested) {}

    /** fresh: this request took the line, and not an earlier one with the same id. */
    private record Held(LocalDate day, boolean fresh, int linesLeft) {}

    ControlApi control;
    AiGate gate;
    AiServiceAdapter ai;
    RateLimiter limiter;
    TomVisitRepository visits;
    TransactionTemplate transaction;

    @Override
    public TomVisitResponse visit(UUID actorId) {
        var today = VisitPolicy.day(Instant.now());
        int left =
                visits.findById(new TomVisit.Key(actorId, today))
                        .map(TomVisit::linesLeft)
                        .orElse(VisitPolicy.LINES);
        var absence =
                closed(actorId)
                        .or(() ->
                                left == 0
                                        ? Optional.of(TomAbsence.TOM_VISIT_USED)
                                        : overBudget(today))
                        .orElse(null);
        return new TomVisitResponse(absence, left);
    }

    @Override
    public TomTurnResponse turn(UUID actorId, TomTurnRequest request) {
        boolean spoken = request.audio() != null;
        boolean typed = request.text() != null && !request.text().isBlank();
        if (spoken == typed || spoken && request.audio().length % 2 != 0)
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        closed(actorId).ifPresent(TownServiceImpl::refuse);
        limiter.check(TURNS, actorId);
        var held = hold(actorId, request.requestId());
        var reply = ask(actorId, request, held);
        // Nobody was heard, so it was no line.
        if (reply.heard().isEmpty() && held.fresh())
            return response(reply, letGo(actorId, request.requestId(), held));
        return response(reply, held.linesLeft());
    }

    private static TomTurnResponse response(Reply reply, int linesLeft) {
        return new TomTurnResponse(
                reply.heard(), reply.say(), reply.answered(), reply.suggested(), linesLeft);
    }

    private static void refuse(TomAbsence absence) {
        throw new ApiException(TownError.valueOf(absence.name()), null);
    }

    private Optional<TomAbsence> closed(UUID actorId) {
        if (!gate.accepting() || !control.open(ControlApi.AI, actorId))
            return Optional.of(TomAbsence.TOM_AI_OFF);
        return control.open(ControlApi.TOM, actorId)
                ? Optional.empty()
                : Optional.of(TomAbsence.TOM_OFF);
    }

    /**
     * Whether the visits of this day cost too much together. Lines that start at the same moment do
     * not see each other here, so a day can cost a little more than its limit: accepted, as a line
     * costs a fraction of a cent.
     */
    private Optional<TomAbsence> overBudget(LocalDate today) {
        var limit = control.amount(ControlApi.TOM_DAY_USD).orElseThrow();
        try {
            var spent =
                    ai.costs(VisitPolicy.start(today), Instant.now()).stream()
                            .filter(cost -> VisitPolicy.counts(cost.feature()))
                            .map(AiServiceAdapter.Cost::usd)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
            return spent.compareTo(limit) < 0
                    ? Optional.empty()
                    : Optional.of(TomAbsence.TOM_DAY_SPENT);
        } catch (AiUnavailableException e) {
            log.warn("The costs of today cannot be read: {}", e.getMessage());
            return Optional.of(TomAbsence.TOM_AI_OFF);
        }
    }

    /** Takes one line of the visit of today, once for each request ID. */
    private Held hold(UUID actorId, UUID requestId) {
        var today = VisitPolicy.day(Instant.now());
        // Yesterday's too: a line can be sent again after midnight.
        var known = visits.findByUserIdAndDayGreaterThanEqual(actorId, today.minusDays(1));
        for (var visit : known) {
            if (visit.holds(requestId)) return new Held(visit.getDay(), false, visit.linesLeft());
            if (visit.getDay().equals(today) && visit.linesLeft() == 0)
                refuse(TomAbsence.TOM_VISIT_USED);
        }
        overBudget(today).ifPresent(TownServiceImpl::refuse);
        return transaction.execute(status -> {
            visits.insertIfAbsent(actorId, today);
            var visit = visits.findLockedByUserIdAndDay(actorId, today).orElseThrow();
            boolean fresh = !visit.holds(requestId);
            if (fresh) {
                if (visit.linesLeft() == 0) refuse(TomAbsence.TOM_VISIT_USED);
                visit.add(requestId);
            }
            return new Held(today, fresh, visit.linesLeft());
        });
    }

    /** Returns how many lines are left now. */
    private int letGo(UUID actorId, UUID requestId, Held held) {
        return transaction.execute(status -> {
            var visit = visits.findLockedByUserIdAndDay(actorId, held.day()).orElseThrow();
            visit.remove(requestId);
            return visit.linesLeft();
        });
    }

    private Reply ask(UUID actorId, TomTurnRequest request, Held held) {
        var line =
                new Line(
                        request.step(),
                        request.drink(),
                        request.doubt(),
                        request.recent(),
                        request.audio(),
                        request.audio() == null ? request.text() : null);
        try {
            return ai.post(
                            "/internal/v1/town-turns",
                            request.requestId(),
                            actorId,
                            line,
                            Reply.class,
                            TURN_TIMEOUT)
                    .result();
        } catch (AiUnavailableException | AiRefusedException e) {
            log.warn("Tom has no answer: {}", e.getMessage());
            // Only the first line gives the visit back. A later one may have cost money, and the
            // same request ID can be sent again without being counted again.
            if (held.fresh() && held.linesLeft() == VisitPolicy.LINES - 1)
                letGo(actorId, request.requestId(), held);
            throw new ApiException(TownError.TOM_BUSY, null);
        }
    }
}
