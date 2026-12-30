package com.bandup.modules.practice.attempt.service;

import com.bandup.modules.practice.attempt.dto.request.SaveMarksRequest;
import com.bandup.modules.practice.attempt.dto.response.SectionMarksResponse;

import java.util.List;
import java.util.UUID;

/** Highlights, notes and what else learners put on a paper. Nobody else can read them. */
public interface MarksService {
    /** Every part of the attempt, in order. Also after submitting. */
    List<SectionMarksResponse> list(UUID actorId, UUID attemptId);

    /**
     * Replaces the marks of a reading or writing part, for as long as it takes answers.
     * MARKS_CHANGED holds the newer ones when the revision is an old one.
     */
    SectionMarksResponse save(
            UUID actorId, UUID attemptId, UUID sectionId, SaveMarksRequest request);
}
