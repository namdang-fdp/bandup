package com.bandup.modules.content.catalog.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.ObjectStorage.StoredObject;
import com.bandup.infrastructure.storage.UploadPolicy;
import com.bandup.modules.content.catalog.dto.request.CreateUploadRequest;
import com.bandup.modules.content.catalog.dto.request.ListManagedTestsRequest;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.ExamPartResponse;
import com.bandup.modules.content.catalog.dto.response.ManagedTestResponse;
import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.MediaAsset;
import com.bandup.modules.content.catalog.entity.TestSection;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.catalog.exception.CatalogError;
import com.bandup.modules.content.catalog.mapper.TestMapper;
import com.bandup.modules.content.catalog.policy.ExamPolicy;
import com.bandup.modules.content.catalog.policy.QuestionPrintPolicy;
import com.bandup.modules.content.catalog.repository.ExamTestRepository;
import com.bandup.modules.content.catalog.repository.MediaAssetRepository;
import com.bandup.modules.content.catalog.repository.TestSnapshotRepository;
import com.bandup.modules.content.catalog.service.ExamSealService;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.review.entity.TestReview;
import com.bandup.modules.identity.api.IdentityApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.BiFunction;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestDraftServiceImpl implements TestDraftService {
    private static final int MEGABYTE = 1 << 20;
    private static final Map<MediaKind, UploadPolicy> UPLOADS =
            Map.of(
                    MediaKind.AUDIO,
                    new UploadPolicy(
                            "content-audio", Set.of("audio/mpeg", "audio/mp4"), 50 * MEGABYTE),
                    MediaKind.IMAGE,
                    new UploadPolicy(
                            "content-image",
                            Set.of("image/png", "image/jpeg", "image/webp"),
                            5 * MEGABYTE),
                    MediaKind.COVER,
                    new UploadPolicy(
                            "content-cover",
                            Set.of("image/png", "image/jpeg", "image/webp"),
                            5 * MEGABYTE));
    private static final RateLimit UPLOAD_LIMIT = new RateLimit("content-upload", 20, 30);
    private static final RateLimit BULK_UPLOAD_LIMIT =
            new RateLimit("content-bulk-upload", 100, 1000);
    private static final int MAX_UNFINISHED = 100;
    private static final Set<TestStatus> UNFINISHED =
            Set.of(TestStatus.DRAFT, TestStatus.IN_REVIEW);
    private static final long MAX_TEST_SIZE = 200L * MEGABYTE;
    private static final long MAX_UNFINISHED_SIZE = 2048L * MEGABYTE;
    private static final Duration READ_TTL = Duration.ofHours(1);

    /** One uploaded file; a request may use it in several places. */
    private record Upload(MediaKind kind, String key) {}

    ExamTestRepository tests;
    ExamSealService seals;
    MediaAssetRepository media;
    TestSnapshotRepository snapshots;
    ObjectStorage storage;
    RateLimiter limiter;
    IdentityApi identity;
    List<ExamPolicy> policies;
    TestMapper mapper;
    TransactionTemplate transaction;

    // shortcut: the locks live in this process, use a database lock before running a second backend
    // instance. Authors share 256 of them, so a stranger may rarely wait a moment.
    ReentrantLock[] locks =
            Stream.generate(ReentrantLock::new).limit(256).toArray(ReentrantLock[]::new);

    @Override
    public List<ExamPartResponse> parts(ExamCode examCode) {
        return ExamPolicy.of(policies, examCode).parts();
    }

    @Override
    public UploadResponse createUpload(UUID actorId, boolean bulk, CreateUploadRequest request) {
        limiter.check(bulk ? BULK_UPLOAD_LIMIT : UPLOAD_LIMIT, actorId);
        return mapper.toResponse(
                storage.presignUpload(UPLOADS.get(request.kind()), actorId, request.contentType()));
    }

    @Override
    @Transactional(readOnly = true)
    public TestDraftResponse get(UUID actorId, UUID testId) {
        var test = own(tests.findById(testId), actorId);
        seals.checkUntilSpoken(actorId, testId);
        return response(test);
    }

    @Override
    @Transactional(readOnly = true)
    public TestDraftResponse getSubmitted(UUID actorId, UUID testId) {
        var test =
                tests.findById(testId)
                        .filter(found -> found.getStatus() != TestStatus.DRAFT)
                        .orElseThrow(TestDraftServiceImpl::notFound);
        seals.checkUntilSpoken(actorId, testId);
        return response(test);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ManagedTestResponse> listMine(UUID actorId, ListManagedTestsRequest request) {
        return list(actorId, request);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ManagedTestResponse> listSubmitted(ListManagedTestsRequest request) {
        return list(null, request);
    }

    private Page<ManagedTestResponse> list(UUID createdBy, ListManagedTestsRequest request) {
        var found =
                tests.findManaged(
                        createdBy,
                        request.status(),
                        request.examCode(),
                        request.title(),
                        PageRequest.of(request.page(), request.size()));
        var ids = found.map(ExamTest::getId).getContent();
        var skills = tests.skillsOf(ids);
        var covers = media.coversOf(ids);
        var names = identity.displayNames(found.map(ExamTest::getCreatedBy).toSet());
        var reviews =
                tests.findLastReviews(ids).stream()
                        .collect(Collectors.toMap(TestReview::getTestId, mapper::toLastReview));
        return found.map(test ->
                mapper.toManaged(
                        test,
                        skills.getOrDefault(test.getId(), List.of()),
                        names.get(test.getCreatedBy()),
                        reviews.get(test.getId()),
                        covers.containsKey(test.getId())
                                ? storage.presignRead(covers.get(test.getId()), READ_TTL)
                                : null));
    }

    @Override
    public TestDraftResponse create(UUID actorId, boolean limited, SaveTestRequest request) {
        return create(actorId, limited, request, new ExamTest(), Map.of());
    }

    @Override
    public TestDraftResponse createGenerated(
            UUID actorId, boolean limited, SaveTestRequest request, StoredObject recording) {
        var test = new ExamTest();
        test.setSourceType(SourceType.AI_GENERATED);
        Map<Upload, StoredObject> ready =
                recording == null
                        ? Map.of()
                        : Map.of(new Upload(MediaKind.AUDIO, recording.key()), recording);
        return create(actorId, limited, request, test, ready);
    }

    @Override
    public void createFromIntake(
            UUID actorId, boolean limited, UUID itemId, SaveTestRequest request) {
        oneAtATime(
                actorId,
                () -> {
                    if (tests.existsByIntakeItemId(itemId)) return null;
                    var test = new ExamTest();
                    test.setIntakeItemId(itemId);
                    return create(actorId, limited, request, test, Map.of());
                });
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, ExamTest> findByIntakeItems(Collection<UUID> itemIds) {
        return tests.findByIntakeItemIdInOrderById(itemIds).stream()
                .filter(test -> test.isVisible() || test.getDerivedFromTestId() == null)
                .collect(
                        Collectors.toMap(
                                ExamTest::getIntakeItemId,
                                Function.identity(),
                                (older, newer) ->
                                        older.getStatus() == TestStatus.PUBLISHED ? older : newer));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, ExamTest> findNewVersions(Collection<ExamTest> published) {
        Map<UUID, UUID> authors =
                published.stream()
                        .collect(Collectors.toMap(ExamTest::getId, ExamTest::getCreatedBy));
        if (authors.isEmpty()) return Map.of();
        return tests
                .findByDerivedFromTestIdInAndStatusInOrderById(authors.keySet(), UNFINISHED)
                .stream()
                .filter(next ->
                        next.getCreatedBy().equals(authors.get(next.getDerivedFromTestId())))
                .collect(
                        Collectors.toMap(
                                ExamTest::getDerivedFromTestId,
                                Function.identity(),
                                (older, newer) -> newer));
    }

    @Override
    @Transactional(readOnly = true)
    public SaveTestRequest toRequest(UUID testId) {
        return tests.findById(testId)
                .map(mapper::toRequest)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    @Override
    @Transactional(readOnly = true)
    public SaveTestRequest getRequest(UUID actorId, UUID testId) {
        var test = own(tests.findById(testId), actorId);
        seals.checkUntilSpoken(actorId, testId);
        return mapper.toRequest(test);
    }

    @Override
    @Transactional(readOnly = true)
    public List<String> check(SaveTestRequest request, Collection<UUID> itemIds) {
        requireCovers(request);
        if (request.sourceType() == SourceType.AI_GENERATED) throw invalid();
        // Whether the files are really there shows when they are copied.
        Map<Upload, StoredObject> files =
                media(request)
                        .filter(m -> m.uploadKey() != null)
                        .map(m -> new Upload(m.kind(), m.uploadKey()))
                        .distinct()
                        .collect(
                                Collectors.toMap(
                                        Function.identity(),
                                        u -> new StoredObject(u.key(), "", 0)));
        Map<UUID, MediaAsset> kept =
                media(request).allMatch(m -> m.id() == null)
                        ? Map.of()
                        : tests.findByIntakeItemIdInOrderById(itemIds).stream()
                                .flatMap(TestDraftServiceImpl::media)
                                .collect(Collectors.toMap(MediaAsset::getId, Function.identity()));
        return ExamPolicy.of(policies, request.examCode())
                .validate(unsaved(request, kept, files))
                .stream()
                .map(problem -> problem.path() + " " + problem.code())
                .toList();
    }

    private ExamTest unsaved(
            SaveTestRequest request, Map<UUID, MediaAsset> kept, Map<Upload, StoredObject> files) {
        var test = new ExamTest();
        mapper.update(test, request);
        test.replaceSections(
                request.sections().stream().map(s -> section(s, kept, files)).toList());
        return test;
    }

    @Override
    public List<String> problems(SaveTestRequest part) {
        var test = unsaved(part, Map.of(), Map.of());
        // The rules of part practice are weaker, so take those of a paper without its other parts.
        test.setKind(TestKind.FULL);
        return ExamPolicy.of(policies, part.examCode()).validate(test).stream()
                .filter(problem -> problem.path().startsWith("sections["))
                .filter(problem -> !problem.code().equals("AUDIO_MISSING"))
                .map(problem -> problem.path() + " " + problem.code())
                .toList();
    }

    private TestDraftResponse create(
            UUID actorId,
            boolean limited,
            SaveTestRequest request,
            ExamTest test,
            Map<Upload, StoredObject> ready) {
        return oneAtATime(
                actorId,
                () -> {
                    if (limited) requireRoom(actorId);
                    return save(
                            actorId,
                            limited,
                            request,
                            ready,
                            () -> {
                                test.setCreatedBy(actorId);
                                return test;
                            });
                });
    }

    @Override
    public TestDraftResponse replace(
            UUID actorId, boolean limited, UUID testId, int editVersion, SaveTestRequest request) {
        // One at a time, or parallel saves would each copy up to 200 MB before one of them wins.
        return oneAtATime(
                actorId,
                () -> {
                    // Refuse before copying files; the check that counts runs under the row lock.
                    requireVersion(own(tests.findById(testId), actorId), editVersion);
                    return save(
                            actorId,
                            limited,
                            request,
                            Map.of(),
                            () -> {
                                var test = own(tests.findLockedById(testId), actorId);
                                requireVersion(test, editVersion);
                                test.setEditVersion(editVersion + 1);
                                return test;
                            });
                });
    }

    @Override
    public void revise(
            UUID actorId,
            boolean limited,
            ExamTest published,
            SaveTestRequest request,
            Consumer<UUID> withdraw,
            Consumer<UUID> submit) {
        oneAtATime(
                actorId,
                () -> {
                    var known = findNewVersions(List.of(published)).get(published.getId());
                    if (known == null && limited) requireRoom(actorId);
                    return storing(
                            actorId,
                            limited,
                            request,
                            Map.of(),
                            (stored, replaced) -> {
                                // The new version is locked before the old one, as in publishing.
                                var next = known == null ? null : reopen(actorId, known, withdraw);
                                var original =
                                        own(tests.findLockedById(published.getId()), actorId);
                                if (original.getStatus() != TestStatus.PUBLISHED)
                                    throw new ApiException(CatalogError.TEST_NOT_EDITABLE, null);
                                if (next == null) next = original.next(actorId);
                                next.setEditVersion(next.getEditVersion() + 1);
                                replaced.addAll(rewrite(next, request, stored, media(original)));
                                // A new version has nothing of its own to carry them from.
                                keepTopics(original.getSections(), next.getSections());
                                settleBook(next, request, original);
                                submit.accept(next.getId());
                                return next.getId();
                            });
                });
    }

    private ExamTest reopen(UUID actorId, ExamTest known, Consumer<UUID> withdraw) {
        var next = own(tests.findLockedById(known.getId()), actorId);
        if (next.getStatus() == TestStatus.IN_REVIEW) withdraw.accept(next.getId());
        return requireDraft(next);
    }

    @Override
    public void delete(UUID actorId, UUID testId) {
        Set<String> files =
                transaction.execute(status -> {
                    var test = requireDraft(own(tests.findLockedById(testId), actorId));
                    Set<String> keys =
                            media(test).map(MediaAsset::getObjectKey).collect(Collectors.toSet());
                    // The database deletes the snapshots together with the test.
                    keys.addAll(snapshots.findObjectKeys(testId));
                    tests.delete(test);
                    return keys;
                });
        deleteUnused(files);
    }

    @Override
    public <T> T oneAtATime(UUID actorId, Supplier<T> change) {
        var lock = locks[Math.floorMod(actorId.hashCode(), locks.length)];
        lock.lock();
        try {
            return change.get();
        } finally {
            lock.unlock();
        }
    }

    @Override
    public void requireRoom(UUID actorId) {
        if (tests.countByCreatedByAndStatusIn(actorId, UNFINISHED) >= MAX_UNFINISHED)
            throw new ApiException(CatalogError.TOO_MANY_DRAFTS, null);
    }

    private void requireMediaRoom(UUID actorId) {
        if (tests.mediaSize(actorId, UNFINISHED) > MAX_UNFINISHED_SIZE)
            throw new ApiException(CatalogError.DRAFTS_TOO_LARGE, null);
    }

    /**
     * @param ready files that need no copy. They stay when saving fails
     */
    private TestDraftResponse save(
            UUID actorId,
            boolean limited,
            SaveTestRequest request,
            Map<Upload, StoredObject> ready,
            Supplier<ExamTest> target) {
        return storing(
                actorId,
                limited,
                request,
                ready,
                (stored, replaced) -> {
                    var test = target.get();
                    replaced.addAll(rewrite(test, request, stored, Stream.empty()));
                    return response(test);
                });
    }

    /**
     * Copies the new files, runs {@code change} in a transaction and deletes what is not used.
     *
     * @param change gets the new files, and a set for the keys it no longer uses
     */
    private <T> T storing(
            UUID actorId,
            boolean limited,
            SaveTestRequest request,
            Map<Upload, StoredObject> ready,
            BiFunction<Map<Upload, StoredObject>, Set<String>, T> change) {
        requireCovers(request);
        Map<Upload, StoredObject> stored = new HashMap<>(ready);
        Set<String> replaced = new HashSet<>();
        T saved;
        try {
            // Outside the transaction: copying a file can take seconds.
            media(request)
                    .filter(m -> m.uploadKey() != null)
                    .map(m -> new Upload(m.kind(), m.uploadKey()))
                    .distinct()
                    .filter(u -> !ready.containsKey(u))
                    .forEach(u ->
                            stored.put(
                                    u, storage.promote(UPLOADS.get(u.kind()), actorId, u.key())));
            saved =
                    transaction.execute(status -> {
                        var changed = change.apply(stored, replaced);
                        // Without a new file nothing grows. A revision may start above the limit,
                        // and its author must still be able to edit it.
                        if (limited && !stored.isEmpty()) requireMediaRoom(actorId);
                        return changed;
                    });
        } catch (RuntimeException e) {
            stored.keySet().removeAll(ready.keySet());
            deleteUnused(stored.values().stream().map(StoredObject::key).toList());
            throw e;
        }
        deleteUnused(replaced);
        return saved;
    }

    /**
     * Returns the object keys the test no longer uses.
     *
     * @param lent files of another version the request may name too
     */
    private Set<String> rewrite(
            ExamTest test,
            SaveTestRequest request,
            Map<Upload, StoredObject> stored,
            Stream<MediaAsset> lent) {
        var current = media(test).toList();
        Map<UUID, MediaAsset> known =
                Stream.concat(current.stream(), lent)
                        .collect(Collectors.toMap(MediaAsset::getId, Function.identity()));
        var sections = request.sections().stream().map(s -> section(s, known, stored)).toList();
        keepTopics(test.getSections(), sections);
        String book = test.getBook();
        Integer bookTest = test.getBookTest();
        boolean generated = test.isAiGenerated();
        // Nobody else may say that AI wrote a test, and nobody can hide it.
        if (!generated && request.sourceType() == SourceType.AI_GENERATED) throw invalid();
        mapper.update(test, request);
        settleBook(test, request, book, bookTest);
        if (generated) test.setSourceType(SourceType.AI_GENERATED);
        test.replaceSections(List.of());
        tests.saveAndFlush(test);
        test.replaceSections(sections);
        // For the author, who is told when they send the same questions again.
        test.setPrints(QuestionPrintPolicy.prints(test), QuestionPrintPolicy.VERSION);
        requireSize(test);
        tests.flush();
        Set<String> dropped =
                current.stream().map(MediaAsset::getObjectKey).collect(Collectors.toSet());
        media(test).map(MediaAsset::getObjectKey).forEach(dropped::remove);
        return dropped;
    }

    /** A request need not carry topics, and saving rebuilds the parts. */
    private static void keepTopics(List<TestSection> before, List<TestSection> after) {
        for (var section : after.stream().filter(part -> part.getTopic() == null).toList())
            before.stream()
                    .filter(old -> old.getPartCode().equals(section.getPartCode()))
                    .findFirst()
                    .ifPresent(old -> section.setTopic(old.getTopic()));
    }

    private static void settleBook(ExamTest test, SaveTestRequest request, ExamTest before) {
        settleBook(test, request, before.getBook(), before.getBookTest());
    }

    /** A sender that says nothing about the book keeps it; "" takes the test out of it. */
    private static void settleBook(
            ExamTest test, SaveTestRequest request, String book, Integer bookTest) {
        if (request.book() == null) {
            if (test.getBook() == null) test.setBook(book);
            if (test.getBookTest() == null) test.setBookTest(bookTest);
        } else if (request.book().isEmpty()) {
            test.setBook(null);
            test.setBookTest(null);
        }
    }

    private TestSection section(
            SaveTestRequest.Section source,
            Map<UUID, MediaAsset> current,
            Map<Upload, StoredObject> stored) {
        Function<SaveTestRequest.Media, MediaAsset> asset = m -> asset(m, current, stored);
        var section = mapper.toEntity(source);
        section.setSkill(Skill.valueOf(source.partCode().split("_", 2)[0]));
        source.media().stream().map(asset).forEach(section::addMedia);
        for (var g : source.groups()) {
            var group = mapper.toEntity(g);
            g.media().stream().map(asset).forEach(group::addMedia);
            for (var q : g.questions()) {
                var question = mapper.toEntity(q);
                question.setPoints(points(g, q));
                q.media().stream().map(asset).forEach(question::addMedia);
                group.addQuestion(question);
            }
            section.addGroup(group);
        }
        return section;
    }

    /** In the scale of the column, so a saved test reads the same as a stored one. */
    private static BigDecimal points(
            SaveTestRequest.Group group, SaveTestRequest.Question question) {
        int points = group.questionType().pointsFor(question.answers().size());
        return BigDecimal.valueOf(points).setScale(2);
    }

    private static MediaAsset asset(
            SaveTestRequest.Media source,
            Map<UUID, MediaAsset> current,
            Map<Upload, StoredObject> stored) {
        if ((source.id() == null) == (source.uploadKey() == null)) throw invalid();
        if (source.uploadKey() != null) {
            var object = stored.get(new Upload(source.kind(), source.uploadKey()));
            return new MediaAsset(source.kind(), object.key(), object.contentType(), object.size());
        }
        var kept = current.get(source.id());
        if (kept == null || kept.getKind() != source.kind()) throw invalid();
        return kept.copy();
    }

    /** Versions and snapshots share files, so an object goes only with its last row. */
    @Override
    public void deleteUnused(Collection<String> keys) {
        for (String key : keys) {
            try {
                if (!isUsed(key)) storage.delete(key);
            } catch (RuntimeException e) {
                // The save already succeeded or failed on its own; an orphan only costs space.
                log.warn("Could not delete an unused media object: {}", e.getClass().getName());
            }
        }
    }

    @Override
    public boolean isUsed(String objectKey) {
        return media.existsByObjectKey(objectKey) || snapshots.existsByObjectKey(objectKey);
    }

    private TestDraftResponse response(ExamTest test) {
        var problems = ExamPolicy.of(policies, test.getExamCode()).validate(test);
        var author = test.getCreatedBy();
        String name = identity.displayNames(List.of(author)).get(author);
        return mapper.toDraft(test, name, problems, key -> storage.presignRead(key, READ_TTL));
    }

    private static void requireSize(ExamTest test) {
        // A file used in several places is stored once.
        Map<String, Long> sizes =
                media(test)
                        .collect(
                                Collectors.toMap(
                                        MediaAsset::getObjectKey,
                                        MediaAsset::getSizeBytes,
                                        (a, b) -> a));
        if (sizes.values().stream().mapToLong(Long::longValue).sum() > MAX_TEST_SIZE)
            throw new ApiException(CatalogError.TEST_TOO_LARGE, null);
    }

    /** Lists show one picture for each part, so nothing else may bring one. */
    private static void requireCovers(SaveTestRequest request) {
        long covers = media(request).filter(m -> m.kind() == MediaKind.COVER).count();
        var bySection =
                request.sections().stream()
                        .map(s ->
                                s.media().stream().filter(m -> m.kind() == MediaKind.COVER).count())
                        .toList();
        if (bySection.stream().anyMatch(count -> count > 1)
                || bySection.stream().mapToLong(Long::longValue).sum() < covers) throw invalid();
    }

    /** Someone else's test looks like one that does not exist. */
    private static ExamTest own(Optional<ExamTest> test, UUID actorId) {
        return test.filter(t -> t.getCreatedBy().equals(actorId))
                .orElseThrow(TestDraftServiceImpl::notFound);
    }

    private static ExamTest requireDraft(ExamTest test) {
        if (test.getStatus() != TestStatus.DRAFT)
            throw new ApiException(CatalogError.TEST_NOT_EDITABLE, null);
        return test;
    }

    private static void requireVersion(ExamTest test, int editVersion) {
        if (requireDraft(test).getEditVersion() != editVersion)
            throw new ApiException(CatalogError.TEST_CHANGED, null);
    }

    private static Stream<SaveTestRequest.Media> media(SaveTestRequest request) {
        return request.sections().stream()
                .flatMap(s ->
                        Stream.concat(
                                s.media().stream(),
                                s.groups().stream()
                                        .flatMap(g ->
                                                Stream.concat(
                                                        g.media().stream(),
                                                        g.questions().stream()
                                                                .flatMap(q ->
                                                                        q.media().stream())))));
    }

    private static Stream<MediaAsset> media(ExamTest test) {
        return test.getSections().stream()
                .flatMap(s ->
                        Stream.concat(
                                s.getMedia().stream(),
                                s.getGroups().stream()
                                        .flatMap(g ->
                                                Stream.concat(
                                                        g.getMedia().stream(),
                                                        g.getQuestions().stream()
                                                                .flatMap(q ->
                                                                        q.getMedia().stream())))));
    }

    private static ApiException invalid() {
        return new ApiException(CommonError.INVALID_REQUEST, null);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
