package com.bandup.modules.content.catalog.repository;

import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.TestSkill;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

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
              AND (:skill IS NULL
                   OR EXISTS (SELECT 1 FROM TestSection s WHERE s.test = t AND s.skill = :skill))
              AND LOCATE(LOWER(:title), LOWER(t.title)) > 0
            ORDER BY t.publishedAt DESC, t.id DESC
            """)
    Page<ExamTest> findPublished(
            ExamCode examCode, TestKind kind, Skill skill, String title, Pageable page);

    @Query(
            """
            SELECT DISTINCT s.test.id AS testId, s.skill AS skill FROM TestSection s
            WHERE s.test.id IN :testIds
            """)
    List<TestSkill> findSkills(Collection<UUID> testIds);
}
