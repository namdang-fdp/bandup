package com.bandup.infrastructure.health;

import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.avatar.AvatarServiceAdapter;
import com.bandup.infrastructure.storage.ObjectStorage;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Component;

import java.util.List;
import java.util.function.BooleanSupplier;

/** Asks everything the backend depends on whether it is there. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ServiceHealthAdapter {
    BetterAuthAdapter auth;
    AiServiceAdapter ai;
    AvatarServiceAdapter avatar;
    ObjectStorage storage;

    public enum State {
        UP,
        DOWN,
        /** No address or key in the environment, so nobody expects it. */
        OFF
    }

    public record Check(String service, State state, long ms) {}

    /** Takes some seconds when something hangs. */
    public List<Check> check() {
        return List.of(
                check("AUTH", true, auth::ready),
                check("STORAGE", storage.configured(), storage::ready),
                check("AI", ai.configured(), ai::ready),
                check("AVATAR", avatar.configured(), avatar::ready));
    }

    private static Check check(String service, boolean configured, BooleanSupplier ready) {
        if (!configured) return new Check(service, State.OFF, 0);
        long started = System.nanoTime();
        boolean up;
        try {
            up = ready.getAsBoolean();
        } catch (RuntimeException e) {
            up = false;
        }
        long ms = (System.nanoTime() - started) / 1_000_000;
        return new Check(service, up ? State.UP : State.DOWN, ms);
    }
}
