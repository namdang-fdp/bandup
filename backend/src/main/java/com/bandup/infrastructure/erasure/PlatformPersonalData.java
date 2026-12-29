package com.bandup.infrastructure.erasure;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.storage.ObjectStorage;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;

/**
 * The technical tables: events and jobs that name the person. They go before everything else, so
 * that none of them writes a row again, and once more at the end.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PlatformPersonalData implements PersonalData {
    public static final String PART = "platform";

    JdbcClient jdbc;
    ObjectStorage storage;

    @Override
    public String part() {
        return PART;
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of();
    }

    @Override
    public void erase(UUID userId) {
        // Before the first row goes: from here on a restored backup would bring somebody back.
        // Without a storage, as on a laptop, there is no backup either.
        if (storage.configured()) storage.noteErasure(userId);
        String named = "%" + userId + "%";
        jdbc.sql("DELETE FROM platform.event_publication WHERE serialized_event LIKE :named")
                .param("named", named)
                .update();
        jdbc.sql("DELETE FROM platform.jobrunr_jobs WHERE jobasjson LIKE :named")
                .param("named", named)
                .update();
    }
}
