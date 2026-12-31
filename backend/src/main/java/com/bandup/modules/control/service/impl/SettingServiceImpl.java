package com.bandup.modules.control.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.control.dto.response.SettingResponse;
import com.bandup.modules.control.entity.SettingValue;
import com.bandup.modules.control.enumType.Setting;
import com.bandup.modules.control.exception.ControlError;
import com.bandup.modules.control.policy.ControlDefaultsPolicy;
import com.bandup.modules.control.repository.SettingValueRepository;
import com.bandup.modules.control.service.ActionService;
import com.bandup.modules.control.service.SettingService;

import jakarta.annotation.PostConstruct;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SettingServiceImpl implements SettingService {
    SettingValueRepository settings;
    ActionService actions;
    ControlDefaultsPolicy defaults;

    @PostConstruct
    public void seed() {
        for (var setting : Setting.values()) {
            if (settings.existsById(setting)) continue;
            var amount = defaults.settings().get(setting);
            if (!setting.accepts(amount))
                throw new IllegalStateException("bandup.control.settings: " + setting);
            settings.save(new SettingValue(setting, amount, null, Instant.now()));
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<SettingResponse> list() {
        var rows = rows();
        return Arrays.stream(Setting.values())
                .map(setting ->
                        new SettingResponse(
                                setting,
                                rows.get(setting).getAmount(),
                                setting.getMin(),
                                setting.getMax(),
                                setting.isWhole(),
                                setting.isOptional(),
                                rows.get(setting).getUpdatedAt()))
                .toList();
    }

    @Override
    @Transactional
    public List<SettingResponse> save(UUID actorId, Map<Setting, BigDecimal> amounts) {
        var rows = rows();
        amounts.forEach((setting, amount) -> {
            if (!setting.accepts(amount))
                throw new ApiException(CommonError.INVALID_REQUEST, Map.of("setting", setting));
            var row = rows.get(setting);
            var before = row.getAmount();
            if (before == null ? amount == null : amount != null && before.compareTo(amount) == 0)
                return;
            actions.record(
                    actorId, "SETTING", null, setting + ": " + text(before) + " → " + text(amount));
            row.setAmount(amount);
            row.setUpdatedBy(actorId);
            row.setUpdatedAt(Instant.now());
        });
        if (rows.get(Setting.CALL_VIDEO_GB)
                        .getAmount()
                        .compareTo(rows.get(Setting.CALL_AUDIO_GB).getAmount())
                > 0) throw new ApiException(ControlError.CAPS_CROSSED, null);
        return list();
    }

    private Map<Setting, SettingValue> rows() {
        return settings.findAllById(List.of(Setting.values())).stream()
                .collect(Collectors.toMap(SettingValue::getCode, row -> row));
    }

    private static String text(BigDecimal amount) {
        return amount == null ? "–" : amount.stripTrailingZeros().toPlainString();
    }
}
