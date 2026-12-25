package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.payment.PayOsServer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

class AdminOrderTest extends BillingTestBase {
    UUID buyer;

    @BeforeEach
    void people() {
        signUp("admin", "ADMIN");
        buyer = signUp("buyer");
    }

    UUID paid(String plan) {
        var id = order(buyer, plan, "PENDING");
        long amount =
                jdbc.queryForObject(
                        "SELECT amount_vnd FROM billing.payment_order WHERE id = ?",
                        Long.class,
                        id);
        String body = PayOsServer.webhook(PayOsServer.transfer(code(id), amount), PayOsServer.KEY);
        assertThat(api.send("POST", "/billing/payos/webhook", null, body).status()).isEqualTo(200);
        return id;
    }

    Reply refund(UUID order) {
        return api.send("POST", "/admin/billing/orders/" + order + "/refund", "admin", null);
    }

    /** Whole days until the running plan ends. */
    double daysLeft() {
        return jdbc.queryForObject(
                "SELECT extract(epoch FROM ends_at - now()) / 86400 FROM billing.subscription WHERE status = 'ACTIVE'",
                Double.class);
    }

    @Test
    void onlyFullAdminsPass() {
        signUp("reviewer", "CONTENT_REVIEWER");
        String refund = "/admin/billing/orders/" + paid("PRO") + "/refund";
        for (String[] call : new String[][] {{"GET", "/admin/billing/orders"}, {"POST", refund}}) {
            assertThat(api.send(call[0], call[1], null, null).status()).isEqualTo(401);
            for (String caller : List.of("buyer", "reviewer", "admin.nomfa", "admin.old"))
                assertThat(api.send(call[0], call[1], caller, null).status())
                        .as(call[0] + " " + caller)
                        .isEqualTo(403);
        }
        assertThat(count("payment_order WHERE status = 'PAID'")).isEqualTo(1);
    }

    @Test
    void listsOrdersOfEveryoneByStatus() {
        var paid = paid("PRO");
        order(UUID.randomUUID(), "PRO_LITE", "EXPIRED");
        var all = api.send("GET", "/admin/billing/orders?size=1", "admin", null);
        assertThat(all.data().size()).isEqualTo(1);
        assertThat(all.body().at("/meta/total").asInt()).isEqualTo(2);
        var some = api.send("GET", "/admin/billing/orders?status=PAID", "admin", null);
        assertThat(some.data().size()).isEqualTo(1);
        var order = some.data().path(0);
        assertThat(order.path("id").asString()).isEqualTo(paid.toString());
        assertThat(order.path("userId").asString()).isEqualTo(buyer.toString());
        assertThat(order.path("orderCode").asLong()).isEqualTo(code(paid));
        assertThat(order.path("planCode").asString()).isEqualTo("PRO");
        for (String bad : List.of("status=GOLD", "size=0", "page=-1"))
            assertThat(api.send("GET", "/admin/billing/orders?" + bad, "admin", null).status())
                    .as(bad)
                    .isEqualTo(400);
    }

    @Test
    void aRefundRightAfterBuyingEndsThePlan() {
        var order = paid("PRO");
        var reply = refund(order);
        assertThat(reply.status()).isEqualTo(200);
        assertThat(reply.data().path("status").asString()).isEqualTo("REFUNDED");
        assertThat(reply.data().path("refundedAt").isNull()).isFalse();
        assertThat(mine("buyer").path("planCode").asString()).isEqualTo("FREE");
        assertThat(count("subscription WHERE status = 'CANCELLED'")).isEqualTo(1);
    }

    @Test
    void refundingTwiceTakesOneMonth() throws Exception {
        paid("PRO");
        var second = paid("PRO");
        assertThat(months(buyer)).isEqualTo(2);
        assertThat(together(4, i -> refund(second).status())).containsOnly(200);
        assertThat(months(buyer)).isEqualTo(1);
    }

