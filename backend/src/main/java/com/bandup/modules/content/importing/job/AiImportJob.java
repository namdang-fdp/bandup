package com.bandup.modules.content.importing.job;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.ExamPartResponse;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.importing.entity.ImportFile;
import com.bandup.modules.content.importing.entity.ImportMark;
import com.bandup.modules.content.importing.entity.ImportPage;
import com.bandup.modules.content.importing.entity.TestImport;
import com.bandup.modules.content.importing.enumType.ImportFailure;
import com.bandup.modules.content.importing.enumType.ImportFileRole;
import com.bandup.modules.content.importing.enumType.ImportStatus;
import com.bandup.modules.content.importing.enumType.ImportStep;
import com.bandup.modules.content.importing.policy.SourceCheckPolicy;
import com.bandup.modules.content.importing.repository.ImportFileRepository;
import com.bandup.modules.content.importing.repository.TestImportRepository;
import com.bandup.modules.content.importing.service.AiImportService;

import jakarta.validation.Validator;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.context.JobContext;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * Turns the files of one import into a draft. No transaction is open while ai-service works. Every
 * call has a request id made of the import and the step, so running again costs nothing for the
 * steps that are done. Contract: ai-service/tests/contract/.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AiImportJob {
    /** With the pauses of JobRunr about six minutes. ai-service pays at most six tries. */
    private static final int RETRIES = 5;

    private static final int PARALLEL_CALLS = 3;
    private static final int MAX_PAGES = 30;
    private static final int MAX_CHARACTERS = 120_000;
    private static final int MAX_LINES = 20_000;

    /** ai-service opens one file at a time, so a file may have to wait for others. */
    private static final Duration READING_TIMEOUT = Duration.ofSeconds(150);

    /** A little more than the deadlines of ai-service. */
    private static final Duration PAGE_TIMEOUT = Duration.ofSeconds(185);

    private static final Duration OUTLINE_TIMEOUT = Duration.ofSeconds(215);

    private static final Duration PART_TIMEOUT = Duration.ofSeconds(275);
    private static final Duration LINK_TTL = Duration.ofMinutes(10);
    private static final Duration PAUSE = Duration.ofSeconds(5);

    record ReadingInput(String mediaUrl, int fromPage, Integer toPage) {}

    record Reading(int pageCount, List<ImportPage> pages) {}

    record PageInput(String mediaUrl, int page) {}

    record PageText(String text) {}

    record OutlineInput(
            ExamCode examCode, List<String> parts, List<String> lines, Integer answersFrom) {}

    record Outline(List<OutlinePart> parts) {}

    record OutlinePart(String part, List<Lines> text, List<Lines> answers) {}

    record Lines(@JsonProperty("from") int from, @JsonProperty("to") int to) {}

    record PartInput(
            ExamCode examCode,
            String part,
            List<QuestionType> questionTypes,
            String text,
            String answers) {}

    private record Source(List<String> lines, Integer answersFrom) {}

    /** The files are to blame, so trying again is useless. */
    private static class Failed extends RuntimeException {
        final ImportFailure error;
        final String file;

        Failed(ImportFailure error, String file) {
            super(error.name());
            this.error = error;
            this.file = file;
        }
    }

    /** Somebody else ended the import. */
    private static class Ended extends RuntimeException {}

    TestImportRepository imports;
    ImportFileRepository files;
    AiImportService service;
    TestDraftService drafts;
    ObjectStorage storage;
    AiServiceAdapter ai;
    Validator validator;
    TransactionTemplate transaction;

    @Job(name = "Read the test of import %0", retries = RETRIES)
    public void run(UUID importId, JobContext context) {
        run(importId, context != JobContext.Null && context.currentRetry() >= RETRIES);
    }

    /**
     * What a retry may repair leaves this method, so JobRunr tries again.
     *
     * @param last no more retry will come
     */
    public void run(UUID importId, boolean last) {
        var row =
                imports.findById(importId)
                        .filter(i -> i.getStatus() == ImportStatus.EXTRACTING)
                        .orElse(null);
        if (row == null) return;
        try {
            read(row);
        } catch (Ended e) {
            log.info("Import {} ended while it was running", importId);
        } catch (Failed e) {
            service.fail(importId, e.error, e.file);
        } catch (AiRefusedException e) {
            log.warn("No draft for import {}: {}", importId, e.getMessage());
            service.fail(importId, ImportFailure.AI_FAILED, null);
        } catch (RuntimeException e) {
            if (!last) throw e;
            log.error("Import {} failed for good: {}", importId, e.getClass().getName());
            service.fail(importId, ImportFailure.AI_FAILED, null);
        }
    }

    private void read(TestImport row) {
        var source = source(row);
        Map<String, ExamPartResponse> exam =
                drafts.parts(row.getExamCode()).stream()
                        .collect(Collectors.toMap(ExamPartResponse::code, Function.identity()));
        var found = outline(row, source).parts();
        if (found.isEmpty()) throw new Failed(ImportFailure.NO_TEST, null);

        progress(row, ImportStep.COPYING, 0, found.size());
        List<Callable<SaveTestRequest.Section>> calls = new ArrayList<>();
        for (var part : found) calls.add(() -> part(row, source, part, exam.get(part.part())));
        var sections = parallel(row, ImportStep.COPYING, calls);

        var kind = kind(found);
        List<ImportMark> marks = new ArrayList<>();
        for (int i = 0; i < sections.size(); i++)
            marks.addAll(
                    SourceCheckPolicy.check(
                            sections.get(i),
                            pick(source, found.get(i).text()),
                            pick(source, found.get(i).answers()),
                            kind == TestKind.PART ? exam.get(found.get(i).part()) : null));
        var test =
                new SaveTestRequest(
                        row.getExamCode(),
                        kind,
                        row.getTitle(),
                        null,
                        null,
                        row.getSourceType(),
                        row.getSourceRef(),
                        sections);
        // Drafts may be incomplete, but no longer than the editor allows.
        if (!validator.validate(test).isEmpty()) throw new Failed(ImportFailure.AI_FAILED, null);
        try {
            service.complete(row.getId(), test, marks);
        } catch (ApiException e) {
            if (e.code().name().equals(ImportFailure.TOO_MANY_DRAFTS.name()))
                throw new Failed(ImportFailure.TOO_MANY_DRAFTS, null);
            throw e;
        }
    }

    // Files to lines

    private Source source(TestImport row) {
        var all = files.findByImportJobIdOrderByOrderIndex(row.getId());
        List<ImportPage> test = new ArrayList<>();
        List<ImportPage> answers = new ArrayList<>();
        for (int i = 0; i < all.size(); i++) {
            progress(row, ImportStep.READING, i, all.size());
            if (all.get(i).getPages() == null) read(row, all.get(i));
        }
        // Before any page is paid for.
        requireShort(all);
        transcribe(row, all);
        requireShort(all);
        for (var file : all)
            (file.getRole() == ImportFileRole.TEST ? test : answers).addAll(file.getPages());
        if (test.stream().allMatch(page -> page.text().isBlank()))
            throw new Failed(ImportFailure.NO_TEXT, null);

        List<String> lines = new ArrayList<>(lines(test));
        List<String> keys = lines(answers);
        Integer answersFrom = keys.isEmpty() ? null : lines.size() + 1;
        lines.addAll(keys);
        if (lines.size() > MAX_LINES) throw new Failed(ImportFailure.TOO_LONG, null);
        return new Source(lines, answersFrom);
    }

    private static void requireShort(List<ImportFile> all) {
        var pages = all.stream().flatMap(file -> file.getPages().stream()).toList();
        long length =
                pages.stream()
                        .mapToLong(page -> page.text() == null ? 0 : page.text().length() + 1)
                        .sum();
        if (length > MAX_CHARACTERS || pages.size() > MAX_PAGES)
            throw new Failed(ImportFailure.TOO_LONG, null);
    }

    private static List<String> lines(List<ImportPage> pages) {
        return pages.stream().flatMap(page -> page.text().lines()).toList();
    }

    private void read(TestImport row, ImportFile file) {
        var input =
                new ReadingInput(
                        storage.presignInternalRead(file.getObjectKey(), LINK_TTL),
                        file.getFromPage() == null ? 1 : file.getFromPage(),
                        file.getToPage());
        Reading reading;
        try {
            reading =
                    ask(
                            row,
                            "document-readings",
                            file.getId().toString(),
                            input,
                            Reading.class,
                            READING_TIMEOUT);
        } catch (AiRefusedException e) {
            log.warn("File {} was not read: {}", file.getId(), e.getMessage());
            throw new Failed(ImportFailure.of(e.getMessage()), file.getName());
        }
        file.setPageCount(reading.pageCount());
        file.setPages(
                reading.pages().stream()
                        .map(p -> p.scan() ? new ImportPage(p.number(), null, p.hidden(), true) : p)
                        .toList());
        store(file);
    }

    /**
     * At once: a retry, or a new import after a failure, need not read the same again. A second run
     * of this job may know fewer pages, so it never takes away what is stored.
     */
    private void store(ImportFile file) {
        transaction.executeWithoutResult(status -> {
            var stored = files.findLockedById(file.getId()).orElseThrow(Ended::new);
            if (stored.getPages() != null) {
                Map<Integer, ImportPage> known =
                        stored.getPages().stream()
                                .filter(page -> page.text() != null)
                                .collect(Collectors.toMap(ImportPage::number, Function.identity()));
                file.setPages(
                        file.getPages().stream()
                                .map(page -> known.getOrDefault(page.number(), page))
                                .toList());
            }
            stored.setPages(file.getPages());
            stored.setPageCount(file.getPageCount());
        });
    }

    /** Scans and photos have no letters of their own, so AI reads them page by page. */
    private void transcribe(TestImport row, List<ImportFile> all) {
        List<Callable<Void>> calls = new ArrayList<>();
        for (var file : all)
            for (var page : file.getPages())
                if (page.text() == null)
                    calls.add(() -> {
                        transcribe(row, file, page);
                        return null;
                    });
        if (calls.isEmpty()) return;
        progress(row, ImportStep.TRANSCRIBING, 0, calls.size());
        parallel(row, ImportStep.TRANSCRIBING, calls);
    }

    private void transcribe(TestImport row, ImportFile file, ImportPage page) {
        var input =
                new PageInput(
                        storage.presignInternalRead(file.getObjectKey(), LINK_TTL), page.number());
        var found =
                ask(
                        row,
                        "page-transcriptions",
                        file.getId() + ":" + page.number(),
                        input,
                        PageText.class,
                        PAGE_TIMEOUT);
        // Other pages of the file are being read at the same time.
        synchronized (file) {
            file.setPages(
                    file.getPages().stream()
                            .map(p ->
                                    p.number() == page.number()
                                            ? new ImportPage(
                                                    p.number(), found.text(), p.hidden(), true)
                                            : p)
                            .toList());
            store(file);
        }
    }

    // Lines to parts

    private Outline outline(TestImport row, Source source) {
        progress(row, ImportStep.OUTLINE, 0, 1);
        var codes = drafts.parts(row.getExamCode()).stream().map(ExamPartResponse::code).toList();
        var input =
                new OutlineInput(row.getExamCode(), codes, source.lines(), source.answersFrom());
        return ask(row, "test-outlines", "", input, Outline.class, OUTLINE_TIMEOUT);
    }

    private SaveTestRequest.Section part(
            TestImport row, Source source, OutlinePart place, ExamPartResponse rules) {
        String answers = pick(source, place.answers());
        var input =
                new PartInput(
                        row.getExamCode(),
                        place.part(),
                        // In a fixed order: the same request id must bring the same input.
                        rules.questionTypes().stream().sorted().toList(),
                        pick(source, place.text()),
                        answers);
        var section =
                ask(
                        row,
                        "test-parts",
                        place.part(),
                        input,
                        SaveTestRequest.Section.class,
                        PART_TIMEOUT);
        // Without answers in the files AI could only have made them up.
        return answers.isBlank() ? withoutAnswers(section) : section;
    }

    private static SaveTestRequest.Section withoutAnswers(SaveTestRequest.Section s) {
        var groups =
                s.groups().stream()
                        .map(g ->
                                new SaveTestRequest.Group(
                                        g.questionType(),
                                        g.instructions(),
                                        g.content(),
                                        g.media(),
                                        g.questions().stream()
                                                .map(q ->
                                                        new SaveTestRequest.Question(
                                                                q.number(),
                                                                q.prompt(),
                                                                List.of(),
                                                                q.explanation(),
                                                                q.media()))
                                                .toList()))
                        .toList();
        return new SaveTestRequest.Section(
                s.partCode(),
                s.title(),
                s.instructions(),
                s.durationSeconds(),
                s.content(),
                s.media(),
                groups);
    }

    /** Lines of overlapping places once, with an empty line where something was left out. */
    private static String pick(Source source, List<Lines> places) {
        Set<Integer> numbers = new TreeSet<>();
        for (var place : places)
            IntStream.rangeClosed(place.from(), Math.min(place.to(), source.lines().size()))
                    .forEach(numbers::add);
        var text = new StringBuilder();
        int previous = 0;
        for (int number : numbers) {
            if (previous > 0) text.append(number == previous + 1 ? "\n" : "\n\n");
            text.append(source.lines().get(number - 1));
            previous = number;
        }
        return text.toString();
    }

    private static TestKind kind(List<OutlinePart> parts) {
        if (parts.size() == 1) return TestKind.PART;
        long skills = parts.stream().map(p -> p.part().split("_", 2)[0]).distinct().count();
        return skills == 1 ? TestKind.SKILL : TestKind.FULL;
    }

    // Calls

    /** A few at a time, in the order asked. After a failure no new call starts. */
    private <T> List<T> parallel(TestImport row, ImportStep step, List<Callable<T>> calls) {
        var failed = new AtomicBoolean();
        var results = new ArrayList<T>();
        var done =
                new Object() {
                    int count;
                };
        try (var pool =
                Executors.newFixedThreadPool(PARALLEL_CALLS, Thread.ofVirtual().factory())) {
            List<Future<T>> futures =
                    calls.stream()
                            .map(call ->
                                    pool.submit(() -> {
                                        if (failed.get()) throw new Ended();
                                        try {
                                            T result = call.call();
                                            synchronized (done) {
                                                progress(row, step, ++done.count, calls.size());
                                            }
                                            return result;
                                        } catch (Exception e) {
                                            failed.set(true);
                                            throw e;
                                        }
                                    }))
                            .toList();
            RuntimeException first = null;
            for (var future : futures) {
                try {
                    results.add(future.get());
                } catch (ExecutionException e) {
                    // Skipped calls say Ended; the one that failed knows better.
                    if (first == null || first instanceof Ended)
                        first = (RuntimeException) e.getCause();
                } catch (InterruptedException e) {
                    pool.shutdownNow();
                    Thread.currentThread().interrupt();
                    throw new AiUnavailableException("INTERRUPTED");
                }
            }
            if (first != null) throw first;
        }
        return results;
    }

    /** Waits for a call that an earlier run of this job left behind. */
    private <T> T ask(
            TestImport row,
            String path,
            String detail,
            Object input,
            Class<T> type,
            Duration timeout) {
        var requestId = JobIds.stable("content.import:" + path + ":" + detail, row.getId());
        var end = Instant.now().plus(timeout);
        while (true) {
            try {
                return ai.post(
                                "/internal/v1/" + path,
                                requestId,
                                row.getRequestedBy(),
                                input,
                                type,
                                timeout)
                        .result();
            } catch (AiUnavailableException e) {
                if (!"OPERATION_IN_PROGRESS".equals(e.getMessage()) || Instant.now().isAfter(end))
                    throw e;
            }
            try {
                Thread.sleep(PAUSE);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new AiUnavailableException("INTERRUPTED");
            }
        }
    }

    private void progress(TestImport row, ImportStep step, int done, int total) {
        if (imports.progress(row.getId(), step, done, total, Instant.now()) == 0) throw new Ended();
    }
}
