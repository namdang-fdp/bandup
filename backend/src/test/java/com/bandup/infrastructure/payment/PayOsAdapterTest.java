package com.bandup.infrastructure.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.infrastructure.payment.PayOsAdapter.LinkStatus;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

class PayOsAdapterTest {
    static final PayOsServer PAYOS = new PayOsServer();

    final PayOsAdapter adapter = adapter(PAYOS.url(), PayOsServer.KEY);

    static PayOsAdapter adapter(String url, String checksumKey) {
        return new PayOsAdapter(
                new PayOsProperties(
                        "client", "api-secret", checksumKey, url, "https://bandup.test"));
    }

    @BeforeEach
    void reset() {
        PAYOS.reset();
    }

    @AfterAll
    static void stop() {
        PAYOS.stop();
    }

    @Test
    void acceptsASignatureMadeByHandFromTheDocumentedRule() throws Exception {
        // Keys in alphabetical order, null as an empty value.
        String signed =
                "accountNumber=12345678&amount=99000&code=00&counterAccountBankId=&counterAccountBankName="
                        + "&counterAccountName=NGUYEN VAN PAYER&counterAccountNumber=9988776655&currency=VND"
                        + "&desc=Thành công&description=BANDUP&orderCode=77&paymentLinkId=link-77&reference=TF77"
                        + "&transactionDateTime=2026-12-24 18:25:00&virtualAccountName=&virtualAccountNumber=";
        var mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(PayOsServer.KEY.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String signature =
                HexFormat.of().formatHex(mac.doFinal(signed.getBytes(StandardCharsets.UTF_8)));

        var notice =
                adapter.verify(PayOsServer.webhookWith(PayOsServer.transfer(77, 99_000), signature))
                        .orElseThrow();
        assertThat(notice)
                .isEqualTo(
                        new PayOsAdapter.Notice(
                                77, 99_000, "VND", "00", "TF77", "link-77", "2026-12-24 18:25:00"));
    }

    @Test
    void rejectsEverythingElse() {
        var data = PayOsServer.transfer(77, 99_000);
        String good = PayOsServer.webhook(data, PayOsServer.KEY);
        assertThat(adapter.verify(good)).isPresent();
        for (String bad :
                new String[] {
                    PayOsServer.webhook(data, "another-key"),
                    PayOsServer.webhookWith(data, null),
                    PayOsServer.webhookWith(data, ""),
                    PayOsServer.webhookWith(data, "0".repeat(64)),
                    good.replace("99000", "990000"),
                    "{\"code\":\"00\",\"success\":true}",
                    "{\"data\":null,\"signature\":\"\"}",
                    "[]",
                    "null",
                    "{",
                    ""
                }) assertThat(adapter.verify(bad)).as(bad).isEmpty();
        assertThat(adapter(PAYOS.url(), "").verify(good)).as("no key").isEmpty();
        assertThat(adapter(PAYOS.url(), "").configured()).isFalse();
    }

    @Test
    void aNewSignedFieldDoesNotBreakTheWebhook() {
        var data = PayOsServer.transfer(77, 99_000);
        data.put("aFieldOfTomorrow", "x");
        String body = PayOsServer.webhook(data, PayOsServer.KEY);
        assertThat(adapter.verify(body)).isPresent();
        assertThat(adapter.verify(body.replace("\"x\"", "\"y\""))).isEmpty();
    }

    @Test
    void createsALink() {
        var expiresAt = Instant.parse("2026-12-24T10:15:00Z");
        assertThat(adapter.createLink(9007199254740991L, 99_000, expiresAt, "/back"))
                .isEqualTo("https://pay.payos.vn/web/link-9007199254740991");
        var sent = PAYOS.created.getFirst();
        assertThat(sent.path("orderCode").asLong()).isEqualTo(9007199254740991L);
        assertThat(sent.path("amount").asLong()).isEqualTo(99_000);
        assertThat(sent.path("description").asString()).isEqualTo("BANDUP");
        assertThat(sent.path("expiredAt").asLong()).isEqualTo(expiresAt.getEpochSecond());
        assertThat(sent.path("returnUrl").asString()).isEqualTo("https://bandup.test/back");
        assertThat(sent.path("cancelUrl").asString()).isEqualTo("https://bandup.test/back");
    }

    @Test
    void readsTheStateOfAnOrder() {
        Map.of(
                        "PENDING", LinkStatus.OPEN,
                        "UNDERPAID", LinkStatus.OPEN,
                        "PROCESSING", LinkStatus.OPEN,
                        "PAID", LinkStatus.PAID,
                        "CANCELLED", LinkStatus.CANCELLED,
                        "EXPIRED", LinkStatus.EXPIRED,
                        "FAILED", LinkStatus.FAILED)
                .forEach((theirs, ours) -> {
                    PAYOS.links.put(5L, new Object[] {theirs, 99_000L});
                    assertThat(adapter.find(5)).isEqualTo(new PayOsAdapter.LinkState(ours, 99_000));
                });
        assertThat(adapter.find(6).status()).isEqualTo(LinkStatus.UNKNOWN);
    }

    @Test
    void failuresCarryNoSecrets() {
        PAYOS.links.put(5L, new Object[] {"PAID", 99_000L});
        PAYOS.status = 500;
        failsQuietly();
        PAYOS.status = 401;
        failsQuietly();
        PAYOS.status = 200;
        PAYOS.badSignature = true;
        failsQuietly();
        PAYOS.badSignature = false;
        PAYOS.delayMillis = 6_000;
        failsQuietly(() -> adapter.find(5));
    }

    void failsQuietly() {
        failsQuietly(() -> adapter.find(5));
        failsQuietly(() -> adapter.createLink(5, 99_000, Instant.now(), "/back"));
    }

    void failsQuietly(ThrowingCallable call) {
        assertThatThrownBy(call)
                .isInstanceOf(PayOsUnavailableException.class)
                .hasNoCause()
                .message()
                .doesNotContain("secret");
    }
}
