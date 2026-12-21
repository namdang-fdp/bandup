package com.bandup.modules.identity.service.impl;

import com.bandup.common.security.SessionVerifier.IdentityResolver;
import com.bandup.common.security.SessionVerifier.Principal;
import com.bandup.modules.identity.repository.AppUserRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IdentityServiceImpl implements IdentityResolver {
    AppUserRepository users;

    @Override
    @Transactional
    public Optional<Principal> resolve(String subject, String name) {
        users.ensureExists(subject, name);
        return users.active(subject);
    }
}
