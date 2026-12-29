package com.bandup.modules.identity.service.impl;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.modules.identity.entity.LearnerProfile;
import com.bandup.modules.identity.enumType.ErasureStatus;
import com.bandup.modules.identity.repository.AccountErasureRepository;
import com.bandup.modules.identity.repository.AppUserRepository;
import com.bandup.modules.identity.repository.LearnerProfileRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.UUID;

/** What the auth service keeps. Just before identity, which still knows its id of the account. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AuthErasureServiceImpl implements PersonalData {
    AppUserRepository users;
    LearnerProfileRepository profiles;
    AccountErasureRepository erasures;
    BetterAuthAdapter auth;

    @Override
    public String part() {
        return "auth";
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of();
    }

    @Override
    public void erase(UUID userId) {
        var user = users.findById(userId).orElse(null);
        // identity goes after this one, so then this is done as well.
        if (user == null) return;
        var order = erasures.findByUserIdAndStatusIn(userId, ErasureStatus.OPEN).orElseThrow();
        String locale = profiles.findById(userId).map(LearnerProfile::getUiLocale).orElse("vi");
        auth.erase(order.getId(), user.getAuthUserId(), locale, order.isRestored());
    }
}
