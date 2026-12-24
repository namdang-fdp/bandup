package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.billing.dto.response.MyPlanResponse;
import com.bandup.modules.billing.policy.PlanPolicy;
import com.bandup.modules.billing.repository.PaymentOrderRepository;
import com.bandup.modules.billing.service.SubscriptionService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

/** What a paid order does to the plan of its buyer. */
class SubscriptionTest extends BillingTestBase {
    static final String WRITING = BillingApi.WRITING_GRADING;

    @Autowired SubscriptionService subscriptions;
    @Autowired PaymentOrderRepository orders;
    @Autowired TransactionTemplate transaction;
    final UUID user = UUID.randomUUID();

    MyPlanResponse pay(String plan) {
        var id = order(user, plan, "PAID");
        transaction.executeWithoutResult(
                status -> subscriptions.pay(orders.findById(id).orElseThrow()));
        return subscriptions.mine(user);
    }

    int used(MyPlanResponse plan, String feature) {
        return plan.features().stream()
                .filter(access -> access.feature().equals(feature))
                .findFirst()
                .orElseThrow()
                .used();
    }

    static void near(Instant actual, Instant expected) {
        assertThat(actual).isCloseTo(expected, within(5, ChronoUnit.SECONDS));
    }

    @Test
    void theFirstPaymentStartsOneMonth() {
        var plan = pay("PRO");
        assertThat(plan.planCode()).isEqualTo("PRO");
        near(plan.startsAt(), Instant.now());
        assertThat(plan.endsAt()).isEqualTo(PlanPolicy.addMonth(plan.startsAt()));
        assertThat(count("subscription WHERE source = 'PAYMENT' AND payment_order_id IS NOT NULL"))
                .isEqualTo(1);
    }

    @Test
    void renewingFillsTheQuotaAtOnceAndKeepsTheDaysLeft() {
        subscribe(user, "PRO_LITE", "now() - interval '10 days'", "now() + interval '20 days'");
        use(user, WRITING, 20);
        var plan = pay("PRO_LITE");
        assertThat(plan.planCode()).isEqualTo("PRO_LITE");
        assertThat(used(plan, WRITING)).isZero();
        near(plan.startsAt(), Instant.now());
        near(plan.endsAt(), PlanPolicy.addMonth(plan.startsAt()).plus(Duration.ofDays(20)));
        assertThat(count("subscription WHERE status = 'CANCELLED'")).isEqualTo(1);
    }

    @Test
    void anEndedPlanMakesRoomForANewOne() {
        subscribe(user, "PRO_MAX", "now() - interval '60 days'", "now() - interval '1 day'");
        var plan = pay("PRO_LITE");
        assertThat(plan.planCode()).isEqualTo("PRO_LITE");
        near(plan.startsAt(), Instant.now());
        assertThat(count("subscription WHERE status = 'EXPIRED'")).isEqualTo(1);
    }

    @Test
    void anUpgradeFillsTheQuotaAtOnceAndConvertsTheDaysLeft() {
        subscribe(user, "PRO_LITE", "now() - interval '10 days'", "now() + interval '20 days'");
        use(user, WRITING, 20);
        var plan = pay("PRO");
        assertThat(plan.planCode()).isEqualTo("PRO");
        assertThat(used(plan, WRITING)).isZero();
        near(
                plan.endsAt(),
                PlanPolicy.addMonth(plan.startsAt()).plus(Duration.ofSeconds(1_378_909)));
        assertThat(count("subscription WHERE status = 'CANCELLED'")).isEqualTo(1);
    }

    @Test
    void aCheaperOrderPaidLateBecomesTimeOnTheBetterPlan() {
        var before = pay("PRO");
        var after = pay("PRO_LITE");
        assertThat(after.planCode()).isEqualTo("PRO");
        var month = Duration.between(before.endsAt(), PlanPolicy.addMonth(before.endsAt()));
        assertThat(after.endsAt())
                .isEqualTo(before.endsAt().plus(PlanPolicy.convert(month, 79_000, 99_000)));
        assertThat(count("subscription")).isEqualTo(1);
    }

    @Test
    void aLifetimePlanStaysAsItIs() {
        subscribe(user, "PRO_LIFETIME", "now() - interval '1 day'", "NULL");
        var plan = pay("PRO_MAX");
        assertThat(plan.planCode()).isEqualTo("PRO_LIFETIME");
        assertThat(plan.endsAt()).isNull();
        assertThat(count("subscription")).isEqualTo(1);
    }
}
