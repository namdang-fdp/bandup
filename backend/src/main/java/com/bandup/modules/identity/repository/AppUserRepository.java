package com.bandup.modules.identity.repository;

import com.bandup.common.security.SessionVerifier.Principal;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AppUserRepository {
    JdbcClient jdbc;

    public void ensureExists(String subject, String name) {
        jdbc.sql(
                        """
                        INSERT INTO identity.app_user(id,auth_user_id,display_name,status,created_at,updated_at)
                        VALUES (?,?,?,'ACTIVE',now(),now()) ON CONFLICT(auth_user_id) DO NOTHING
                        """)
                .params(UUID.randomUUID(), subject, name.isBlank() ? "Người học" : name)
                .update();
    }

    public Optional<Principal> active(String subject) {
        return jdbc.sql(
                        "SELECT id, display_name FROM identity.app_user WHERE auth_user_id=? AND status='ACTIVE'")
                .param(subject)
                .query(Principal.class)
                .optional();
    }
}
