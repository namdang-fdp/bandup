package com.bandup.modules.practice.speaking.job;

import com.bandup.modules.practice.speaking.service.ExaminerService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Has one uploaded face converted by Blender. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ExaminerConversionJob {
    public static final String KIND = "practice.examiner-conversion";

    ExaminerService examiners;

    /** What a retry may help leaves this method. {@link SpeakingUpkeepJob} gives up later. */
    @Job(name = "Convert examiner %0", retries = 4)
    public void run(UUID examinerId) {
        examiners.convert(examinerId);
    }
}
