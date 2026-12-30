package com.bandup.modules.control.service.impl;

import com.bandup.infrastructure.ai.AiLimit;
import com.bandup.infrastructure.ai.SpeechLimit;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.control.api.dto.Announcement;
import com.bandup.modules.control.entity.FeatureSwitch;
import com.bandup.modules.control.entity.SettingValue;
import com.bandup.modules.control.enumType.Feature;
import com.bandup.modules.control.enumType.FeatureLevel;
import com.bandup.modules.control.enumType.Setting;
import com.bandup.modules.control.repository.FeaturePersonRepository;
import com.bandup.modules.control.repository.FeatureSwitchRepository;
import com.bandup.modules.control.repository.SettingValueRepository;
import com.bandup.modules.control.service.ActionService;
import com.bandup.modules.control.service.AnnouncementService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ControlApiServiceImpl implements ControlApi, AiLimit, SpeechLimit {
    FeatureSwitchRepository switches;
    FeaturePersonRepository people;
    SettingValueRepository settings;
    AnnouncementService announcements;
    ActionService actions;

    @Override
    @Transactional(readOnly = true)
    public boolean open(String feature, UUID userId) {
        return openTo(userId).contains(feature);
    }

    @Override
    @Transactional(readOnly = true)
    public boolean running(String feature) {
        var levels = levels();
        for (var at = Feature.valueOf(feature); at != null; at = at.getParent())
            if (levels.get(at) == FeatureLevel.OFF) return false;
        return true;
    }

    @Override
    @Transactional(readOnly = true)
    public Set<String> openTo(UUID userId) {
        var levels = levels();
        var mine = EnumSet.noneOf(Feature.class);
        if (userId != null) mine.addAll(people.findRunning(userId, Instant.now()));
        return Arrays.stream(Feature.values())
                .filter(feature -> {
                    for (var at = feature; at != null; at = at.getParent()) {
                        var level = levels.get(at);
                        if (level == FeatureLevel.EVERYONE) continue;
                        if (level != FeatureLevel.CHOSEN || !mine.contains(at)) return false;
                    }
                    return true;
                })
                .map(Feature::name)
                .collect(Collectors.toUnmodifiableSet());
    }

    private Map<Feature, FeatureLevel> levels() {
        // Only what this version knows: during a release the other one may have added a row.
        return switches.findAllById(List.of(Feature.values())).stream()
                .collect(Collectors.toMap(FeatureSwitch::getCode, FeatureSwitch::getLevel));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<BigDecimal> amount(String setting) {
        return Optional.ofNullable(
                settings.findById(Setting.valueOf(setting))
                        .map(SettingValue::getAmount)
                        .orElse(null));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<BigDecimal> monthlyUsd() {
        return amount(AI_CAP_USD);
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal freeHours() {
        return amount(SPEECH_HOURS).orElse(BigDecimal.ZERO);
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal paidUsd() {
        return amount(SPEECH_PAID_USD).orElse(BigDecimal.ZERO);
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal paidShadowingUsd() {
        return amount(SPEECH_PAID_SHADOWING_USD).orElse(BigDecimal.ZERO);
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal paidFreeUsd() {
        return amount(SPEECH_PAID_FREE_USD).orElse(BigDecimal.ZERO);
    }

    @Override
    public Optional<Announcement> announcement() {
        return Optional.ofNullable(announcements.current())
                .map(now -> new Announcement(now.id(), now.text(), now.textEn(), now.endsAt()));
    }

    @Override
    public void record(UUID actorId, String action, UUID targetId, String detail) {
        actions.record(actorId, action, targetId, detail);
    }
}
