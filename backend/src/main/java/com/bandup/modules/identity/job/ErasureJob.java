package com.bandup.modules.identity.job;

import com.bandup.common.erasure.PersonalData;
import com.bandup.modules.identity.exception.ErasureStoppedException;
import com.bandup.modules.identity.service.AccountErasureService;

import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Deletes one account, part by part. No transaction is open around a part. */
@Slf4j
@Component
public class ErasureJob {
    private static final String TECHNICAL = PersonalData.ORDER.getFirst();
    private static final String LAST = PersonalData.ORDER.getLast();

    private final AccountErasureService erasures;
    private final Map<String, PersonalData> parts;

    ErasureJob(AccountErasureService erasures, List<PersonalData> parts) {
        this.erasures = erasures;
        this.parts =
                parts.stream().collect(Collectors.toMap(PersonalData::part, Function.identity()));
        // A module that forgets to say so must not look deleted.
        if (!this.parts.keySet().equals(new HashSet<>(PersonalData.ORDER)))
            throw new IllegalStateException("Not every part can be erased: " + this.parts.keySet());
    }

    /**
     * Goes on where the last run stopped. The exception leaves this method, so JobRunr tries again
     * for some days and the alarm about failed jobs rings when it gives up. Two runs at once do no
     * harm: every part may run twice.
     */
    @Job(name = "Delete account, order %0")
    public void run(UUID erasureId) {
        var work = erasures.begin(erasureId);
        if (work == null) return;
        for (String part : work.parts()) {
            try {
                // What the parts before left in the event registry and the queue.
                if (part.equals(LAST)) parts.get(TECHNICAL).erase(work.userId());
                parts.get(part).erase(work.userId());
            } catch (RuntimeException e) {
                String type = e.getClass().getSimpleName();
                // The type only: a message could quote a row.
                log.error("Deleting user {} stopped at {}: {}", work.userId(), part, type);
                erasures.failPart(erasureId, part, type);
                throw new ErasureStoppedException(part, type);
            }
            erasures.finishPart(erasureId, part);
        }
    }
}
