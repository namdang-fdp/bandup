package com.bandup.modules.content.catalog.service;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.DuplicateResponse;

import java.util.List;

/** Finds questions that are already in a published test. QuestionPrintPolicy says what is equal. */
public interface DuplicateService {
    /**
     * For each test the published one and the earlier one of this list that have most of its
     * questions, if any.
     */
    List<List<DuplicateResponse>> find(List<SaveTestRequest> tests);

    /** Prints published tests that have none, or old ones. Returns whether there may be more. */
    boolean printPublished();
}
