package com.bandup.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.auth.BetterAuthAdapter;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class AdminUserTest {
    @Value("${local.server.port}")
    int port;

    @MockitoBean BetterAuthAdapter auth;
    @Autowired JdbcTemplate jdbc;
    ApiClient api;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "admin_users");
    }

    /** Cookies look like "name", "name.nomfa" or "name.old"; the name is the Better Auth id. */
    @BeforeEach
    void signIn() {
        jdbc.update("DELETE FROM identity.user_role");
        jdbc.update("DELETE FROM identity.app_user");
        api = new ApiClient(port);
        when(auth.verify(anyString()))
                .thenAnswer(call -> {
                    String cookie = call.getArgument(0);
                    String id = cookie.split("\\.")[0];
                    var signedInAt =
                            Instant.now().minus(Duration.ofHours(cookie.endsWith(".old") ? 13 : 0));
                    return new BetterAuthAdapter.Result(
                            id,
                            id,
                            id + "@example.test",
                            signedInAt,
                            !cookie.endsWith(".nomfa"),
                            null);
                });
    }

    JsonNode me(String user) {
        return api.send("GET", "/auth/me", user, null).data();
    }

    String signUp(String user, String... roles) {
        String id = me(user).path("id").asString();
        for (String role : roles)
            jdbc.update(
                    "INSERT INTO identity.user_role (user_id, role_id, granted_at)"
                            + " SELECT ?::uuid, id, now() FROM identity.role WHERE code = ?",
                    id,
                    role);
        return id;
    }

    static String role(String userId, String role) {
        return "/admin/users/" + userId + "/roles/" + role;
    }

    @Test
    void onlyFullAdminsPass() {
        signUp("admin", "ADMIN");
        signUp("reviewer", "CONTENT_REVIEWER");
        String target = signUp("learner");
        String path = role(target, "CONTENT_REVIEWER");
        for (String[] call :
                new String[][] {{"GET", "/admin/users"}, {"PUT", path}, {"DELETE", path}}) {
            assertThat(api.send(call[0], call[1], null, null).status()).isEqualTo(401);
            for (String user : List.of("learner", "reviewer", "admin.nomfa", "admin.old")) {
                var reply = api.send(call[0], call[1], user, null);
                assertThat(reply.status()).as(call[0] + " " + user).isEqualTo(403);
                assertThat(reply.error()).isEqualTo("FORBIDDEN");
            }
            assertThat(api.send(call[0], call[1], "admin", null).status()).isEqualTo(200);
        }
    }

    @Test
    void grantAndRevokeApplyToTheNextRequest() {
        String admin = signUp("admin", "ADMIN");
        signUp("second", "ADMIN");
        String target = signUp("learner");
        String path = role(target, "CONTENT_REVIEWER");

        var granted = api.send("PUT", path, "admin", null);
        assertThat(granted.data().path("roles").toString())
                .isEqualTo("[\"CONTENT_REVIEWER\",\"USER\"]");
        assertThat(me("learner").path("permissions").toString()).contains("content:publish");
        assertThat(api.send("PUT", path, "second", null).status()).isEqualTo(200);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT granted_by::text FROM identity.user_role WHERE user_id = ?::uuid AND granted_by IS NOT NULL",
                                String.class,
                                target))
                .as("repeating a grant keeps who granted it first")
                .isEqualTo(admin);

        for (int i = 0; i < 2; i++) {
            var revoked = api.send("DELETE", path, "admin", null);
            assertThat(revoked.status()).isEqualTo(200);
            assertThat(revoked.data().path("roles").toString()).isEqualTo("[\"USER\"]");
        }
        assertThat(me("learner").path("permissions").toString())
                .isEqualTo("[\"blog:write\",\"content:write\"]");
    }

    @Test
    void rejectsOwnRolesAndUnknownTargets() {
        String admin = signUp("admin", "ADMIN");
        for (String method : List.of("PUT", "DELETE")) {
            var own = api.send(method, role(admin, "ADMIN"), "admin", null);
            assertThat(own.status()).isEqualTo(409);
            assertThat(own.error()).isEqualTo("OWN_ROLE_CHANGE");
            var stranger = role(UUID.randomUUID().toString(), "ADMIN");
            assertThat(api.send(method, stranger, "admin", null).status()).isEqualTo(404);
            var noRole = role(signUp("learner"), "OWNER");
            assertThat(api.send(method, noRole, "admin", null).status()).isEqualTo(404);
            assertThat(api.send(method, role("nope", "ADMIN"), "admin", null).status())
                    .isEqualTo(400);
        }
        assertThat(me("admin").path("adminAccess").asString()).isEqualTo("GRANTED");
    }

    @Test
    void twoAdminsRevokingEachOtherLeaveOne() throws Exception {
        String a = signUp("a", "ADMIN");
        String b = signUp("b", "ADMIN");
        List<Callable<Integer>> calls =
                List.of(
                        () -> api.send("DELETE", role(b, "ADMIN"), "a", null).status(),
                        () -> api.send("DELETE", role(a, "ADMIN"), "b", null).status());
        List<Integer> statuses = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(2)) {
            for (var result : pool.invokeAll(calls)) statuses.add(result.get());
        }
        assertThat(statuses).containsExactlyInAnyOrder(200, 403);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM identity.user_role ur JOIN identity.role r ON r.id = ur.role_id WHERE r.code = 'ADMIN'",
                                Integer.class))
                .isEqualTo(1);
    }

    @Test
    void paginatesNewestFirst() {
        signUp("admin", "ADMIN");
        signUp("one");
        signUp("two");
        jdbc.update("UPDATE identity.app_user SET created_at = now()");
        List<String> seen = new ArrayList<>();
        for (int page = 0; page < 3; page++) {
            var reply = api.send("GET", "/admin/users?size=1&page=" + page, "admin", null);
            assertThat(reply.body().path("meta").toString())
                    .isEqualTo("{\"page\":" + page + ",\"size\":1,\"total\":3}");
            seen.add(reply.data().path(0).path("id").asString());
        }
        assertThat(seen).doesNotHaveDuplicates().isSortedAccordingTo((x, y) -> y.compareTo(x));
        var all = api.send("GET", "/admin/users", "admin", null);
        assertThat(all.body().at("/meta/size").asInt()).isEqualTo(20);
        assertThat(all.data().path(2).path("roles").toString()).isEqualTo("[\"ADMIN\",\"USER\"]");
        assertThat(all.data().path(2).path("status").asString()).isEqualTo("ACTIVE");
        for (String bad :
                List.of("size=101", "size=0", "page=-1", "page=x", "size=100&page=30000000"))
            assertThat(api.send("GET", "/admin/users?" + bad, "admin", null).status())
                    .as(bad)
                    .isEqualTo(400);
    }

    @Test
    void listsOnlyTheUsersAskedFor() {
        signUp("admin", "ADMIN");
        String wanted = signUp("wanted", "CONTENT_REVIEWER");
        signUp("someone");
        var found =
                api.send(
                        "GET",
                        "/admin/users?ids=" + wanted + "&ids=" + UUID.randomUUID(),
                        "admin",
                        null);
        assertThat(found.data().size()).isEqualTo(1);
        assertThat(found.data().at("/0/id").asString()).isEqualTo(wanted);
        assertThat(found.data().at("/0/roles").size()).isEqualTo(2);
        assertThat(api.send("GET", "/admin/users", "admin", null).data().size()).isEqualTo(3);
    }
}
