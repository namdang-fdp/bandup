package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.PostDayView;
import com.bandup.modules.community.entity.PostView;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Who opened what today, as hashes, and how many it were on each day. */
public interface PostViewRepository extends JpaRepository<PostView, PostView.Key> {
    @Modifying
    @Query("INSERT INTO PostViewKey (day, secret) VALUES (:day, :secret) ON CONFLICT DO NOTHING")
    void insertKeyIfAbsent(LocalDate day, byte[] secret);

    @Query("SELECT k.secret FROM PostViewKey k WHERE k.day = :day")
    Optional<byte[]> findKey(LocalDate day);

    /** Takes the hashes of those days along. */
    @Modifying
    @Query("DELETE FROM PostViewKey k WHERE k.day < :day")
    int deleteKeysBefore(LocalDate day);

    /** Returns 0 when this viewer was counted today. */
    @Modifying
    @Query(
            """
            INSERT INTO PostView (postId, day, viewer) VALUES (:postId, :day, :viewer)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID postId, LocalDate day, String viewer);

    @Modifying
    @Query(
            """
            INSERT INTO PostDayView AS v (postId, day, views) VALUES (:postId, :day, 1)
            ON CONFLICT (postId, day) DO UPDATE SET views = v.views + 1
            """)
    void countDay(UUID postId, LocalDate day);

    @Modifying
    @Query("UPDATE Post p SET p.viewCount = p.viewCount + 1 WHERE p.id = :postId")
    void countTotal(UUID postId);

    @Query("SELECT v FROM PostDayView v WHERE v.postId = :postId AND v.day >= :from")
    List<PostDayView> findDays(UUID postId, LocalDate from);
}
