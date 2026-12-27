package com.bandup.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.auth.BetterAuthAdapter;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.time.Instant;

/** The bootstrap happens once per database, so the order matters and the database is fresh. */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "bandup.admin.initial-email=owner@example.test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class AdminAccessTest {
    @Value("${local.server.port}")
    int port;

    @MockitoBean BetterAuthAdapter auth;
    @Autowired JdbcTemplate jdbc;
    ApiClient api;
    Instant signedInAt = Instant.now();
    boolean mfa = true;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "admin_access");
    }

    @BeforeEach
    void signIn() {
        api = new ApiClient(port);
        when(auth.verify(anyString()))
                .thenAnswer(call -> {
                    String id = call.getArgument(0);
                    return new BetterAuthAdapter.Result(
                            id, "Demo", id + "@example.test", signedInAt, mfa, null);
                });
    }

    JsonNode me(String user) {
        var reply = api.send("GET", "/auth/me", user, null);
        assertThat(reply.status()).isEqualTo(200);
        return reply.data();
    }

    void expect(String user, String access, String permissions) {
        assertThat(me(user).path("adminAccess").asString()).isEqualTo(access);
        assertThat(me(user).path("permissions").toString()).isEqualTo(permissions);
    }

    int grant(String user, String role) {
        return jdbc.update(
                "INSERT INTO identity.user_role (user_id, role_id, granted_at)"
                        + " SELECT u.id, r.id, now() FROM identity.app_user u, identity.role r"
                        + " WHERE u.auth_user_id = ? AND r.code = ?",
                user,
                role);
    }

    @Test
    @Order(1)
    void suspendedAccountIsNeverBootstrapped() {
        jdbc.update(
                "INSERT INTO identity.app_user (id, auth_user_id, display_name, status, created_at, updated_at)"
                        + " VALUES (gen_random_uuid(), 'owner', 'Owner', 'SUSPENDED', now(), now())");
        assertThat(api.send("GET", "/auth/me", "owner", null).status()).isEqualTo(403);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM identity.user_role", Integer.class))
                .isZero();
        jdbc.update("UPDATE identity.app_user SET status = 'ACTIVE'");
    }

    @Test
    @Order(2)
    void restrictedAdminKeepsLearning() {
        assertThat(grant("owner", "USER")).isEqualTo(1);
        String all =
                "[\"billing:manage\",\"blog:review\",\"blog:write\",\"content:publish\",\"content:review\",\"content:write\",\"idea:manage\",\"room:moderate\",\"user:manage\"]";
        expect("owner", "GRANTED", all);
        mfa = false;
        expect("owner", "MFA_REQUIRED", "[\"blog:write\",\"content:write\"]");
        mfa = true;
        signedInAt = Instant.now().minus(Duration.ofHours(12));
        expect("owner", "REAUTH_REQUIRED", "[\"blog:write\",\"content:write\"]");
        assertThat(api.send("GET", "/profile", "owner", null).status()).isEqualTo(200);
    }

    @Test
    @Order(3)
    void reviewerRoleSurvivesTheRestriction() {
        assertThat(grant("owner", "CONTENT_REVIEWER")).isEqualTo(1);
        mfa = false;
        expect(
                "owner",
                "MFA_REQUIRED",
                "[\"blog:review\",\"blog:write\",\"content:publish\",\"content:review\",\"content:write\"]");
    }

    @Test
    @Order(4)
    void learnersMayOnlyWriteTests() {
        expect("learner", "NONE", "[\"blog:write\",\"content:write\"]");
        assertThat(
                        jdbc.queryForList(
                                "SELECT r.code FROM identity.user_role ur"
                                        + " JOIN identity.role r ON r.id = ur.role_id"
                                        + " JOIN identity.app_user u ON u.id = ur.user_id"
                                        + " WHERE u.auth_user_id = 'learner'",
                                String.class))
                .containsExactly("USER");
    }

    @Test
    @Order(5)
    void neverGrantsTwice() {
        jdbc.update("DELETE FROM identity.user_role");
        expect("owner", "NONE", "[]");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM identity.user_role", Integer.class))
                .isZero();
    }
}
