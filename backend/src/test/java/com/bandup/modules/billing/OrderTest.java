package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

class OrderTest extends BillingTestBase {
    UUID buyer;

    @BeforeEach
    void people() {
        buyer = signUp("buyer");
    }

    Reply buy(String plan) {
        return api.send("POST", "/billing/orders", "buyer", "{\"planCode\":\"" + plan + "\"}");
    }

    @Test
    void anOrderTakesThePriceFromTheDatabaseAndReturnsALink() {
        var reply = buy("PRO");
        assertThat(reply.status()).isEqualTo(201);
        var order = reply.data();
        assertThat(order.path("status").asString()).isEqualTo("PENDING");
        assertThat(order.path("planCode").asString()).isEqualTo("PRO");
        assertThat(order.path("amountVnd").asLong()).isEqualTo(99_000);
        assertThat(order.path("checkoutUrl").asString()).startsWith("https://pay.payos.vn/web/");
        assertThat(Instant.parse(order.path("expiresAt").asString()))
                .isBetween(
                        Instant.now().plus(Duration.ofMinutes(14)),
                        Instant.now().plus(Duration.ofMinutes(15)));
        var sent = PAYOS.created.getFirst();
        assertThat(sent.path("amount").asLong()).isEqualTo(99_000);
        assertThat(sent.path("orderCode").asLong()).isBetween(1L, (1L << 53) - 1);
        assertThat(sent.path("returnUrl").asString())
                .endsWith("/account/plan/orders/" + order.path("id").asString());
        assertThat(mine("buyer").path("planCode").asString()).isEqualTo("FREE");
    }

    @Test
    void askingAgainReturnsTheOpenOrder() {
        String first = buy("PRO").data().toString();
        assertThat(buy("PRO").data().toString()).isEqualTo(first);
        assertThat(PAYOS.created).hasSize(1);

        jdbc.update("UPDATE billing.payment_order SET expires_at = now()");
        assertThat(buy("PRO").data().toString()).isNotEqualTo(first);
        jdbc.update("UPDATE billing.payment_order SET amount_vnd = 1");
        assertThat(buy("PRO").data().path("amountVnd").asLong()).isEqualTo(99_000);
        assertThat(buy("PRO_LITE").data().path("amountVnd").asLong()).isEqualTo(79_000);
        assertThat(PAYOS.created).hasSize(4);
    }

    @Test
    void onlyPlansOnSaleCanBeBought() {
        jdbc.update("UPDATE billing.plan SET is_active = false WHERE code = 'PRO_MAX'");
        for (String plan : List.of("PRO_MAX", "FREE", "PRO_LIFETIME", "GOLD")) {
            var reply = buy(plan);
            assertThat(reply.status()).as(plan).isEqualTo(409);
            assertThat(reply.error()).isEqualTo("PLAN_NOT_FOR_SALE");
        }
        assertThat(api.send("POST", "/billing/orders", "buyer", "{}").status()).isEqualTo(400);
        assertThat(count("payment_order")).isZero();
    }

    @Test
    void theCurrentPlanDecidesWhatCanBeBought() {
        subscribe(buyer, "PRO", "now()", "now() + interval '1 month'");
        assertThat(buy("PRO_LITE").error()).isEqualTo("PLAN_DOWNGRADE");
        assertThat(buy("PRO").status()).isEqualTo(201);
        assertThat(buy("PRO_MAX").status()).isEqualTo(201);
        jdbc.update(
                "UPDATE billing.subscription SET starts_at = now() - interval '2 days', ends_at = now()");
        assertThat(buy("PRO_LITE").status()).isEqualTo(201);

        jdbc.update("DELETE FROM billing.subscription");
        subscribe(buyer, "PRO_LIFETIME", "now()", "NULL");
        assertThat(buy("PRO_MAX").error()).isEqualTo("PLAN_NOT_NEEDED");
    }

    @Test
    void aFailingPayOsClosesTheOrder() {
        PAYOS.status = 500;
        var reply = buy("PRO");
        assertThat(reply.status()).isEqualTo(503);
        assertThat(reply.error()).isEqualTo("PAYMENT_UNAVAILABLE");
        assertThat(reply.body().toString()).doesNotContain("secret");
        assertThat(count("payment_order WHERE status = 'FAILED'")).isEqualTo(1);
        PAYOS.status = 200;
        assertThat(buy("PRO").status()).isEqualTo(201);
    }

    @Test
    void buyersSeeOnlyTheirOwnOrders() {
        signUp("other");
        String id = buy("PRO").data().path("id").asString();
        String path = "/billing/orders/" + id;
        assertThat(api.send("GET", path, "buyer", null).data().path("id").asString()).isEqualTo(id);
        var list = api.send("GET", "/billing/orders", "buyer", null);
        assertThat(list.data().size()).isEqualTo(1);
        assertThat(list.body().at("/meta/total").asInt()).isEqualTo(1);

        assertThat(api.send("GET", path, "other", null).status()).isEqualTo(404);
        assertThat(api.send("GET", "/billing/orders", "other", null).data().size()).isZero();
        assertThat(api.send("GET", "/billing/orders/" + UUID.randomUUID(), "buyer", null).status())
                .isEqualTo(404);
        for (String[] call :
                new String[][] {
                    {"GET", path, null},
                    {"GET", "/billing/orders", null},
                    {"POST", "/billing/orders", "{\"planCode\":\"PRO\"}"}
                }) assertThat(api.send(call[0], call[1], null, call[2]).status()).isEqualTo(401);
    }

