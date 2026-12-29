package com.bandup.modules.content.catalog.service;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.DuplicateResponse;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Finds questions that are already in a published test. QuestionPrintPolicy says what is equal. */
public interface DuplicateService {
    /**
     * For each test the published one and the earlier one of this list that have most of its
     * questions, if any.
     *
     * @param exceptItems published tests from these items do not count
     */
    List<List<DuplicateResponse>> find(List<SaveTestRequest> tests, Collection<UUID> exceptItems);

    /** The published test that has most of the questions of this one, which is not published. */
    Optional<DuplicateResponse> findPublished(UUID testId);

    /**
     * The unpublished test of one person that has most of the questions of this one, if any. Only
     * that person may read the answer.
     *
     * @param exceptItems tests from these items do not count
     */
    Optional<DuplicateResponse> findOwn(
            SaveTestRequest test, UUID ownerId, Collection<UUID> exceptItems);

    /** Prints tests that have none, or old ones. Returns whether there may be more. */
    boolean printMissing();
}
