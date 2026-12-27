package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

class MoneyTest extends BillingTestBase {
    private JsonNode money(String from, String to) {
        var reply =
                api.send("GET", "/admin/billing/money?from=" + from + "&to=" + to, "admin", null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    private void paid(String at, String refundedAt) {
        var id = order(signUp("buyer"), "PRO", refundedAt == null ? "PAID" : "REFUNDED");
        jdbc.update(
                "UPDATE billing.payment_order SET paid_at = ?::timestamptz, refunded_at = ?::timestamptz, amount_vnd = 1000 WHERE id = ?",
                at,
                refundedAt,
                id);
    }

    @Test
    void daysAreThoseOfVietnam() {
        signUp("admin", "ADMIN");
        // The last second of December and the first of January there.
        paid("2026-12-31T16:59:59Z", null);
        paid("2026-12-31T17:00:00Z", "2027-01-02T03:00:00Z");
        var days = money("2026-12-31", "2027-01-02").path("days");
        assertThat(days).hasSize(3);
        assertThat(days.get(0).path("paidVnd").asLong()).isEqualTo(1000);
        assertThat(days.get(1).path("paidVnd").asLong()).isEqualTo(1000);
        assertThat(days.get(1).path("orders").asInt()).isOne();
        assertThat(days.get(2).path("refundedVnd").asLong()).isEqualTo(1000);
        for (String bad :
                new String[] {
                    "from=2027-01-02&to=2027-01-01", "from=2020-01-01&to=2027-01-01", "from=x&to=y"
                })
            assertThat(api.send("GET", "/admin/billing/money?" + bad, "admin", null).status())
                    .isEqualTo(400);
    }

    @Test
    void giftsAreNotCountedAsPaid() {
        signUp("admin", "ADMIN");
        var buyer = signUp("buyer");
        var friend = signUp("friend");
        subscribe(buyer, "PRO", "now()", "now() + interval '20 days'");
        api.send(
                "PUT",
                "/admin/billing/users/" + friend + "/plan",
                "admin",
                "{\"planCode\":\"PRO_LIFETIME\"}");
        var plans = money("2026-12-01", "2026-12-02").path("plans");
        for (var plan : plans) {
            boolean lifetime = plan.path("planCode").asString().equals("PRO_LIFETIME");
            boolean pro = plan.path("planCode").asString().equals("PRO");
            assertThat(plan.path("paid").asInt()).isEqualTo(pro ? 1 : 0);
            assertThat(plan.path("gifts").asInt()).isEqualTo(lifetime ? 1 : 0);
        }
    }
}
