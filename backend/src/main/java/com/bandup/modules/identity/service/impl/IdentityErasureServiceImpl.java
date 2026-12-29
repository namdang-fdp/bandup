package com.bandup.modules.identity.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.delete;
import static com.bandup.infrastructure.erasure.ErasureStep.forget;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaEraser.FileColumn;
import com.bandup.infrastructure.erasure.SchemaErasers;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** The account itself. Last, because every other part looks people up by it. */
@Service
public class IdentityErasureServiceImpl implements PersonalData {
    private static final List<ErasureStep> STEPS =
            List.of(
                    delete("plan_mail", "user_id = :user"),
                    delete("api_token", "user_id = :user"),
                    delete("onboarding_mark", "user_id = :user"),
                    delete("learner_profile", "user_id = :user"),
                    delete("user_role", "user_id = :user"),
                    forget("user_role", "granted_by"),
                    forget("account_erasure", "ordered_by"),
                    delete("app_user", "id = :user", "avatar_key", "cover_key"));

    private final SchemaEraser eraser;

    IdentityErasureServiceImpl(SchemaErasers erasers) {
        eraser =
                erasers.of(
                        "identity",
                        new FileColumn("app_user", "avatar_key"),
                        new FileColumn("app_user", "cover_key"));
    }

    @Override
    public String part() {
        return "identity";
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of();
    }

    @Override
    public void erase(UUID userId) {
        eraser.run(userId, STEPS);
        eraser.deleteFiles(userId);
    }
}
