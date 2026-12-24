package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.payment.PayOsServer;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Instant;

/** A server without payOS keys runs, but neither sells nor believes a webhook. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class PaymentOffTest {
    @Value("${local.server.port}")
    int port;

    @MockitoBean BetterAuthAdapter auth;
    @Autowired JdbcTemplate jdbc;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "billing_off");
        for (String key : new String[] {"client-id", "api-key", "checksum-key"})
            registry.add("bandup.payos." + key, () -> "");
    }

    @Test
    void nothingIsSoldAndNoWebhookIsAccepted() {
        when(auth.verify(anyString()))
                .thenReturn(
                        new BetterAuthAdapter.Result(
                                "buyer", "buyer", "b@example.test", Instant.now(), true, null));
        var api = new ApiClient(port);
        jdbc.update("UPDATE billing.plan SET is_active = true WHERE code = 'PRO'");
        var order = api.send("POST", "/billing/orders", "buyer", "{\"planCode\":\"PRO\"}");
        assertThat(order.status()).isEqualTo(503);
        assertThat(order.error()).isEqualTo("PAYMENT_UNAVAILABLE");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM billing.payment_order", Integer.class))
                .isZero();
        for (String key : new String[] {PayOsServer.KEY, " "}) {
            String body = PayOsServer.webhook(PayOsServer.transfer(1, 99_000), key);
            var reply = api.send("POST", "/billing/payos/webhook", null, body);
            assertThat(reply.status()).isEqualTo(400);
            assertThat(reply.error()).isEqualTo("INVALID_SIGNATURE");
        }
    }
}
