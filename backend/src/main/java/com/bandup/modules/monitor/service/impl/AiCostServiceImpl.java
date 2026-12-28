package com.bandup.modules.monitor.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.ai.SpeechUse;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.monitor.dto.response.AiUsageResponse;
import com.bandup.modules.monitor.dto.response.AiUserResponse;
import com.bandup.modules.monitor.dto.response.FreeTierResponse;
import com.bandup.modules.monitor.exception.MonitorError;
import com.bandup.modules.monitor.policy.VietnamPolicy;
import com.bandup.modules.monitor.service.AiCostService;
import com.bandup.modules.room.api.RoomApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AiCostServiceImpl implements AiCostService {
    private static final int MOST_DAYS = 184;
    private static final int TOP = 10;

    AiServiceAdapter ai;
    IdentityApi identity;
    ControlApi control;
    RoomApi rooms;

    @Override
    public List<AiUsageResponse> usage(LocalDate from, LocalDate to, UUID userId) {
        VietnamPolicy.check(from, to, MOST_DAYS);
        return asked(() ->
                        ai.usage(
                                VietnamPolicy.start(from),
                                VietnamPolicy.start(to.plusDays(1)),
                                userId))
                .stream()
                .map(row ->
                        new AiUsageResponse(
                                row.day(),
                                row.feature(),
                                row.provider(),
                                row.model(),
                                row.unit(),
                                row.calls(),
                                row.failed(),
                                row.cost(),
                                row.inputQuantity(),
                                row.outputQuantity()))
                .toList();
    }

    @Override
    public List<AiUserResponse> users(LocalDate from, LocalDate to) {
        VietnamPolicy.check(from, to, MOST_DAYS);
        var top =
                asked(() ->
                        ai.topUsers(
                                VietnamPolicy.start(from),
                                VietnamPolicy.start(to.plusDays(1)),
                                TOP));
        var names =
                identity.displayNames(top.stream().map(AiServiceAdapter.UserCost::userId).toList());
        return top.stream()
                .map(row ->
                        new AiUserResponse(
                                row.userId(),
                                // Work for the site itself belongs to nobody.
                                names.getOrDefault(row.userId(), "–"),
                                row.calls(),
                                row.cost()))
                .toList();
    }

    @Override
    public FreeTierResponse freeTier() {
        var calls = rooms.callUse();
        SpeechUse speech;
        try {
            speech = SpeechUse.of(ai, Instant.now());
        } catch (AiUnavailableException e) {
            speech = null;
        }
        return new FreeTierResponse(
                calls.month(),
                calls.bytes(),
                calls.videoCap(),
                calls.audioCap(),
                speech == null ? null : speech.freeSeconds(),
                control.amount(ControlApi.SPEECH_HOURS)
                        .map(hours -> hours.multiply(BigDecimal.valueOf(3600)).longValue())
                        .orElse(0L),
                speech == null ? null : speech.paidUsd(),
                control.amount(ControlApi.SPEECH_PAID_USD).orElse(BigDecimal.ZERO));
    }

    private static <T> T asked(Supplier<T> question) {
        try {
            return question.get();
        } catch (AiUnavailableException e) {
            throw new ApiException(MonitorError.AI_COSTS_UNAVAILABLE, null);
        }
    }
}
