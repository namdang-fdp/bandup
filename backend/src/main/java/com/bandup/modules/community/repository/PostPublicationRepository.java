package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.PostPublication;
import com.bandup.modules.community.entity.PublishedPost;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public interface PostPublicationRepository extends JpaRepository<PostPublication, UUID> {
    /**
     * Newest first. Null filters match everything, and so does an empty word. Takes
     * SearchTextPolicy.WORDS words: HQL cannot walk through a list of them.
     */
    @Query(
            """
            SELECT p.id, p.slug, live.authorId, live.title, live.excerpt, live.coverImageId,
                   live.readingMinutes, live.publishedAt, live.updatedAt, p.featuredAt
            FROM PostPublication live JOIN Post p ON p.id = live.postId
            WHERE (:tagSlug IS NULL
                   OR EXISTS (SELECT 1 FROM PostTag pt JOIN Tag t ON t.id = pt.tagId
                              WHERE pt.postId = live.postId AND t.slug = :tagSlug))
              AND (:authorId IS NULL OR live.authorId = :authorId)
              AND (:featured IS NULL
                   OR (:featured = true AND p.featuredAt IS NOT NULL)
                   OR (:featured = false AND p.featuredAt IS NULL))
              AND LOCATE(:#{#words[0]}, live.searchText) > 0
              AND LOCATE(:#{#words[1]}, live.searchText) > 0
              AND LOCATE(:#{#words[2]}, live.searchText) > 0
              AND LOCATE(:#{#words[3]}, live.searchText) > 0
              AND LOCATE(:#{#words[4]}, live.searchText) > 0
              AND LOCATE(:#{#words[5]}, live.searchText) > 0
            ORDER BY live.publishedAt DESC, live.postId DESC
            """)
    Page<PublishedPost> findPublished(
            String tagSlug, UUID authorId, Boolean featured, List<String> words, Pageable page);

    @Query(
            """
            SELECT p.id, p.slug, live.authorId, live.title, live.excerpt, live.coverImageId,
                   live.readingMinutes, live.publishedAt, live.updatedAt, p.featuredAt
            FROM PostPublication live JOIN Post p ON p.id = live.postId
            WHERE live.postId IN :postIds
            """)
    List<PublishedPost> findPublished(Collection<UUID> postIds);

    @Query("SELECT live.postId FROM PostPublication live WHERE live.postId IN :postIds")
    Set<UUID> findPublic(Collection<UUID> postIds);

    /** In lower case. */
    @Query("SELECT live FROM PostPublication live WHERE LOWER(live.title) IN :titles")
    List<PostPublication> findByTitles(Collection<String> titles);

    /** Articles that share the most tags, then the newest. */
    @Query(
            """
            SELECT other.postId FROM PostTag other JOIN PostPublication live ON live.postId = other.postId
            WHERE other.postId <> :postId
              AND other.tagId IN (SELECT mine.tagId FROM PostTag mine WHERE mine.postId = :postId)
            GROUP BY other.postId, live.publishedAt
            ORDER BY count(*) DESC, live.publishedAt DESC
            """)
    List<UUID> findRelated(UUID postId, Limit limit);

    @Query(
            """
            SELECT count(live) > 0 FROM PostPublication live
            WHERE live.postId = :postId AND array_contains(live.imageIds, :imageId)
            """)
    boolean shows(UUID postId, UUID imageId);
}
