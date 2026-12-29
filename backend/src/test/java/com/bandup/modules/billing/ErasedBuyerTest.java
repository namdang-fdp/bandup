package com.bandup.modules.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.payment.PayOsServer;
import com.bandup.modules.billing.job.OrderReconcileJob;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;
import java.util.UUID;

/** What still arrives for somebody whose account was deleted. */
class ErasedBuyerTest extends BillingTestBase {
    @Autowired List<PersonalData> parts;
    @Autowired OrderReconcileJob job;

    void erase(UUID user) {
        parts.stream()
                .filter(part -> part.part().equals("billing"))
                .findFirst()
                .orElseThrow()
                .erase(user);
    }

    String problem(UUID order) {
        return jdbc.queryForObject(
                "SELECT problem FROM billing.payment_order WHERE id = ?", String.class, order);
    }

    @Test
    void moneyThatArrivesLateIsKeptAndShownButStartsNoPlan() {
        var buyer = UUID.randomUUID();
        var order = order(buyer, "PRO", "PENDING");
        jdbc.update(
                "UPDATE billing.payment_order SET created_at = now() - interval '2 minutes',"
                        + " expires_at = now() + interval '13 minutes' WHERE id = ?",
                order);
        PAYOS.links.put(code(order), new Object[] {"PAID", 99_000L});
        erase(buyer);

        job.reconcile();
        job.reconcile();

        assertThat(status(order)).isEqualTo("PAID");
        assertThat(problem(order)).isEqualTo("BUYER_ERASED");
        assertThat(count("subscription")).isZero();

        signUp("boss", "ADMIN");
        var listed = api.send("GET", "/admin/billing/orders?status=PAID", "boss", null).data();
        assertThat(listed.toString()).contains("BUYER_ERASED");
    }

    @Test
    void moneyThatArrivesWhileTheAccountIsOnlyLockedBuysThePlan() {
        var buyer = signUp("locked");
        jdbc.update("UPDATE identity.app_user SET status = 'SUSPENDED' WHERE id = ?", buyer);
        var order = order(buyer, "PRO", "PENDING");
        String body =
                PayOsServer.webhook(PayOsServer.transfer(code(order), 99_000), PayOsServer.KEY);
        assertThat(api.send("POST", "/billing/payos/webhook", null, body).status()).isEqualTo(200);
        assertThat(status(order)).isEqualTo("PAID");
        assertThat(months(buyer)).isEqualTo(1);
    }

    @Test
    void theSameGoogleAccountGetsNoSecondFreeUses() {
        when(auth.googleAccount("before")).thenReturn("same-hash");
        when(auth.googleAccount("after")).thenReturn("same-hash");
        var before = signUp("before");
        assertThat(api.send("POST", "/billing/free-ai", "before", null).status()).isEqualTo(200);
        erase(before);
        assertThat(count("free_ai_claim WHERE user_id = ?", before)).isZero();

        signUp("after");
        assertThat(api.send("POST", "/billing/free-ai", "after", null).status()).isEqualTo(409);
    }
}
