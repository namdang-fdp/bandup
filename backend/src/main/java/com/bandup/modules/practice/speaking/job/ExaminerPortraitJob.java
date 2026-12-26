package com.bandup.modules.practice.speaking.job;

import com.bandup.modules.practice.speaking.service.ExaminerService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Has a picture of one face taken by Blender. Without it the examiner still works. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ExaminerPortraitJob {
    public static final String KIND = "practice.examiner-portrait";

    ExaminerService examiners;

    /** No retries here: {@link SpeakingUpkeepJob} asks again a few times. */
    @Job(name = "Take the picture of examiner %0", retries = 0)
    public void run(UUID examinerId) {
        examiners.portrait(examinerId);
    }
}
