package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;

import com.bandup.infrastructure.auth.BetterAuthAdapter.PlanEndingMail;
import com.bandup.infrastructure.payment.PayOsServer;
import com.bandup.modules.billing.event.PlanEndingEvent;
import com.bandup.modules.billing.job.PlanNoticeJob;
import com.bandup.modules.identity.job.PlanMailJob;
import com.bandup.modules.identity.service.PlanMailService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;

/** From a plan that ends soon (billing) to the mail about it (identity). */
class PlanReminderTest extends BillingTestBase {
    /** Gets the events the way another module does: after commit. */
    @TestConfiguration(proxyBeanMethods = false)
    static class Listening {
        @Bean
        Heard heard() {
            return new Heard();
        }
    }

    static class Heard {
        final List<PlanEndingEvent> all = new CopyOnWriteArrayList<>();

        // A method, as Spring hands the test a proxy.
        List<PlanEndingEvent> all() {
            return all;
        }

        @TransactionalEventListener
        void on(PlanEndingEvent event) {
            all.add(event);
        }
    }

    @Autowired Heard heard;
    @Autowired ConfigurableApplicationContext context;
    @Autowired TransactionTemplate transaction;
    @Autowired PlanNoticeJob notices;
    @Autowired PlanMailService mails;
    @Autowired PlanMailJob mailJob;

    final List<PlanEndingMail> sent = Collections.synchronizedList(new ArrayList<>());
    UUID buyer;

    @BeforeEach
    void people() {
        signUp("admin", "ADMIN");
        buyer = signUp("buyer");
        when(auth.planEnding(any())).thenAnswer(call -> sent.add(call.getArgument(0)));
    }

    /** Mails of jobs that earlier tests left behind are not counted. */
    List<PlanEndingMail> sent(UUID notice) {
        synchronized (sent) {
            return sent.stream().filter(mail -> mail.id().equals(notice)).toList();
        }
    }

    List<PlanEndingEvent> published() {
        return heard.all().stream().filter(event -> event.userId().equals(buyer)).toList();
    }

    Instant endsAt() {
        return jdbc.queryForObject(
                        "SELECT ends_at FROM billing.subscription WHERE user_id = ? AND status = 'ACTIVE'",
                        Timestamp.class,
                        buyer)
                .toInstant();
    }

    static PlanEndingEvent ending(UUID user, Duration left, boolean lastDay) {
        var endsAt = Instant.now().plus(left).truncatedTo(ChronoUnit.MICROS);
        return new PlanEndingEvent(UUID.randomUUID(), user, "Pro", endsAt, lastDay);
    }

    String mailStatus(UUID notice) {
        return jdbc.queryForObject(
                "SELECT status FROM identity.plan_mail WHERE notice_id = ?", String.class, notice);
    }

    void record(PlanEndingEvent event) {
        mails.record(
                event.noticeId(),
                event.userId(),
                event.planName(),
                event.endsAt(),
                event.lastDay());
    }

    String deliver(PlanEndingEvent event) {
        record(event);
        mailJob.run(event.noticeId());
        return mailStatus(event.noticeId());
    }

    @Test
    void publishesOnceHoweverOftenTheJobRuns() throws Exception {
        subscribe(buyer, "PRO", "now() - interval '28 days'", "now() + interval '2 days'");
        together(
                2,
                i -> {
                    notices.run();
                    return i;
                });
        notices.run();
        assertThat(published()).hasSize(1);
        var event = published().getFirst();
        assertThat(event.planName()).isEqualTo("Pro");
        assertThat(event.endsAt()).isEqualTo(endsAt());
        assertThat(event.lastDay()).isFalse();
        assertThat(count("plan_notice WHERE id = ? AND stage = 'THREE_DAYS'", event.noticeId()))
                .isEqualTo(1);
    }

    @Test
    void addsTheLastDayNoticeLater() {
        subscribe(buyer, "PRO", "now() - interval '28 days'", "now() + interval '2 days'");
        notices.run();
        notices.run(endsAt().minus(Duration.ofHours(23)));
        assertThat(published()).extracting(PlanEndingEvent::lastDay).containsExactly(false, true);
    }

