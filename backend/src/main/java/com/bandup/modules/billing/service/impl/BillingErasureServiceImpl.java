package com.bandup.modules.billing.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.anonymise;
import static com.bandup.infrastructure.erasure.ErasureStep.delete;
import static com.bandup.infrastructure.erasure.ErasureStep.update;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaErasers;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Plans and allowances of one person. Orders and payments stay, by id alone. */
@Service
public class BillingErasureServiceImpl implements PersonalData {
    private static final List<ErasureStep> STEPS =
            List.of(
                    delete("feature_hold", "user_id = :user"),
                    delete("feature_usage", "user_id = :user"),
                    delete("bonus_use", "user_id = :user"),
                    anonymise("bonus_use", "granted_by"),
                    delete(
                            "plan_notice",
                            "subscription_id IN (SELECT id FROM subscription WHERE user_id = :user)"),
                    delete("subscription", "user_id = :user"),
                    // The hash still says that this Google account had its free uses, but not whose
                    // it was.
                    update("free_ai_claim", "user_id = gen_random_uuid()", "user_id = :user"),
                    // Money may still arrive. It must not start a plan for nobody.
                    update(
                            "payment_order",
                            "buyer_erased = true",
                            "user_id = :user AND NOT buyer_erased"));

    private final SchemaEraser eraser;

    BillingErasureServiceImpl(SchemaErasers erasers) {
        eraser = erasers.of("billing");
    }

    @Override
    public String part() {
        return "billing";
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of(
                "orders",
                eraser.count("payment_order", "user_id = :user", userId),
                "paidPlans",
                eraser.count(
                        "subscription",
                        "user_id = :user AND status = 'ACTIVE' AND payment_order_id IS NOT NULL AND ends_at > now()",
                        userId));
    }

    @Override
    public void erase(UUID userId) {
        eraser.run(userId, STEPS);
    }
}