    @Test
    void aRefundAfterAnUpgradeTakesWhatTheMoneyWasWorth() {
        var lite = paid("PRO_LITE");
        paid("PRO");
        double before = daysLeft();
        refund(lite);
        // 79/99 of a month with 28 to 31 days.
        assertThat(before - daysLeft()).isBetween(22.2, 24.9);
        assertThat(mine("buyer").path("planCode").asString()).isEqualTo("PRO");
    }

    @Test
    void aLifetimePlanSurvivesARefund() {
        var order = paid("PRO");
        jdbc.update("DELETE FROM billing.subscription");
        subscribe(buyer, "PRO_LIFETIME", "now()", "NULL");
        assertThat(refund(order).status()).isEqualTo(200);
        assertThat(mine("buyer").path("planCode").asString()).isEqualTo("PRO_LIFETIME");
    }

    @Test
    void onlyPaidOrdersCanBeRefunded() {
        for (String status : List.of("PENDING", "EXPIRED", "CANCELLED", "FAILED")) {
            var order = order(buyer, "PRO", status);
            assertThat(refund(order).error()).as(status).isEqualTo("ORDER_NOT_PAID");
            assertThat(status(order)).isEqualTo(status);
        }
        assertThat(refund(UUID.randomUUID()).status()).isEqualTo(404);
    }

    void hold(UUID user, String status, String createdAt) {
        jdbc.update(
                "INSERT INTO billing.feature_hold (request_id, user_id, feature_code, period_start, status, created_at, updated_at)"
                        + " VALUES (gen_random_uuid(), ?, 'AI_WRITING_GRADING', now(), ?, "
                        + createdAt
                        + ", now())",
                user,
                status);
    }

    @Test
    void theRefundCheckCountsUsesSinceThePayment() {
        var order = paid("PRO");
        String path = "/admin/billing/orders/" + order + "/refund-check";
        hold(buyer, "COMMITTED", "now() - interval '1 day'");
        hold(buyer, "RELEASED", "now() + interval '1 second'");
        hold(UUID.randomUUID(), "COMMITTED", "now() + interval '1 second'");
        var fine = api.send("GET", path, "admin", null).data();
        assertThat(fine.path("usesSincePaid").asInt()).isZero();
        assertThat(fine.path("withinPolicy").asBoolean()).isTrue();

        // An upgrade starts new counters, but the use still belongs to the first order.
        hold(buyer, "COMMITTED", "now() + interval '1 second'");
        paid("PRO_MAX");
        var used = api.send("GET", path, "admin", null).data();
        assertThat(used.path("usesSincePaid").asInt()).isEqualTo(1);
        assertThat(used.path("withinPolicy").asBoolean()).isFalse();

        jdbc.update("DELETE FROM billing.feature_hold");
        for (int days : new int[] {7, 8}) {
            jdbc.update(
                    "UPDATE billing.payment_order SET paid_at = now() - ? * interval '1 day' WHERE id = ?",
                    days,
                    order);
            var aged = api.send("GET", path, "admin", null).data();
            assertThat(aged.path("daysSincePaid").asInt()).isEqualTo(days);
            assertThat(aged.path("withinPolicy").asBoolean()).isEqualTo(days == 7);
        }
        assertThat(api.send("GET", path, "buyer", null).status()).isEqualTo(403);
        refund(order);
        assertThat(api.send("GET", path, "admin", null).error()).isEqualTo("ORDER_NOT_PAID");
    }

    @Test
    void findsAnOrderByItsNumber() {
        var order = paid("PRO");
        paid("PRO");
        String path = "/admin/billing/orders?orderCode=" + code(order);
        var found = api.send("GET", path, "admin", null).data();
        assertThat(found.size()).isEqualTo(1);
        assertThat(found.at("/0/id").asString()).isEqualTo(order.toString());
        assertThat(found.at("/0/planName").asString()).isEqualTo("Pro");
        assertThat(api.send("GET", path + "&status=PENDING", "admin", null).data().size()).isZero();
    }
}