    @Test
    void aMissedThreeDayNoticeLeavesOnlyTheLastDayOne() {
        subscribe(buyer, "PRO", "now() - interval '29 days'", "now() + interval '10 hours'");
        notices.run();
        notices.run();
        assertThat(published()).extracting(PlanEndingEvent::lastDay).containsExactly(true);
    }

    @Test
    void leavesOutPlansThatDoNotEndSoon() {
        subscribe(buyer, "PRO", "now()", "now() + interval '4 days'");
        subscribe(
                signUp("ended"), "PRO", "now() - interval '31 days'", "now() - interval '1 hour'");
        subscribe(signUp("lifetime"), "PRO_LIFETIME", "now()", "NULL");
        var cancelled = signUp("cancelled");
        subscribe(cancelled, "PRO", "now()", "now() + interval '2 days'");
        jdbc.update(
                "UPDATE billing.subscription SET status = 'CANCELLED' WHERE user_id = ?",
                cancelled);
        notices.run();
        assertThat(count("plan_notice")).isZero();
    }

    @Test
    void forgetsTheOldEndAfterARenewalAnUpgradeOrARevocation() {
        for (String plan : new String[] {"PRO", "PRO_MAX"}) {
            var user = signUp(plan);
            subscribe(user, "PRO", "now() - interval '29 days'", "now() + interval '2 days'");
            var id = order(user, plan, "PENDING");
            long amount =
                    jdbc.queryForObject(
                            "SELECT amount_vnd FROM billing.payment_order WHERE id = ?",
                            Long.class,
                            id);
            String body =
                    PayOsServer.webhook(PayOsServer.transfer(code(id), amount), PayOsServer.KEY);
            assertThat(api.send("POST", "/billing/payos/webhook", null, body).status())
                    .isEqualTo(200);
        }
        subscribe(buyer, "PRO", "now() - interval '28 days'", "now() + interval '2 days'");
        assertThat(
                        api.send("DELETE", "/admin/billing/users/" + buyer + "/plan", "admin", null)
                                .status())
                .isEqualTo(200);
        notices.run();
        assertThat(count("plan_notice")).isZero();
    }

    @Test
    void followsTheEndARefundMoved() {
        subscribe(buyer, "PRO", "now()", "now() + interval '1 month 2 days'");
        notices.run();
        assertThat(published()).isEmpty();
        var id = order(buyer, "PRO", "PAID");
        assertThat(
                        api.send("POST", "/admin/billing/orders/" + id + "/refund", "admin", null)
                                .status())
                .isEqualTo(200);
        notices.run();
        assertThat(published()).extracting(PlanEndingEvent::endsAt).containsExactly(endsAt());
    }

    @Test
    void onePlanInTroubleDoesNotHoldBackTheOthers() {
        var broken = signUp("broken");
        subscribe(broken, "PRO", "now()", "now() + interval '1 day 1 hour'");
        subscribe(buyer, "PRO", "now()", "now() + interval '2 days'");
        jdbc.execute(
                "CREATE FUNCTION billing.refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN"
                        + " IF (SELECT user_id FROM billing.subscription WHERE id = NEW.subscription_id) = '"
                        + broken
                        + "' THEN RAISE 'refused'; END IF; RETURN NEW; END $$");
        jdbc.execute(
                "CREATE TRIGGER refuse BEFORE INSERT ON billing.plan_notice"
                        + " FOR EACH ROW EXECUTE FUNCTION billing.refuse()");
        try {
            notices.run();
            assertThat(published()).hasSize(1);
        } finally {
            jdbc.execute("DROP FUNCTION billing.refuse() CASCADE");
        }
    }

