package com.bandup.modules.content.catalog.repository;

import com.bandup.modules.content.api.dto.ListeningSource;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.PartSection;
import com.bandup.modules.content.catalog.entity.PartTest;
import com.bandup.modules.content.catalog.entity.PartType;
import com.bandup.modules.content.catalog.entity.SharedQuestions;
import com.bandup.modules.content.catalog.entity.TestPrint;
import com.bandup.modules.content.catalog.entity.TestSkill;
import com.bandup.modules.content.catalog.entity.TestVersion;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestDifficulty;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.catalog.enumType.TestTopic;
import com.bandup.modules.content.review.entity.TestReview;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

public interface ExamTestRepository extends JpaRepository<ExamTest, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ExamTest> findLockedById(UUID id);

    /** Null filters match everything, and so does an empty title. LOCATE has no wildcards. */
    @Query(
            """
            SELECT t FROM ExamTest t
            WHERE t.status = PUBLISHED
              AND (:examCode IS NULL OR t.examCode = :examCode)
              AND (:kind IS NULL OR t.kind = :kind)
              AND (:topic IS NULL OR t.topic = :topic)
              AND (:difficulty IS NULL OR t.difficulty = :difficulty)
              AND (:skill IS NULL
                   OR EXISTS (SELECT 1 FROM TestSection s WHERE s.test = t AND s.skill = :skill))
              AND LOCATE(LOWER(:title), LOWER(t.title)) > 0
            ORDER BY t.publishedAt DESC, t.id DESC
            """)
    Page<ExamTest> findPublished(
            ExamCode examCode,
            TestKind kind,
            Skill skill,
            TestTopic topic,
            TestDifficulty difficulty,
            String title,
            Pageable page);

    @Query("SELECT t.derivedFromTestId FROM ExamTest t WHERE t.id = :id")
    Optional<UUID> findDerivedFrom(UUID id);

    @Query(
            """
            SELECT t.id FROM ExamTest t
            WHERE t.derivedFromTestId = :id AND t.status IN (PUBLISHED, ARCHIVED)
            ORDER BY t.id
            """)
    List<UUID> findVisibleVersions(UUID id);

    @Query(
            """
            SELECT t FROM ExamTest t
            WHERE t.status = PUBLISHED
              AND t.examCode = :examCode
              AND EXISTS (SELECT 1 FROM TestSection s WHERE s.test = t AND s.partCode = :partCode)
              AND LOCATE(LOWER(:title), LOWER(t.title)) > 0
            ORDER BY t.publishedAt DESC, t.id DESC
            """)
    List<ExamTest> findWithPart(ExamCode examCode, String partCode, String title, Pageable page);

    @Query(
            """
            SELECT t.id, t.publishedAt FROM ExamTest t
            WHERE t.status = PUBLISHED
              AND EXISTS (SELECT 1 FROM TestSection s WHERE s.test = t AND s.skill = LISTENING)
            """)
    List<ListeningSource> findListeningSources();

    @Query(
            """
            SELECT t.id, t.title, t.publishedAt, t.printsVersion FROM ExamTest t
            WHERE t.status = PUBLISHED AND t.examCode = :examCode
            ORDER BY t.publishedAt DESC, t.id DESC
            """)
    List<PartTest> findPartTests(ExamCode examCode, Limit limit);

    /** Without the content column: passages are long. Speaking has a room of its own. */
    @Query(
            """
            SELECT s.test.id, s.id, s.skill, s.partCode, s.title, s.topic, s.durationSeconds
            FROM TestSection s
            WHERE s.test.id IN :testIds AND s.skill <> SPEAKING
            ORDER BY s.orderIndex
            """)
    List<PartSection> findPartSections(Collection<UUID> testIds);

    @Query(
            """
            SELECT s.test.id, s.id, s.skill, s.partCode, s.title, s.topic, s.durationSeconds
            FROM TestSection s
            WHERE s.test.id IN :testIds AND s.skill = SPEAKING
            ORDER BY s.orderIndex
            """)
    List<PartSection> findSpeakingSections(Collection<UUID> testIds);

    @Query(
            """
            SELECT DISTINCT g.section.id, g.questionType FROM QuestionGroup g
            WHERE g.section.test.id IN :testIds
            """)
    List<PartType> findPartTypes(Collection<UUID> testIds);

    /** Of every published test of the exam whose prints count. */
    @Query(
            """
            SELECT t.id, p FROM ExamTest t
            JOIN t.prints p
            WHERE t.status = PUBLISHED AND t.examCode = :examCode AND t.printsVersion > 0
            """)
    List<TestPrint> findPrints(ExamCode examCode);

    @Query(
            """
            SELECT t.id, t.derivedFromTestId, t.title, t.status, t.publishedAt FROM ExamTest t
            WHERE t.status IN (PUBLISHED, ARCHIVED)
            ORDER BY t.publishedAt
            """)
    List<TestVersion> findVersions();

    boolean existsByIntakeItemId(UUID itemId);

    /** Oldest first: ids are UUIDv7. */
    List<ExamTest> findByIntakeItemIdInOrderById(Collection<UUID> itemIds);

    /** Oldest first. */
    List<ExamTest> findByDerivedFromTestIdInAndStatusInOrderById(
            Collection<UUID> testIds, Collection<TestStatus> statuses);

    /**
     * Published tests with any of these prints, the one with most of them first.
     *
     * @param exceptItems tests made from these items of a package do not count
     */
    @Query(
            """
            SELECT t.id, t.title, COUNT(p) FROM ExamTest t
            JOIN t.prints p
            WHERE t.status = PUBLISHED AND p IN :prints
              AND (t.intakeItemId IS NULL OR t.intakeItemId NOT IN :exceptItems)
            GROUP BY t.id, t.title
            ORDER BY COUNT(p) DESC, t.id
            """)
    List<SharedQuestions> findSharing(
            Collection<UUID> prints, Collection<UUID> exceptItems, Limit limit);

    /**
     * The same among what one person has not published yet.
     *
     * @param exceptItems tests made from these items of a package do not count
     */
    @Query(
            """
            SELECT t.id, t.title, COUNT(p) FROM ExamTest t
            JOIN t.prints p
            WHERE t.createdBy = :ownerId AND t.status IN (DRAFT, IN_REVIEW) AND p IN :prints
              AND (t.intakeItemId IS NULL OR t.intakeItemId NOT IN :exceptItems)
            GROUP BY t.id, t.title
            ORDER BY COUNT(p) DESC, t.id
            """)
    List<SharedQuestions> findOwnSharing(
            Collection<UUID> prints, UUID ownerId, Collection<UUID> exceptItems, Limit limit);

    @Query(
            """
            SELECT t.id FROM ExamTest t
            WHERE t.status <> ARCHIVED AND t.printsVersion < :version
            ORDER BY t.id
            """)
    List<UUID> findUnprinted(int version, Limit limit);

    long countByCreatedByAndStatusIn(UUID createdBy, Collection<TestStatus> statuses);

    /** Bytes of all files in these tests. Versions share files, and a shared one counts once. */
    @Query(
            """
            SELECT COALESCE(SUM(f.size), 0)
            FROM (SELECT DISTINCT m.objectKey AS objectKey, m.sizeBytes AS size
                  FROM TestSection s
                  LEFT JOIN s.groups g
                  LEFT JOIN g.questions q
                  JOIN MediaAsset m ON m.section = s OR m.group = g OR m.question = q
                  WHERE s.test.createdBy = :createdBy AND s.test.status IN :statuses) f
            """)
    long mediaSize(UUID createdBy, Collection<TestStatus> statuses);

    /** All tests of one author, or without an author everything that is no longer a draft. */
    @Query(
            """
            SELECT t FROM ExamTest t
            WHERE (t.createdBy = :createdBy OR (:createdBy IS NULL AND t.status <> DRAFT))
              AND (:status IS NULL OR t.status = :status)
              AND (:examCode IS NULL OR t.examCode = :examCode)
              AND LOCATE(LOWER(:title), LOWER(t.title)) > 0
            ORDER BY t.id DESC
            """)
    Page<ExamTest> findManaged(
            UUID createdBy, TestStatus status, ExamCode examCode, String title, Pageable page);

    @Query(
            """
            SELECT DISTINCT s.test.id AS testId, s.skill AS skill FROM TestSection s
            WHERE s.test.id IN :testIds
            """)
    List<TestSkill> findSkills(Collection<UUID> testIds);

    /** Skills by test id, in the order of the paper. A test without parts is left out. */
    default Map<UUID, List<Skill>> skillsOf(Collection<UUID> testIds) {
        return findSkills(testIds).stream()
                .sorted(Comparator.comparing(TestSkill::skill))
                .collect(
                        Collectors.groupingBy(
                                TestSkill::testId,
                                Collectors.mapping(TestSkill::skill, Collectors.toList())));
    }

    /** The newest review step of each test, if it has one. Ids are UUIDv7, so they sort by time. */
    @Query(
            """
            SELECT r FROM TestReview r
            WHERE r.testId IN :testIds
              AND NOT EXISTS (SELECT 1 FROM TestReview newer
                              WHERE newer.testId = r.testId AND newer.id > r.id)
            """)
    List<TestReview> findLastReviews(Collection<UUID> testIds);
}
