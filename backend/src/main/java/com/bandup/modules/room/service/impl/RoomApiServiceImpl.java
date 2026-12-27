package com.bandup.modules.room.service.impl;

import com.bandup.modules.room.api.RoomApi;
import com.bandup.modules.room.api.dto.CallUse;
import com.bandup.modules.room.service.CallBudgetService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.time.Instant;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomApiServiceImpl implements RoomApi {
    CallBudgetService budgets;

    @Override
    public CallUse callUse() {
        var budget = budgets.budget(Instant.now());
        long measured = budget.measured() == null ? 0 : budget.measured();
        return new CallUse(
                budget.month(),
                Math.max(budget.estimated(), measured),
                budget.videoCap(),
                budget.audioCap());
    }
}