    @Test
    void anAdminGrantThatEndsSoonReachesTheMailbox() {
        var grant =
                "{\"planCode\":\"PRO\",\"endsAt\":\""
                        + Instant.now().plus(Duration.ofDays(2))
                        + "\"}";
        assertThat(
                        api.send("PUT", "/admin/billing/users/" + buyer + "/plan", "admin", grant)
                                .status())
                .isEqualTo(200);
        notices.run();
        var notice = published().getFirst().noticeId();
        await().atMost(Duration.ofSeconds(60))
                .untilAsserted(() -> assertThat(mailStatus(notice)).isEqualTo("SENT"));
        assertThat(sent(notice))
                .containsExactly(
                        new PlanEndingMail(notice, "buyer", "buyer", "vi", "Pro", endsAt(), false));
    }

    @Test
    void anEventThatComesTwiceSendsOneMail() {
        var event = ending(buyer, Duration.ofDays(2), false);
        for (int i = 0; i < 2; i++)
            transaction.executeWithoutResult(status -> context.publishEvent(event));
        await().atMost(Duration.ofSeconds(60))
                .untilAsserted(() -> assertThat(mailStatus(event.noticeId())).isEqualTo("SENT"));
        assertThat(deliver(event)).isEqualTo("SENT");
        assertThat(sent(event.noticeId())).hasSize(1);
    }

    @Test
    void sendsNothingThatComesTooLate() {
        for (var event :
                List.of(
                        ending(buyer, Duration.ofMinutes(-1), true),
                        ending(buyer, Duration.ofHours(23), false))) {
            assertThat(deliver(event)).isEqualTo("SKIPPED");
            assertThat(sent(event.noticeId())).isEmpty();
        }
    }

    @Test
    void theLastDayEventFirstLeavesTheThreeDayOneUnsent() {
        var last = ending(buyer, Duration.ofHours(10), true);
        var early = ending(buyer, Duration.ofHours(10), false);
        assertThat(deliver(last)).isEqualTo("SENT");
        assertThat(deliver(early)).isEqualTo("SKIPPED");
        assertThat(sent(early.noticeId())).isEmpty();
    }

    @Test
    void sendsNothingWithoutSomebodyToSendItTo() {
        assertThat(deliver(ending(UUID.randomUUID(), Duration.ofDays(2), false)))
                .isEqualTo("SKIPPED");
        jdbc.update("UPDATE identity.app_user SET status = 'SUSPENDED' WHERE id = ?", buyer);
        var locked = ending(buyer, Duration.ofDays(2), false);
        assertThat(deliver(locked)).isEqualTo("SKIPPED");
        assertThat(sent(locked.noticeId())).isEmpty();
        // Locked in the auth service only.
        doReturn(false).when(auth).planEnding(any());
        assertThat(deliver(ending(signUp("other"), Duration.ofDays(2), false)))
                .isEqualTo("SKIPPED");
    }

    @Test
    void triesAgainAfterAuthFailedAndLeavesThePlanAlone() {
        subscribe(buyer, "PRO", "now()", "now() + interval '2 days'");
        order(buyer, "PRO", "PAID");
        var before =
                jdbc.queryForList(
                        "SELECT s.status, s.ends_at, s.updated_at, o.status, o.updated_at"
                                + " FROM billing.subscription s, billing.payment_order o");
        doThrow(new IllegalStateException("down")).when(auth).planEnding(any());
        var event = ending(buyer, Duration.ofDays(2), false);
        record(event);
        assertThatThrownBy(() -> mailJob.run(event.noticeId()))
                .isInstanceOf(IllegalStateException.class);
        assertThat(mailStatus(event.noticeId())).isEqualTo("PENDING");
        doAnswer(call -> sent.add(call.getArgument(0))).when(auth).planEnding(any());
        mailJob.run(event.noticeId());
        mailJob.run(event.noticeId());
        assertThat(mailStatus(event.noticeId())).isEqualTo("SENT");
        assertThat(sent(event.noticeId())).hasSize(1);
        assertThat(
                        jdbc.queryForList(
                                "SELECT s.status, s.ends_at, s.updated_at, o.status, o.updated_at"
                                        + " FROM billing.subscription s, billing.payment_order o"))
                .isEqualTo(before);
    }
}
