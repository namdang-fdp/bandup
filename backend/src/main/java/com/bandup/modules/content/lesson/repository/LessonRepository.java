package com.bandup.modules.content.lesson.repository;

import com.bandup.modules.content.api.dto.ListeningSource;
import com.bandup.modules.content.lesson.entity.Lesson;
import com.bandup.modules.content.lesson.enumType.LessonStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LessonRepository extends JpaRepository<Lesson, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Lesson> findLockedById(UUID id);

    boolean existsByMediaObjectKey(String mediaObjectKey);

    boolean existsByIntakeItemId(UUID intakeItemId);

    List<Lesson> findByIntakeItemIdIn(Collection<UUID> intakeItemIds);

    /** Learners have what these pages show already. */
    List<Lesson> findByStatusAndSourceUrlIn(LessonStatus status, Collection<String> sourceUrls);

    /** Newest first. A null status matches everything. */
    @Query(
            """
            SELECT l FROM Lesson l
            WHERE (:status IS NULL OR l.status = :status)
            ORDER BY l.id DESC
            """)
    Page<Lesson> findManaged(LessonStatus status, Pageable page);

    @Query("SELECT l.id, l.updatedAt FROM Lesson l WHERE l.status = PUBLISHED")
    List<ListeningSource> findPublishedSources();

    Optional<Lesson> findByIdAndStatus(UUID id, LessonStatus status);

    List<Lesson> findByIdInAndStatusAndPosterObjectKeyNotNull(
            Collection<UUID> ids, LessonStatus status);

    /** Nothing else can change a lesson while it is drafting, so this is when drafting began. */
    @Query(
            "SELECT l.id FROM Lesson l WHERE l.transcriptStatus = DRAFTING AND l.updatedAt < :before")
    List<UUID> findIdsDraftingSince(Instant before);
}
