package com.bandup.modules.practice.speaking.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.ai.SpeechAccount;
import com.bandup.infrastructure.ai.SpeechGate;
import com.bandup.infrastructure.realtime.RealtimeHub;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.practice.api.dto.SpeakingTurn;
import com.bandup.modules.practice.speaking.dto.response.SpeakingQueueResponse;
import com.bandup.modules.practice.speaking.entity.SpeakingQueueEntry;
import com.bandup.modules.practice.speaking.entity.SpeakingQueueGate;
import com.bandup.modules.practice.speaking.entity.SpeakingSession;
import com.bandup.modules.practice.speaking.enumType.EndReason;
import com.bandup.modules.practice.speaking.enumType.QueueExit;
import com.bandup.modules.practice.speaking.enumType.QueueState;
import com.bandup.modules.practice.speaking.enumType.SpeakingStatus;
import com.bandup.modules.practice.speaking.exception.SpeakingError;
import com.bandup.modules.practice.speaking.policy.QueueOrderPolicy;
import com.bandup.modules.practice.speaking.policy.SpeakingQueuePolicy;
import com.bandup.modules.practice.speaking.repository.SpeakingQueueGateRepository;
import com.bandup.modules.practice.speaking.repository.SpeakingQueueRepository;
import com.bandup.modules.practice.speaking.repository.SpeakingSessionRepository;
import com.bandup.modules.practice.speaking.service.SpeakingQueueService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
@EnableConfigurationProperties(SpeakingQueuePolicy.class)
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingQueueServiceImpl implements SpeakingQueueService {
    static final String CHANNEL = "speaking-queue";

    SpeakingQueueRepository queue;
    SpeakingQueueGateRepository gates;
    SpeakingSessionRepository sessions;
    SpeakingQueuePolicy policy;
    BillingApi billing;
    ControlApi control;
    AiGate gate;
    SpeechGate speech;
    RealtimeHub hub;

    /** What each learner was told last, to say only what is new. A restart says it once more. */
    Map<UUID, SpeakingQueueResponse> told = new ConcurrentHashMap<>();

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void lock() {
        gates.findLockedById(SpeakingQueueGate.ID).orElseThrow();
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void join(UUID sessionId, UUID userId, Instant now) {
        lock();
        if (queue.existsById(sessionId)) return;
        var entry = new SpeakingQueueEntry();
        entry.setSessionId(sessionId);
        entry.setUserId(userId);
        entry.setJoinedAt(now);
        entry.setRankAt(now);
        if (!connected(sessionId, userId)) entry.setAbsentSince(now);
        queue.saveAndFlush(entry);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void usePass(UUID sessionId) {
        lock();
        var entry = queue.findById(sessionId).orElse(null);
        if (entry == null || entry.getPassId() != null) return;
        // At the head there is nobody left to go past.
        if (entry.isLocked() || entry.getEnteredAt() != null) return;
        entry.setPassId(UUID.randomUUID());
        queue.saveAndFlush(entry);
        billing.hold(entry.getPassId(), entry.getUserId(), BillingApi.SPEAKING_FAST_PASS);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public List<UUID> advance(Instant now) {
        lock();
        var everybody = queue.findByEnteredAtIsNull();
        if (everybody.isEmpty()) return List.of();
        int seats = seats();
        var out = new HashMap<SpeakingQueueEntry, QueueExit>();
        if (seats == 0 || !gate.accepting() || !control.running(ControlApi.SPEAKING_ROOM))
            everybody.forEach(entry -> out.put(entry, QueueExit.CLOSED));
        else {
            startAhead(everybody);
            for (var entry : everybody)
                if (entry.getAbsentSince() != null
                        && entry.getAbsentSince().plus(policy.absent()).isBefore(now))
                    out.put(entry, QueueExit.ABSENT);
            everybody.removeAll(out.keySet());
            callNext(everybody, seats, freeKeyOnly(everybody), out, now);
        }
        // Written before billing is asked: its bulk updates may clear what is not flushed.
        everybody.removeAll(out.keySet());
        queue.saveAll(everybody);
        queue.deleteAll(out.keySet());
        queue.flush();
        out.forEach((entry, exit) -> {
            returnPass(entry);
            tellOut(entry, exit);
        });
        tellNews(now);
        return out.keySet().stream().map(SpeakingQueueEntry::getSessionId).toList();
    }

    private int seats() {
        var accounts = speech.rooms();
        if (accounts.contains(SpeechAccount.PAID)) return policy.rooms();
        // The free key listens to one person at a time.
        return accounts.isEmpty() ? 0 : Math.min(1, policy.rooms());
    }

    /**
     * Sessions of the free plan while the rest of the money is kept for those who pay. They use the
     * free key, so they need the room to themselves, and nobody behind them waits for that.
     */
    private Set<UUID> freeKeyOnly(List<SpeakingQueueEntry> everybody) {
        if (!speech.rooms().contains(SpeechAccount.PAID)
                || speech.trials().contains(SpeechAccount.PAID)) return Set.of();
        return sessions
                .findAllById(everybody.stream().map(SpeakingQueueEntry::getSessionId).toList())
                .stream()
                .filter(SpeakingQueueServiceImpl::isTrial)
                .map(SpeakingSession::getId)
                .collect(Collectors.toSet());
    }

    private static boolean isTrial(SpeakingSession session) {
        return BillingApi.SPEAKING_TRIAL.equals(session.getFeatureCode());
    }

    /** Somebody who bought a plan while waiting moves ahead now. */
    private void startAhead(List<SpeakingQueueEntry> everybody) {
        var plans = billing.plans(everybody.stream().map(SpeakingQueueEntry::getUserId).toList());
        for (var entry : everybody)
            entry.startAhead(
                    policy.headStartOf(plans.get(entry.getUserId()), entry.getPassId() != null));
    }

    private void callNext(
            List<SpeakingQueueEntry> everybody,
            int seats,
            Set<UUID> freeKeyOnly,
            Map<SpeakingQueueEntry, QueueExit> out,
            Instant now) {
        var called = everybody.stream().filter(e -> e.getCalledUntil() != null).toList();
        var late = called.stream().filter(e -> !e.getCalledUntil().isAfter(now)).toList();
        var waiting =
                new ArrayList<>(
                        everybody.stream().filter(e -> e.getCalledUntil() == null).toList());
        waiting.sort(order(waiting, now));
        for (var entry : late) {
            if (entry.getMissed() + 1 >= SpeakingQueuePolicy.MISSES)
                out.put(entry, QueueExit.MISSED);
            else if (waiting.isEmpty()) {
                entry.miss(entry.getRankAt());
                waiting.add(entry);
            } else {
                entry.miss(QueueOrderPolicy.behindFirst(waiting));
                waiting.getFirst().setLocked(true);
                waiting.add(1, entry);
            }
        }
        long taken = sessions.countByStatus(SpeakingStatus.LIVE) + called.size() - late.size();
        // The free key is used up too: there will be no place for them this month.
        if (speech.trials().isEmpty())
            for (var entry : List.copyOf(waiting))
                if (freeKeyOnly.contains(entry.getSessionId())) {
                    out.put(entry, QueueExit.CLOSED);
                    waiting.remove(entry);
                }
        while (taken < seats) {
            boolean alone = taken == 0;
            var next =
                    waiting.stream()
                            .filter(entry -> alone || !freeKeyOnly.contains(entry.getSessionId()))
                            .findFirst()
                            .orElse(null);
            if (next == null) break;
            if (next.getRestsUntil() != null && next.getRestsUntil().isAfter(now)) break;
            waiting.remove(next);
            if (control.open(ControlApi.SPEAKING_ROOM, next.getUserId())) {
                next.call(now.plus(policy.called()));
                taken++;
            } else out.put(next, QueueExit.CLOSED);
        }
        if (!waiting.isEmpty()) waiting.getFirst().setLocked(true);
    }

    private Comparator<SpeakingQueueEntry> order(
            Collection<SpeakingQueueEntry> entries, Instant now) {
        var soon = now.plus(policy.examSoon());
        var deadlines = new HashMap<UUID, Instant>();
        if (!entries.isEmpty())
            for (var row :
                    queue.findExamDeadlines(
                            entries.stream().map(SpeakingQueueEntry::getSessionId).toList()))
                if (((Instant) row[1]).isBefore(soon))
                    deadlines.put((UUID) row[0], (Instant) row[1]);
        return QueueOrderPolicy.order(deadlines);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void keepPlace(UUID sessionId, Instant until) {
        var entry =
                queue.findById(sessionId)
                        .filter(found ->
                                found.getCalledUntil() != null
                                        && found.getCalledUntil().isAfter(Instant.now()))
                        .orElseThrow(() -> new ApiException(SpeakingError.NOT_YOUR_TURN, null));
        if (entry.getCalledUntil().isBefore(until)) entry.setCalledUntil(until);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void enter(UUID sessionId, Instant now) {
        queue.findById(sessionId)
                .ifPresent(entry -> {
                    entry.enter(now);
                    tellOut(entry, QueueExit.ENTERED);
                });
    }

    @Override
    @Transactional
    public void confirm(UUID sessionId) {
        // Asked without the lock, as almost every call comes when this is long settled.
        if (!queue.existsById(sessionId)) return;
        lock();
        queue.findById(sessionId)
                .filter(entry -> entry.getEnteredAt() != null)
                .ifPresent(this::usedUp);
    }

    private void usedUp(SpeakingQueueEntry entry) {
        queue.delete(entry);
        queue.flush();
        if (entry.getPassId() != null) billing.commit(entry.getPassId());
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean putBack(UUID sessionId, Instant now) {
        var entry = queue.findById(sessionId).orElse(null);
        if (entry == null) return false;
        // ai-service repeats itself when it got no answer.
        if (entry.getEnteredAt() == null) return true;
        if (entry.getBusy() + 1 >= SpeakingQueuePolicy.BUSY) return false;
        var first =
                queue.findByEnteredAtIsNull().stream()
                        .map(SpeakingQueueEntry::getRankAt)
                        .min(Comparator.naturalOrder())
                        .filter(rank -> rank.isBefore(entry.getRankAt()))
                        .map(rank -> rank.minusMillis(1))
                        .orElse(entry.getRankAt());
        entry.putBack(first, now.plus(policy.rest()));
        return true;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void leave(UUID sessionId, EndReason reason) {
        var entry = queue.findById(sessionId).orElse(null);
        if (entry == null) return;
        boolean inside = entry.getEnteredAt() != null;
        if (inside && !reason.ours()) {
            usedUp(entry);
            return;
        }
        queue.delete(entry);
        queue.flush();
        returnPass(entry);
        tellOut(entry, inside ? QueueExit.BUSY : QueueExit.LEFT);
    }

    private void returnPass(SpeakingQueueEntry entry) {
        if (entry.getPassId() != null) billing.release(entry.getPassId());
    }

    @Override
    @Transactional(readOnly = true)
    public SpeakingQueueResponse mine(UUID userId) {
        return queue.findByUserIdAndEnteredAtIsNull(userId)
                .map(entry -> describe(List.of(entry), Instant.now()).get(entry.getSessionId()))
                .orElse(null);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, SpeakingTurn> turns(Collection<UUID> userIds) {
        var turns = new HashMap<UUID, SpeakingTurn>();
        if (userIds.isEmpty()) return turns;
        for (UUID userId :
                sessions.findFinished(userIds, Instant.now().minus(SpeakingQueuePolicy.JUST_DONE)))
            turns.put(userId, new SpeakingTurn("DONE", 0));
        for (var entry : queue.findByUserIdInAndEnteredAtIsNull(userIds)) {
            var turn = told.get(entry.getSessionId());
            if (turn != null)
                turns.put(entry.getUserId(), new SpeakingTurn(turn.state().name(), turn.place()));
        }
        return turns;
    }

    /** The turn of each of these, by session. */
    private Map<UUID, SpeakingQueueResponse> describe(
            List<SpeakingQueueEntry> wanted, Instant now) {
        var everybody = queue.findByEnteredAtIsNull();
        var waiting =
                new ArrayList<>(
                        everybody.stream().filter(e -> e.getCalledUntil() == null).toList());
        waiting.sort(order(waiting, now));
        var usual = usual(everybody);
        var taken = new ArrayList<Duration>();
        for (var live : sessions.findByStatus(SpeakingStatus.LIVE))
            taken.add(QueueOrderPolicy.left(usual(live), live.getStartedAt(), now));
        for (var entry : everybody)
            if (entry.getCalledUntil() != null) taken.add(usual.get(entry.getSessionId()));
        var exams = new HashMap<UUID, UUID>();
        if (!wanted.isEmpty())
            for (var row :
                    queue.findExams(wanted.stream().map(SpeakingQueueEntry::getSessionId).toList()))
                exams.put((UUID) row[0], (UUID) row[1]);
        int seats = seats();
        var freeKeyOnly = freeKeyOnly(everybody);
        // They wait until every room is empty.
        var last = taken.stream().max(Comparator.naturalOrder()).map(List::of).orElse(List.of());
        var turns = new HashMap<UUID, SpeakingQueueResponse>();
        for (var entry : wanted) {
            boolean called = entry.getCalledUntil() != null;
            boolean alone = freeKeyOnly.contains(entry.getSessionId());
            var first =
                    called
                            ? List.<SpeakingQueueEntry>of()
                            : waiting.subList(0, waiting.indexOf(entry)).stream()
                                    .filter(e -> alone || !freeKeyOnly.contains(e.getSessionId()))
                                    .toList();
            turns.put(
                    entry.getSessionId(),
                    new SpeakingQueueResponse(
                            entry.getSessionId(),
                            exams.get(entry.getSessionId()),
                            called ? QueueState.CALLED : QueueState.WAITING,
                            called ? 0 : first.size() + 1,
                            called
                                    ? 0
                                    : QueueOrderPolicy.minutes(
                                            alone ? 1 : seats,
                                            alone ? last : taken,
                                            first.stream()
                                                    .map(e -> usual.get(e.getSessionId()))
                                                    .toList()),
                            entry.getHeadStartSeconds() / 60,
                            entry.getPassId() != null,
                            passesLeft(entry.getUserId()),
                            entry.getCalledUntil(),
                            entry.getMissed()));
        }
        return turns;
    }

    private Map<UUID, Duration> usual(List<SpeakingQueueEntry> entries) {
        return sessions
                .findAllById(entries.stream().map(SpeakingQueueEntry::getSessionId).toList())
                .stream()
                .collect(Collectors.toMap(SpeakingSession::getId, this::usual));
    }

    private Duration usual(SpeakingSession session) {
        return isTrial(session) ? policy.trial() : policy.session();
    }

    private int passesLeft(UUID userId) {
        var access = billing.access(userId, BillingApi.SPEAKING_FAST_PASS);
        return Math.max(0, access.quota() - access.used()) + access.bonus();
    }

    /** Told only when something changed that the learner sees at once. The wait is asked for. */
    private void tellNews(Instant now) {
        var turns = describe(queue.findByEnteredAtIsNull(), now);
        told.keySet().retainAll(turns.keySet());
        for (var entry : queue.findByEnteredAtIsNull()) {
            var turn = turns.get(entry.getSessionId());
            var before = told.put(entry.getSessionId(), turn);
            if (before == null
                    || before.place() != turn.place()
                    || before.state() != turn.state()
                    || before.missed() != turn.missed()
                    || before.headStartMinutes() != turn.headStartMinutes())
                hub.tell(entry.getUserId(), Map.of("type", CHANNEL, "data", turn));
        }
    }

    private void tellOut(SpeakingQueueEntry entry, QueueExit exit) {
        told.remove(entry.getSessionId());
        hub.tell(
                entry.getUserId(),
                Map.of(
                        "type",
                        CHANNEL,
                        "reason",
                        exit,
                        "data",
                        Map.of("sessionId", entry.getSessionId(), "state", "OUT")));
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isEmpty() {
        return !queue.existsByEnteredAtIsNull();
    }

    @Override
    @Transactional
    public void notePresence(UUID sessionId, UUID userId) {
        lock();
        // Asked again instead of believed: two changes in a row may arrive in any order.
        boolean here = connected(sessionId, userId);
        queue.findById(sessionId)
                .filter(entry -> entry.getUserId().equals(userId))
                .ifPresent(entry -> {
                    if (here) entry.setAbsentSince(null);
                    else if (entry.getAbsentSince() == null) entry.setAbsentSince(Instant.now());
                });
    }

    private boolean connected(UUID sessionId, UUID userId) {
        return hub.present(CHANNEL + ":" + sessionId).contains(userId);
    }

    @Override
    @Transactional
    public void forgetPresence(Instant now) {
        lock();
        queue.markAllAbsent(now);
    }
}
