package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.payment.PayOsServer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@ExtendWith(OutputCaptureExtension.class)
class WebhookTest extends BillingTestBase {
    static final HttpClient HTTP = HttpClient.newHttpClient();
    static final String PATH = "/billing/payos/webhook";

    UUID buyer;
    UUID order;

    @BeforeEach
    void pendingOrder() {
        buyer = signUp("buyer");
        order = order(buyer, "PRO", "PENDING");
    }

    /** Like payOS: no cookie, no Origin, no CSRF token. */
    int send(String method, String path, String body) {
        var request =
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + path))
                        .method(method, HttpRequest.BodyPublishers.ofString(body))
                        .header("Content-Type", "application/json")
                        .build();
        try {
            return HTTP.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    int notify(Map<String, Object> data) {
        return send("POST", PATH, PayOsServer.webhook(data, PayOsServer.KEY));
    }

    Map<String, Object> transfer() {
        return PayOsServer.transfer(code(order), 99_000);
    }

    @Test
    void aPaidOrderStartsThePlan() {
        assertThat(notify(transfer())).isEqualTo(200);
        assertThat(status(order)).isEqualTo("PAID");
        assertThat(count("payment_order WHERE paid_at IS NOT NULL")).isEqualTo(1);
        assertThat(mine("buyer").path("planCode").asString()).isEqualTo("PRO");
        assertThat(
                        count(
                                "payment_webhook_event WHERE signature_valid AND processed_at IS NOT NULL AND payment_order_id = ?",
                                order))
                .isEqualTo(1);
    }

    @Test
    void repeatsNeverAddTime() throws Exception {
        String body = PayOsServer.webhook(transfer(), PayOsServer.KEY);
        assertThat(together(8, i -> send("POST", PATH, body))).containsOnly(200);
        assertThat(send("POST", PATH, body)).isEqualTo(200);
        assertThat(months(buyer)).isEqualTo(1);
        assertThat(count("subscription")).isEqualTo(1);
        assertThat(count("payment_webhook_event")).isEqualTo(1);
    }

    @Test
    void twoOrdersPaidAtOnceBothCount() throws Exception {
        for (int round = 0; round < 5; round++) {
            jdbc.update("DELETE FROM billing.subscription");
            // Every other round the buyer already has a month of the plan.
            int had = round % 2;
            if (had == 1) subscribe(buyer, "PRO", "now()", "now() + interval '1 month'");
            var first = order(buyer, "PRO", "PENDING");
            // The reconcile job would never look at a closed order again.
            var second = order(buyer, "PRO", "EXPIRED");
            var codes = new long[] {code(first), code(second)};
            assertThat(together(2, i -> notify(PayOsServer.transfer(codes[i], 99_000))))
                    .containsOnly(200);
            assertThat(months(buyer)).isEqualTo(2 + had);
            assertThat(status(first) + status(second)).isEqualTo("PAIDPAID");
        }
    }

    @Test
    void unsignedOrChangedBodiesDoNothing(CapturedOutput output) {
        String good = PayOsServer.webhook(transfer(), PayOsServer.KEY);
        for (String bad :
                new String[] {
                    PayOsServer.webhook(transfer(), "another-key"),
                    PayOsServer.webhookWith(transfer(), null),
                    PayOsServer.webhookWith(PayOsServer.transfer(code(order), 1), null),
                    good.replace("99000", "99001"),
                    "{}",
                    "nonsense",
                    ""
                }) assertThat(send("POST", PATH, bad)).as(bad).isEqualTo(400);
        assertThat(status(order)).isEqualTo("PENDING");
        assertThat(count("payment_webhook_event")).isZero();
        assertThat(count("subscription")).isZero();
        assertThat(output.getAll()).doesNotContain("NGUYEN VAN PAYER", PayOsServer.KEY);
    }

    @Test
    void theWrongMoneyIsKeptForAHumanAndGrantsNothing() {
        int n = 0;
        for (Map<String, Object> change :
                List.<Map<String, Object>>of(
                        Map.of("amount", 98_999L),
                        Map.of("amount", 99_001L),
                        Map.of("currency", "USD"),
                        Map.of("code", "01"))) {
            var data = transfer();
            data.putAll(change);
            data.put("reference", "TF" + n++);
            assertThat(notify(data)).as(change.toString()).isEqualTo(200);
        }
        assertThat(status(order)).isEqualTo("PENDING");
        assertThat(count("subscription")).isZero();
        assertThat(count("payment_webhook_event WHERE processed_at IS NULL")).isEqualTo(4);
    }

    @Test
    void anUnknownOrderIsAcceptedAndGrantsNothing() {
        // payOS sends such a sample when the webhook address is registered.
        assertThat(notify(PayOsServer.transfer(123, 3_000))).isEqualTo(200);
        assertThat(count("payment_webhook_event WHERE payment_order_id IS NULL")).isEqualTo(1);
        assertThat(count("subscription")).isZero();
    }

    @Test
    void moneyThatArrivesLateStillCounts() {
        for (String closed : new String[] {"EXPIRED", "CANCELLED", "FAILED"}) {
            jdbc.update("DELETE FROM billing.subscription");
            order = order(buyer, "PRO", closed);
            assertThat(notify(transfer())).isEqualTo(200);
            assertThat(status(order)).as(closed).isEqualTo("PAID");
            assertThat(months(buyer)).isEqualTo(1);
        }
    }

    @Test
    void aRefundedOrderStaysRefunded() {
        jdbc.update("UPDATE billing.payment_order SET status = 'REFUNDED'");
        assertThat(notify(transfer())).isEqualTo(200);
        assertThat(status(order)).isEqualTo("REFUNDED");
        assertThat(count("subscription")).isZero();
    }

    @Test
    void nothingAboutThePayerIsStored(CapturedOutput output) {
        assertThat(notify(transfer())).isEqualTo(200);
        String stored =
                jdbc.queryForObject(
                        "SELECT payload::text FROM billing.payment_webhook_event", String.class);
        assertThat(stored)
                .contains("99000", "TF" + code(order))
                .doesNotContain("PAYER", "9988776655", "12345678");
        assertThat(output.getAll()).doesNotContain("NGUYEN VAN PAYER", "9988776655");
    }

    @Test
    void onlyThisRouteIsOpen() {
        String body = PayOsServer.webhook(transfer(), PayOsServer.KEY);
        for (String[] call :
                new String[][] {
                    {"PUT", PATH},
                    {"DELETE", PATH},
                    {"POST", PATH + "/"},
                    {"POST", PATH + "/x"},
                    {"POST", "/billing/payos"},
                    {"POST", "/billing/orders"},
                    {"POST", "/billing/free-ai"}
                })
            assertThat(send(call[0], call[1], body)).as(call[0] + " " + call[1]).isIn(401, 403);
        assertThat(api.send("GET", PATH, null, null).status()).isEqualTo(401);
        assertThat(status(order)).isEqualTo("PENDING");
    }
}
