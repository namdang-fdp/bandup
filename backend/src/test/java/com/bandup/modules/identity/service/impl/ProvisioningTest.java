package com.bandup.modules.identity.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.bandup.common.security.AdminAccess;
import com.bandup.common.security.SessionAuthenticator.Session;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.auth.BetterAuthAdapter;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

@SpringBootTest(properties = "bandup.admin.initial-email=Owner@Example.test")
class ProvisioningTest {
    static final int CALLERS = 8;

    @MockitoBean BetterAuthAdapter auth;
    @Autowired IdentityServiceImpl identity;
    @Autowired JdbcTemplate jdbc;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "provisioning");
    }

    @ParameterizedTest
    @CsvSource({"learner@example.test, NONE, USER", "owner@example.test, GRANTED, 'ADMIN,USER'"})
    void concurrentFirstRequestsCreateOneUser(String email, AdminAccess access, String roles)
            throws Exception {
        var subject = UUID.randomUUID().toString();
        var together = new CyclicBarrier(CALLERS);
        when(auth.verify("cookie"))
                .thenAnswer(call -> {
                    together.await(10, TimeUnit.SECONDS);
                    return new BetterAuthAdapter.Result(
                            subject, " ", email, Instant.now(), true, null);
                });
        List<Callable<Session>> calls = new ArrayList<>();
        for (int i = 0; i < CALLERS; i++) calls.add(() -> identity.authenticate("cookie"));

        List<Session> sessions = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(CALLERS)) {
            for (Future<Session> result : pool.invokeAll(calls)) sessions.add(result.get());
        }

        assertThat(sessions)
                .allSatisfy(s -> assertThat(s.error()).isNull())
                .allSatisfy(s -> assertThat(s.user().adminAccess()).isEqualTo(access))
                .extracting(s -> s.user().id())
                .containsOnly(sessions.getFirst().user().id());
        assertThat(sessions.getFirst().user().displayName()).isEqualTo("Người học");
        assertThat(sessions.getFirst().user().id().version()).isEqualTo(7);
        assertThat(
                        jdbc.queryForObject(
                                "select count(*) from identity.app_user where auth_user_id=?",
                                Integer.class,
                                subject))
                .isEqualTo(1);
        assertThat(
                        jdbc.queryForObject(
                                "select string_agg(r.code, ',' order by r.code) from identity.user_role ur"
                                        + " join identity.role r on r.id=ur.role_id"
                                        + " join identity.app_user u on u.id=ur.user_id where u.auth_user_id=?",
                                String.class,
                                subject))
                .isEqualTo(roles);
    }
}
