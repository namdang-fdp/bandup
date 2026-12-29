package com.bandup.modules.engagement.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.delete;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaErasers;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Habits, points and news of one learner. Totals of a week stay as they were. */
@Service
public class EngagementErasureServiceImpl implements PersonalData {
    private static final List<ErasureStep> STEPS =
            List.of(
                    delete("activity", "user_id = :user"),
                    delete("daily_activity", "user_id = :user"),
                    delete("xp_item", "user_id = :user"),
                    delete("xp_total", "user_id = :user"),
                    delete("badge", "user_id = :user"),
                    delete("league_member", "user_id = :user"),
                    delete("league_place", "user_id = :user"),
                    delete("goal_setting", "user_id = :user"),
                    delete("reminder", "user_id = :user"),
                    delete("push_device", "user_id = :user"),
                    delete("friend_pair", "user_id = :user OR other_id = :user"),
                    delete("notification_comment", "user_id = :user"),
                    // Also the invitations this person sent: they show the name.
                    delete("notification", "user_id = :user OR person_id = :user"));

    private final SchemaEraser eraser;

    EngagementErasureServiceImpl(SchemaErasers erasers) {
        eraser = erasers.of("engagement");
    }

    @Override
    public String part() {
        return "engagement";
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of();
    }

    @Override
    public void erase(UUID userId) {
        eraser.run(userId, STEPS);
    }
}
