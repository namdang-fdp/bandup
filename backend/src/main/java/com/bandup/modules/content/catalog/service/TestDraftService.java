package com.bandup.modules.content.catalog.service;

import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.infrastructure.storage.ObjectStorage.StoredObject;
import com.bandup.modules.content.catalog.dto.request.CreateUploadRequest;
import com.bandup.modules.content.catalog.dto.request.ListManagedTestsRequest;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.ExamPartResponse;
import com.bandup.modules.content.catalog.dto.response.ManagedTestResponse;
import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.enumType.ExamCode;

import org.springframework.data.domain.Page;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.function.Supplier;

/**
 * Authors only reach their own tests: any other id answers NOT_FOUND. Callers check permissions,
 * and pass {@code limited} for an author who may keep only so many unpublished tests and files.
 */
public interface TestDraftService {
    /** Only administrators may manage users, and they have no limits. */
    static boolean limited(Principal actor) {
        return !actor.permissions().contains("user:manage");
    }

    /** What the exam consists of, in the order of the paper. */
    List<ExamPartResponse> parts(ExamCode examCode);

    /**
     * @param bulk whether the higher limit of a bulk token applies, which counts apart
     */
    UploadResponse createUpload(UUID actorId, boolean bulk, CreateUploadRequest request);

    TestDraftResponse create(UUID actorId, boolean limited, SaveTestRequest request);

    /**
     * Like {@link #create} for a test AI wrote: this is the only way to the source AI_GENERATED,
     * and no later save takes it away.
     *
     * @param recording already in its permanent place, and named by its key in the request. Null
     *     for tests without one. The caller keeps its row until the test has it, and deletes the
     *     object when it is never used
     */
    TestDraftResponse createGenerated(
            UUID actorId, boolean limited, SaveTestRequest request, StoredObject recording);

    /**
     * Like {@link #create} for one item of a package. Does nothing when the item already has a
     * test.
     */
    void createFromIntake(UUID actorId, boolean limited, UUID itemId, SaveTestRequest request);

    /**
     * What each item of a package is now: the published version, or else the newest. A new version
     * of a published test does not count before it is published itself. Items whose test was
     * deleted are left out.
     */
    Map<UUID, ExamTest> findByIntakeItems(Collection<UUID> itemIds);

    /**
     * The unpublished new version each author has of their own published test, by the id of the
     * published one. The newest, when they made several on the web.
     */
    Map<UUID, ExamTest> findNewVersions(Collection<ExamTest> published);

    /** The author's own test as {@link #toRequest}, and with the key. */
    SaveTestRequest getRequest(UUID actorId, UUID testId);

    /** A stored test in the shape of a request, for checks that work on both. */
    SaveTestRequest toRequest(UUID testId);

    /**
     * What would stop this test from being submitted, as "path CODE". Stores nothing, and copies no
     * file.
     *
     * @param itemIds the items of a package whose tests may lend their files, by id
     */
    List<String> check(SaveTestRequest request, Collection<UUID> itemIds);

    /** Does any test, or a published version of one, have this file? */
    boolean isUsed(String objectKey);

    /**
     * What a whole exam would refuse in this one part, as "path CODE". Missing audio is not a
     * problem yet.
     */
    List<String> problems(SaveTestRequest part);

    /** Replaces the whole draft, or throws TEST_CHANGED when {@code editVersion} is outdated. */
    TestDraftResponse replace(
            UUID actorId, boolean limited, UUID testId, int editVersion, SaveTestRequest request);

    /**
     * Gives the new version of the author's published test this content and sends it for review.
     * Makes that version when there is none. All of it happens or nothing does, and the published
     * version stays as it is. The request may name files of both versions.
     *
     * @param withdraw takes a version out of review; runs in the same transaction, as does
     * @param submit which sends it for review
     */
    void revise(
            UUID actorId,
            boolean limited,
            ExamTest published,
            SaveTestRequest request,
            Consumer<UUID> withdraw,
            Consumer<UUID> submit);

    /** Deletes a draft for good, with the files no other version uses. */
    void delete(UUID actorId, UUID testId);

    /**
     * Runs {@code change} while no other change of the same author runs, so counting their tests
     * and adding one cannot overlap. Call it outside a transaction: the change must commit first.
     */
    <T> T oneAtATime(UUID actorId, Supplier<T> change);

    /**
     * Throws TOO_MANY_DRAFTS when the author has no room for one more unfinished test. Only exact
     * inside {@link #oneAtATime}.
     */
    void requireRoom(UUID actorId);

    /**
     * Deletes stored files that no test and no snapshot uses any more. Call it after the change
     * that dropped them has committed. Never throws: a file left behind only costs space.
     */
    void deleteUnused(Collection<String> objectKeys);

    TestDraftResponse get(UUID actorId, UUID testId);

    Page<ManagedTestResponse> listMine(UUID actorId, ListManagedTestsRequest request);

    /** For reviewers: any test but a draft. */
    TestDraftResponse getSubmitted(UUID actorId, UUID testId);

    /** For reviewers: every test but drafts. */
    Page<ManagedTestResponse> listSubmitted(ListManagedTestsRequest request);
}
