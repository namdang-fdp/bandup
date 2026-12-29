package com.bandup.infrastructure.auth;

import com.bandup.common.security.SessionAuthenticator;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;

@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class BetterAuthAdapter {
    /** Until the last mail is out: afterwards nobody knows the address any more. */
    private static final Duration LAST_MAIL = Duration.ofSeconds(60);

    /** subject is null when Better Auth does not accept the session. */
    public record Result(
            String subject,
            String name,
            String email,
            Instant signedInAt,
            boolean mfa,
            String cookie) {
        static Result rejected(String cookie) {
            return new Result(null, null, null, null, false, cookie);
        }
    }

    /** What an administrator does to another account. Ids are Better Auth's, not ours. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record AdminCommand(
            String action,
            String actor,
            String subject,
            String reason,
            String code,
            String email,
            String locale) {}

    /**
     * A study reminder. The id stops the mail service from delivering it twice.
     *
     * @param subject Better Auth's id of the account
     * @param token turns the reminders off without signing in
     */
    public record ReminderMail(
            UUID id,
            String subject,
            String name,
            String locale,
            String kind,
            int streak,
            int minutes,
            int target,
            String time,
            String token) {}

    /**
     * Says that a plan ends soon. The id stops the mail service from delivering it twice.
     *
     * @param subject Better Auth's id of the account
     * @param lastDay less than 24 hours are left
     */
    public record PlanEndingMail(
            UUID id,
            String subject,
            String name,
            String locale,
            String plan,
            Instant endsAt,
            boolean lastDay) {}

    /** What only the auth service knows. Never store or log the address. */
    public record Address(String subject, String email, boolean verified) {}

    /** Somewhere an account is signed in, such as "Firefox · Linux". */
    public record Device(String name, Instant signedInAt, Instant renewedAt) {}

    public enum AdminOutcome {
        DONE,
        INVALID_CODE,
        EMAIL_MISMATCH,
        NO_TWO_FACTOR,
        NOT_FOUND
    }

    RestClient betterAuthClient;
    ObjectMapper mapper;
    BetterAuthProperties properties;

    public Result verify(String value) {
        String key = properties.serviceKey();
        if (key.isBlank()) throw new IllegalStateException();
        return betterAuthClient
                .get()
                .uri("/api/auth/get-session?disableCookieCache=true")
                .header("X-Auth-Service", key)
                .header(HttpHeaders.COOKIE, cookieName() + "=" + value)
                .exchange((req, res) -> {
                    if (res.getStatusCode().value() != 200) throw new IllegalStateException();
                    var json = mapper.readTree(res.getBody());
                    String cookie =
                            res.getHeaders().getOrEmpty(HttpHeaders.SET_COOKIE).stream()
                                    .filter(this::safe)
                                    .findFirst()
                                    .orElse(null);
                    if (json.isNull()) return Result.rejected(cookie);
                    var user = json.path("user");
                    var session = json.path("session");
                    String id = user.path("id").asString("");
                    if (!user.path("id").isString()
                            || id.isBlank()
                            || !id.equals(session.path("userId").asString(""))
                            || !user.path("emailVerified").isBoolean()
                            || !user.path("email").isString()
                            || !json.path("mfa").isBoolean()) throw new IllegalStateException();
                    // Throws on a missing or malformed value, which counts as an invalid answer.
                    var signedInAt = Instant.parse(session.path("createdAt").asString());
                    if (!Instant.parse(session.path("expiresAt").asString()).isAfter(Instant.now())
                            || !user.path("emailVerified").asBoolean())
                        return Result.rejected(null);
                    return new Result(
                            id,
                            user.path("name").asString(""),
                            user.path("email").asString(),
                            signedInAt,
                            json.path("mfa").asBoolean(),
                            cookie);
                });
    }

    /** Better Auth's id of this session, which opens nothing by itself. Null when it has ended. */
    public String loginId(String value) {
        String key = properties.serviceKey();
        if (key.isBlank()) throw new IllegalStateException();
        return betterAuthClient
                .get()
                .uri("/api/auth/get-session?disableCookieCache=true")
                .header("X-Auth-Service", key)
                .header(HttpHeaders.COOKIE, cookieName() + "=" + value)
                .exchange((req, res) -> {
                    if (res.getStatusCode().value() != 200) throw new IllegalStateException();
                    var json = mapper.readTree(res.getBody());
                    if (json.isNull()) return null;
                    String id = json.at("/session/id").asString("");
                    if (id.isBlank()) throw new IllegalStateException();
                    return id;
                });
    }

    /** Whether the session with this id is still open and belongs to this open account. */
    public boolean loginActive(String loginId, String subject) {
        String key = properties.serviceKey();
        if (key.isBlank()) throw new IllegalStateException();
        return betterAuthClient
                .post()
                .uri("/internal/session")
                .header("X-Auth-Service", key)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("id", loginId, "subject", subject))
                .exchange((req, res) -> {
                    if (res.getStatusCode().value() != 200) throw new IllegalStateException();
                    var active = mapper.readTree(res.getBody()).path("active");
                    if (!active.isBoolean()) throw new IllegalStateException();
                    return active.asBoolean();
                });
    }

    /** A hash of the Google account linked to the session's user, or null. */
    public String googleAccount(String session) {
        String key = properties.serviceKey();
        if (key.isBlank()) throw new IllegalStateException();
        return betterAuthClient
                .get()
                .uri("/internal/google-account")
                .header("X-Auth-Service", key)
                .header(HttpHeaders.COOKIE, cookieName() + "=" + session)
                .exchange((req, res) -> {
                    if (res.getStatusCode().value() != 200) throw new IllegalStateException();
                    var account = mapper.readTree(res.getBody()).path("account");
                    if (account.isNull()) return null;
                    if (!account.asString("").matches("[0-9a-f]{64}"))
                        throw new IllegalStateException();
                    return account.asString();
                });
    }

    /** Throws when the answer is missing or unknown; the action may have happened then. */
    public AdminOutcome administer(AdminCommand command) {
        String key = properties.serviceKey();
        if (key.isBlank()) throw new IllegalStateException();
        return betterAuthClient
                .post()
                .uri("/internal/admin")
                .header("X-Auth-Service", key)
                .contentType(MediaType.APPLICATION_JSON)
                .body(command)
                .exchange((req, res) -> {
                    if (res.getStatusCode().value() == 200) return AdminOutcome.DONE;
                    var refused =
                            AdminOutcome.valueOf(
                                    mapper.readTree(res.getBody()).path("error").asString(""));
                    if (refused == AdminOutcome.DONE) throw new IllegalStateException();
                    return refused;
                });
    }

    /** At most 100 accounts whose address contains the text. */
    public List<Address> findByEmail(String text) {
        return ask("/internal/people", Map.of("email", text), "people", Address.class);
    }

    /** The addresses of at most 100 accounts. */
    public List<Address> addresses(Collection<String> subjects) {
        if (subjects.isEmpty()) return List.of();
        return ask("/internal/people", Map.of("subjects", subjects), "people", Address.class);
    }

    public List<Device> devices(String subject) {
        return ask("/internal/devices", Map.of("subject", subject), "devices", Device.class);
    }

    /** Of all accounts together. */
    public int refusedSignIns(int minutes) {
        return answer("/internal/refused-sign-ins", Map.of("minutes", minutes))
                .path("count")
                .asInt();
    }

    public boolean ready() {
        return betterAuthClient
                .get()
                .uri("/readyz")
                .exchange((req, res) -> res.getStatusCode().value() == 200);
    }

    private <T> List<T> ask(String path, Object body, String field, Class<T> type) {
        return answer(path, body)
                .path(field)
                .valueStream()
                .map(row -> mapper.treeToValue(row, type))
                .toList();
    }

    private JsonNode answer(String path, Object body) {
        return answer(betterAuthClient, path, body);
    }

    private JsonNode answer(RestClient client, String path, Object body) {
        String key = properties.serviceKey();
        if (key.isBlank()) throw new IllegalStateException();
        return client.post()
                .uri(path)
                .header("X-Auth-Service", key)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .exchange((req, res) -> {
                    int status = res.getStatusCode().value();
                    if (status != 200) throw new IllegalStateException("Auth answered " + status);
                    return mapper.readTree(res.getBody());
                });
    }

    /**
     * True once the mail is on its way, false when this account gets none. Throws when that is not
     * known; asking again with the same id is safe.
     */
    public boolean remind(ReminderMail mail) {
        return mail("/internal/reminder", mail);
    }

    /** As {@link #remind}. */
    public boolean planEnding(PlanEndingMail mail) {
        return mail("/internal/plan-ending", mail);
    }

    /**
     * Deletes the account with its sessions and ways to sign in. The person gets a last mail first,
     * unless they had it before. True as well when it is gone already.
     *
     * @param id of the deletion; stops the mail service from delivering the mail twice
     */
    public void erase(UUID id, String subject, String locale, boolean silent) {
        var patient =
                betterAuthClient
                        .mutate()
                        .requestFactory(BetterAuthConfiguration.requests(LAST_MAIL))
                        .build();
        var gone =
                answer(
                        patient,
                        "/internal/erase",
                        Map.of("id", id, "subject", subject, "locale", locale, "silent", silent));
        if (!gone.path("erased").asBoolean(false)) throw new IllegalStateException();
    }

    private boolean mail(String path, Object mail) {
        String key = properties.serviceKey();
        if (key.isBlank()) throw new IllegalStateException();
        return betterAuthClient
                .post()
                .uri(path)
                .header("X-Auth-Service", key)
                .contentType(MediaType.APPLICATION_JSON)
                .body(mail)
                .exchange((req, res) -> {
                    int status = res.getStatusCode().value();
                    if (status == 200) return true;
                    if (status == 404
                            && mapper.readTree(res.getBody())
                                    .path("error")
                                    .asString("")
                                    .equals("NO_RECIPIENT")) return false;
                    throw new IllegalStateException("Auth answered " + status);
                });
    }

    private String cookieName() {
        return SessionAuthenticator.cookieName(properties.appUrl());
    }

    private boolean safe(String header) {
        if (!header.startsWith(cookieName() + "=")) return false;
        var parts = header.toLowerCase(Locale.ROOT).split(";\\s*");
        var attributes = Arrays.asList(parts).subList(1, parts.length);
        return parts[0].matches("[a-z._-]+=[a-z0-9%._~+/=-]*")
                && attributes.containsAll(List.of("httponly", "path=/", "samesite=lax"))
                && (!properties.appUrl().startsWith("https://") || attributes.contains("secure"))
                && attributes.stream()
                        .allMatch(a ->
                                a.matches(
                                        "httponly|path=/|samesite=lax|secure|max-age=-?[0-9]+|expires=[a-z0-9, :_-]+"));
    }
}
