package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient;
import com.bandup.infrastructure.payment.PayOsServer;
import com.bandup.modules.billing.job.OrderReconcileJob;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.UUID;

class OrderReconcileTest extends BillingTestBase {
    @Autowired OrderReconcileJob job;
    final UUID buyer = UUID.randomUUID();

    /** A pending order of the given age that payOS reports like this; null when it has none. */
    UUID pending(int minutesOld, String payOsStatus, long paid) {
        var id = order(buyer, "PRO", "PENDING");
        jdbc.update(
                "UPDATE billing.payment_order SET created_at = now() - ? * interval '1 minute', expires_at = now() + (15 - ?) * interval '1 minute' WHERE id = ?",
                minutesOld,
                minutesOld,
                id);
        if (payOsStatus != null) PAYOS.links.put(code(id), new Object[] {payOsStatus, paid});
        return id;
    }

    @Test
    void aPaymentWithoutWebhookIsFound() {
        var paid = pending(2, "PAID", 99_000);
        job.reconcile();
        job.reconcile();
        assertThat(status(paid)).isEqualTo("PAID");
        assertThat(months(buyer)).isEqualTo(1);
    }

    @Test
    void tooLittleMoneyGrantsNothing() {
        var paid = pending(2, "PAID", 98_999);
        job.reconcile();
        assertThat(status(paid)).isEqualTo("PENDING");
        assertThat(count("subscription")).isZero();
    }

    @Test
    void closedLinksCloseTheOrder() {
        for (String closed : new String[] {"CANCELLED", "EXPIRED", "FAILED"}) {
            var id = pending(2, closed, 0);
            job.reconcile();
            assertThat(status(id)).isEqualTo(closed);
        }
    }

    @Test
    void unpaidOrdersExpireFiveMinutesLate() {
        var open = pending(19, "PENDING", 0);
        var unknown = pending(19, null, 0);
        var oldOpen = pending(21, "PENDING", 0);
        var oldUnknown = pending(21, null, 0);
        job.reconcile();
        assertThat(status(open)).isEqualTo("PENDING");
        assertThat(status(unknown)).isEqualTo("PENDING");
        assertThat(status(oldOpen)).isEqualTo("EXPIRED");
        assertThat(status(oldUnknown)).isEqualTo("EXPIRED");
    }

    @Test
    void anOrderJustMadeIsLeftAlone() {
        var fresh = pending(0, "PAID", 99_000);
        job.reconcile();
        assertThat(status(fresh)).isEqualTo("PENDING");
    }

    @Test
    void oneBrokenAnswerDoesNotStopTheRest() {
        var broken = pending(30, "A_STATUS_OF_TOMORROW", 0);
        var paid = pending(2, "PAID", 99_000);
        job.reconcile();
        assertThat(status(broken)).as("not closed without an answer").isEqualTo("PENDING");
        assertThat(status(paid)).isEqualTo("PAID");
    }

    @Test
    void webhookAndJobTogetherGrantOnce() throws Exception {
        for (int round = 1; round <= 5; round++) {
            var id = pending(2, "PAID", 99_000);
            String body =
                    PayOsServer.webhook(PayOsServer.transfer(code(id), 99_000), PayOsServer.KEY);
            together(
                    2,
                    i -> {
                        if (i == 0) job.reconcile();
                        else new ApiClient(port).send("POST", "/billing/payos/webhook", null, body);
                        return i;
                    });
            assertThat(status(id)).isEqualTo("PAID");
            assertThat(months(buyer)).isEqualTo(round);
        }
    }
}
