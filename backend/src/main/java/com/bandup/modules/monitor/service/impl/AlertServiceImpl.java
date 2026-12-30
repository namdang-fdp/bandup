package com.bandup.modules.monitor.service.impl;

import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.SpeechUse;
import com.bandup.infrastructure.alert.DiscordAdapter;
import com.bandup.infrastructure.job.JobBoard;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.monitor.dto.response.AlertResponse;
import com.bandup.modules.monitor.entity.Alert;
import com.bandup.modules.monitor.entity.RouteTally;
import com.bandup.modules.monitor.enumType.AlertKind;
import com.bandup.modules.monitor.policy.AlertTextPolicy;
import com.bandup.modules.monitor.policy.VietnamPolicy;
import com.bandup.modules.monitor.repository.AlertRepository;
import com.bandup.modules.monitor.service.AlertService;
import com.bandup.modules.monitor.service.CallCounterService;
import com.bandup.modules.monitor.service.HealthService;
import com.bandup.modules.room.api.RoomApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.YearMonth;
import java.util.HashSet;
import java.util.List;
import java.util.function.Supplier;
import java.util.stream.Stream;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AlertServiceImpl implements AlertService {
    private static final int WINDOW = 10;

    /** Fewer calls than this say nothing about a route. */
    private static final int ENOUGH = 20;

    /** What could not be sent for so long is old news. */
    private static final Duration FRESH = Duration.ofHours(6);

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final BigDecimal GB = BigDecimal.valueOf(1_000_000_000);

    AlertRepository alerts;
    CallCounterService calls;
    HealthService health;
    ControlApi control;
    IdentityApi identity;
    RoomApi rooms;
    AiServiceAdapter ai;
    JobBoard jobs;
    DiscordAdapter discord;
    TransactionTemplate transaction;

    /** Something that is wrong right now. */
    private record Finding(String subject, String detail) {}

    @Override
    public void check() {
        update(AlertKind.AI_MONEY, this::money);
        update(AlertKind.CALL_GB, this::gigabytes);
        update(AlertKind.SPEECH_HOURS, this::speech);
        update(AlertKind.SPEECH_MONEY, this::speechMoney);
        update(AlertKind.ERRORS, this::errors);
        update(AlertKind.SLOW_ROUTE, this::slow);
        update(AlertKind.JOBS, this::failedJobs);
        update(AlertKind.SIGN_INS, this::signIns);
        update(AlertKind.SERVICE, this::services);
    }

    private void update(AlertKind kind, Supplier<List<Finding>> question) {
        List<Finding> found;
        try {
            found = question.get();
        } catch (RuntimeException e) {
            // Nobody can tell, so what is open stays open and nothing new opens.
            log.warn("{} could not be checked: {}", kind, e.getClass().getSimpleName());
            return;
        }
        var now = Instant.now();
        transaction.executeWithoutResult(status -> {
            var open = new HashSet<String>();
            for (var alert : alerts.findByClosedAtIsNullOrderByOpenedAtDesc()) {
                if (alert.getKind() != kind) continue;
                if (found.stream().anyMatch(at -> at.subject().equals(alert.getSubject())))
                    open.add(alert.getSubject());
                else alert.setClosedAt(now);
            }
            for (var finding : found)
                if (open.add(finding.subject()) && !told(kind, finding.subject()))
                    alerts.save(opened(kind, finding.subject(), finding.detail(), now));
        });
    }

    /** The sum can fall again when an unclear call turns out to be cheap. That is no news. */
    private boolean told(AlertKind kind, String subject) {
        return kind == AlertKind.SPEECH_MONEY && alerts.existsByKindAndSubject(kind, subject);
    }

    private static Alert opened(AlertKind kind, String subject, String detail, Instant now) {
        var alert = new Alert();
        alert.setKind(kind);
        alert.setSubject(subject);
        alert.setDetail(detail);
        alert.setOpenedAt(now);
        return alert;
    }

    private BigDecimal setting(String code) {
        return control.amount(code).orElse(null);
    }

    private List<Finding> money() {
        var budget = setting(ControlApi.AI_BUDGET_USD);
        if (!ai.configured() || budget == null || budget.signum() <= 0) return List.of();
        var now = Instant.now();
        var spent =
                ai.costs(AiGate.startOfMonth(now), now).stream()
                        .map(AiServiceAdapter.Cost::usd)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
        // Only the highest one, so a jump from 40 to 100 is one message.
        return Stream.of(100, 80, 50)
                .filter(share -> reached(spent, budget, BigDecimal.valueOf(share)))
                .limit(1)
                .map(share ->
                        new Finding(
                                YearMonth.from(VietnamPolicy.day(now)) + " " + share + "%",
                                "%s / %s USD".formatted(round(spent), round(budget))))
                .toList();
    }

    private List<Finding> gigabytes() {
        var share = setting(ControlApi.ALERT_CALL_PERCENT);
        var use = rooms.callUse();
        var sent = BigDecimal.valueOf(use.bytes());
        var cap = BigDecimal.valueOf(use.videoCap());
        if (share == null || cap.signum() <= 0 || !reached(sent, cap, share)) return List.of();
        return List.of(
                new Finding(
                        YearMonth.from(use.month()).toString(),
                        "%s / %s GB"
                                .formatted(
                                        sent.divide(GB, 0, RoundingMode.HALF_UP),
                                        cap.divide(GB, 0, RoundingMode.HALF_UP))));
    }

    private List<Finding> speech() {
        var share = setting(ControlApi.ALERT_SPEECH_PERCENT);
        var free = setting(ControlApi.SPEECH_HOURS);
        if (!ai.configured() || share == null || free == null || free.signum() <= 0)
            return List.of();
        var now = Instant.now();
        var hours =
                BigDecimal.valueOf(SpeechUse.of(ai, now).freeSeconds())
                        .divide(BigDecimal.valueOf(3600), 2, RoundingMode.HALF_UP);
        if (!reached(hours, free, share)) return List.of();
        return List.of(
                new Finding(
                        YearMonth.from(VietnamPolicy.day(now)).toString(),
                        "%s / %s h".formatted(hours, plain(free))));
    }

    /** The limits of the paid key: for repeated sentences, for the free plan, for everything. */
    private List<Finding> speechMoney() {
        var most = setting(ControlApi.SPEECH_PAID_USD);
        var shadowing = setting(ControlApi.SPEECH_PAID_SHADOWING_USD);
        var trials = setting(ControlApi.SPEECH_PAID_FREE_USD);
        if (!ai.configured()
                || most == null
                || shadowing == null
                || trials == null
                || most.signum() <= 0) return List.of();
        var now = Instant.now();
        var spent = SpeechUse.of(ai, now).paidUsd();
        return Stream.of(shadowing.min(most), trials.min(most), most)
                .map(BigDecimal::stripTrailingZeros)
                .distinct()
                .filter(cap -> cap.signum() > 0 && spent.compareTo(cap) >= 0)
                .map(cap ->
                        new Finding(
                                YearMonth.from(VietnamPolicy.day(now)) + " " + plain(cap) + " USD",
                                "%s / %s USD".formatted(round(spent), round(most))))
                .toList();
    }

    private static String plain(BigDecimal amount) {
        return amount.stripTrailingZeros().toPlainString();
    }

    private List<Finding> errors() {
        var most = setting(ControlApi.ALERT_ERRORS);
        long failed = calls.recent().values().stream().mapToLong(RouteTally::getFailed).sum();
        if (most == null || failed < most.longValue()) return List.of();
        return List.of(new Finding("API", failed + " / " + WINDOW + " min"));
    }

    private List<Finding> slow() {
        var most = setting(ControlApi.ALERT_SLOW_MS);
        if (most == null) return List.of();
        return calls.recent().entrySet().stream()
                .filter(entry -> entry.getValue().getCalls() >= ENOUGH)
                .filter(entry -> entry.getValue().percentile(0.95) > most.longValue())
                .map(entry ->
                        new Finding(
                                entry.getKey(), "p95 " + entry.getValue().percentile(0.95) + " ms"))
                .toList();
    }

    private List<Finding> failedJobs() {
        var most = setting(ControlApi.ALERT_JOBS);
        long failed = jobs.counts().failed();
        if (most == null || failed < most.longValue()) return List.of();
        return List.of(new Finding("JobRunr", Long.toString(failed)));
    }

    private List<Finding> signIns() {
        var most = setting(ControlApi.ALERT_SIGN_INS);
        if (most == null) return List.of();
        int refused = identity.refusedSignIns(WINDOW);
        if (refused < most.intValue()) return List.of();
        return List.of(new Finding("auth", refused + " / " + WINDOW + " min"));
    }

    private List<Finding> services() {
        return health.down().stream().map(service -> new Finding(service, null)).toList();
    }

    private static boolean reached(BigDecimal amount, BigDecimal most, BigDecimal share) {
        return amount.multiply(HUNDRED).compareTo(most.multiply(share)) >= 0;
    }

    private static String round(BigDecimal usd) {
        return usd.setScale(2, RoundingMode.HALF_UP).toPlainString();
    }

    @Override
    @Transactional
    public void payment(long orderCode) {
        var now = Instant.now();
        var alert = opened(AlertKind.PAYMENT, Long.toString(orderCode), null, now);
        alert.setClosedAt(now);
        alerts.save(alert);
    }

    @Override
    public void tell() {
        if (!discord.configured()) return;
        for (var alert :
                alerts.findByToldAtIsNullAndOpenedAtAfterOrderByOpenedAt(
                        Instant.now().minus(FRESH))) {
            if (!discord.send(AlertTextPolicy.text(alert), AlertTextPolicy.page(alert))) return;
            alert.setToldAt(Instant.now());
            alerts.save(alert);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Page<AlertResponse> list(int page, int size) {
        return alerts.list(PageRequest.of(page, size))
                .map(alert ->
                        new AlertResponse(
                                alert.getId(),
                                alert.getKind(),
                                alert.getSubject(),
                                alert.getDetail(),
                                alert.getOpenedAt(),
                                alert.getClosedAt(),
                                alert.getToldAt() != null));
    }
}
