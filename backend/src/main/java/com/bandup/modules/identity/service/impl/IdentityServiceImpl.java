package com.bandup.modules.identity.service.impl;

import com.bandup.common.exception.CommonError;
import com.bandup.common.security.AdminAccess;
import com.bandup.common.security.SessionAuthenticator;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.modules.identity.entity.AppUser;
import com.bandup.modules.identity.enumType.AccountStatus;
import com.bandup.modules.identity.mapper.AppUserMapper;
import com.bandup.modules.identity.repository.AppUserRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.util.TreeSet;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IdentityServiceImpl implements SessionAuthenticator {
    BetterAuthAdapter auth;
    AppUserRepository users;
    AppUserMapper mapper;

    // Not @Transactional: the HTTP call must not hold a DB connection, and the re-read in
    // provision() needs a transaction of its own after a failed insert.
    @Override
    public Session authenticate(String cookieValue) {
        BetterAuthAdapter.Result result;
        try {
            result = auth.verify(cookieValue);
        } catch (RuntimeException e) {
            return new Session(null, CommonError.AUTH_UNAVAILABLE, null);
        }
        if (result.subject() == null) {
            return new Session(null, CommonError.UNAUTHORIZED, result.cookie());
        }
        AppUser user =
                users.findByAuthUserId(result.subject())
                        .orElseGet(() -> provision(result.subject(), result.name()));
        if (user.getStatus() != AccountStatus.ACTIVE) {
            return new Session(null, CommonError.FORBIDDEN, result.cookie());
        }
        return new Session(
                mapper.toPrincipal(user, new TreeSet<>(), AdminAccess.NONE), null, result.cookie());
    }

    private AppUser provision(String subject, String name) {
        try {
            return users.saveAndFlush(new AppUser(subject, name.isBlank() ? "Người học" : name));
        } catch (DataIntegrityViolationException e) {
            // A concurrent first request won: the unique index on auth_user_id allows one row.
            return users.findByAuthUserId(subject).orElseThrow(() -> e);
        }
    }
}