    @Test
    void newOrdersAreLimited() {
        for (int i = 0; i < 5; i++) {
            assertThat(buy("PRO").status()).isEqualTo(201);
            jdbc.update("UPDATE billing.payment_order SET status = 'EXPIRED'");
        }
        assertThat(buy("PRO").status()).isEqualTo(429);
        assertThat(count("payment_order")).isEqualTo(5);
    }

    Reply preview(String user, String plan) {
        return api.send("GET", "/billing/orders/preview?planCode=" + plan, user, null);
    }

    @Test
    void thePreviewSaysWhatTheOrderThenDoes() {
        subscribe(buyer, "PRO", "now() - interval '10 days'", "now() + interval '220 hours'");
        use(buyer, "AI_WRITING_GRADING", 12);
        use(buyer, "AI_SPEAKING_LIVE", 7);
        use(buyer, "AI_TEST_IMPORT", 4);

        var same = preview("buyer", "PRO").data();
        assertThat(same.path("daysLeft").asInt()).isEqualTo(9);
        assertThat(same.path("daysKept").asInt()).isEqualTo(9);
        var up = preview("buyer", "PRO_MAX").data();
        assertThat(up.path("priceVnd").asLong()).isEqualTo(129_000);
        // 220 hours x 99 / 129
        assertThat(up.path("daysKept").asInt()).isEqualTo(7);
        assertThat(up.path("lostUses").size()).as("the used up quota is no loss").isEqualTo(1);
        assertThat(up.at("/lostUses/0/feature").asString()).isEqualTo("AI_WRITING_GRADING");
        assertThat(up.at("/lostUses/0/left").asInt()).isEqualTo(23);
        assertThat(count("payment_order")).isZero();

        var order = UUID.fromString(buy("PRO_MAX").data().path("id").asString());
        PAYOS.links.put(code(order), new Object[] {"PAID", 129_000L});
        api.send("POST", "/billing/orders/" + order + "/check", "buyer", null);
        assertThat(Instant.parse(mine("buyer").path("endsAt").asString()))
                .isBetween(
                        Instant.parse(up.path("endsAt").asString()),
                        Instant.parse(up.path("endsAt").asString()).plusSeconds(30));
    }

    @Test
    void thePreviewLosesNothingWithoutAPaidPlan() {
        claimFreeAi(buyer);
        var preview = preview("buyer", "PRO").data();
        assertThat(preview.path("lostUses").size()).isZero();
        assertThat(preview.path("daysLeft").asInt()).isZero();
        subscribe(buyer, "PRO", "now()", "now() + interval '1 month'");
        assertThat(preview("buyer", "PRO_LITE").error()).isEqualTo("PLAN_DOWNGRADE");
        assertThat(preview("buyer", "GOLD").error()).isEqualTo("PLAN_NOT_FOR_SALE");
        assertThat(preview("buyer", "").status()).isEqualTo(400);
        assertThat(preview(null, "PRO").status()).isEqualTo(401);
    }

    @Test
    void onlyAnAdministratorBuysBeforeTheSale() {
        signUp("admin", "ADMIN");
        jdbc.update("UPDATE billing.plan SET is_active = false");
        assertThat(buy("PRO").error()).isEqualTo("PLAN_NOT_FOR_SALE");
        assertThat(preview("buyer", "PRO").error()).isEqualTo("PLAN_NOT_FOR_SALE");
        assertThat(preview("admin.nomfa", "PRO").error()).isEqualTo("PLAN_NOT_FOR_SALE");
        assertThat(preview("admin", "PRO").status()).isEqualTo(200);
        for (String plan : List.of("FREE", "PRO_LIFETIME"))
            assertThat(preview("admin", plan).error()).isEqualTo("PLAN_NOT_FOR_SALE");
        assertThat(api.send("POST", "/billing/orders", "admin", "{\"planCode\":\"PRO\"}").status())
                .isEqualTo(201);
    }

    @Test
    void aCheckShowsACancelledPaymentAtOnce() {
        signUp("other");
        var first = buy("PRO").data();
        var id = UUID.fromString(first.path("id").asString());
        assertThat(first.path("orderCode").asLong()).isEqualTo(code(id));
        String path = "/billing/orders/" + id + "/check";
        assertThat(api.send("POST", path, "other", null).status()).isEqualTo(404);
        assertThat(api.send("POST", path, null, null).status()).isEqualTo(401);
        assertThat(api.send("POST", path, "buyer", null).data().path("status").asString())
                .isEqualTo("PENDING");

        PAYOS.status = 500;
        var unanswered = api.send("POST", path, "buyer", null);
        assertThat(unanswered.status()).isEqualTo(200);
        assertThat(unanswered.data().path("status").asString()).isEqualTo("PENDING");

        PAYOS.status = 200;
        PAYOS.links.put(code(id), new Object[] {"CANCELLED", 0L});
        assertThat(api.send("POST", path, "buyer", null).data().path("status").asString())
                .isEqualTo("CANCELLED");
        assertThat(buy("PRO").data().path("id").asString())
                .as("a new link, not the cancelled one")
                .isNotEqualTo(id.toString());
    }
}
