package com.bandup.modules.engagement.event.listener;

import com.bandup.modules.billing.event.FreeAiClaimedEvent;
import com.bandup.modules.engagement.service.AchievementService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Whoever links a Google account late gets the speaking sessions of what they reached before. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class FreeAiListener {
    AchievementService achievements;

    @ApplicationModuleListener
    void on(FreeAiClaimedEvent event) {
        achievements.catchUp(event.userId());
    }
}
