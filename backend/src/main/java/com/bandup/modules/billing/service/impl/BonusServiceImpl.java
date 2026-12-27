package com.bandup.modules.billing.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.billing.dto.request.GiveUsesRequest;
import com.bandup.modules.billing.dto.response.GivenUsesResponse;
import com.bandup.modules.billing.entity.BonusUse;
import com.bandup.modules.billing.repository.BonusUseRepository;
import com.bandup.modules.billing.service.BonusService;
import com.bandup.modules.control.api.ControlApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class BonusServiceImpl implements BonusService {
    BonusUseRepository bonuses;
    ControlApi control;
    TransactionTemplate transaction;

    @Override
    public List<GivenUsesResponse> of(UUID userId) {
        return bonuses.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(bonus ->
                        new GivenUsesResponse(
                                bonus.getId(),
                                bonus.getFeatureCode(),
                                bonus.getGrantedCount(),
                                bonus.getUsedCount(),
                                bonus.getEndsAt(),
                                bonus.getNote(),
                                bonus.getCreatedAt()))
                .toList();
    }

    @Override
    public List<GivenUsesResponse> give(UUID actorId, UUID userId, GiveUsesRequest request) {
        transaction.executeWithoutResult(status -> {
            var bonus = new BonusUse();
            bonus.setUserId(userId);
            bonus.setFeatureCode(request.feature());
            bonus.setGrantedCount(request.uses());
            bonus.setEndsAt(request.endsAt());
            bonus.setNote(
                    request.note() == null || request.note().isBlank() ? null : request.note());
            bonus.setGrantedBy(actorId);
            bonuses.save(bonus);
            control.record(
                    actorId, "USES_GIVEN", userId, request.feature() + " × " + request.uses());
        });
        return of(userId);
    }

    @Override
    public List<GivenUsesResponse> withdraw(UUID actorId, UUID userId, UUID bonusId) {
        transaction.executeWithoutResult(status -> {
            var bonus =
                    bonuses.findById(bonusId)
                            .filter(found -> found.getUserId().equals(userId))
                            .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
            control.record(actorId, "USES_WITHDRAWN", userId, bonus.getFeatureCode());
            // In the database, because a request may take one at this moment.
            bonuses.withdraw(bonusId, Instant.now());
        });
        return of(userId);
    }
}
