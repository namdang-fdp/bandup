package com.bandup.modules.content.generation.service;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Section;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.importing.entity.ImportMark;

import java.util.List;
import java.util.UUID;

/** Has AI solve one part without telling it the key. Open no transaction around it. */
public interface PartSolvingService {
    /** Whether the part has any question with a key. */
    boolean hasKey(Section section);

    /** What a candidate reads or hears. Blank for a recording nobody wrote down. */
    String text(Section section);

    /** Bytes of what AI gets, which decide what it costs. */
    int size(ExamCode examCode, Section section);

    /**
     * Every doubt about the key.
     *
     * @param path the call of ai-service, which decides whose budget pays
     * @param requestId the same one is paid once
     */
    List<ImportMark> solve(
            String path, UUID requestId, UUID userId, ExamCode examCode, Section section);
}
