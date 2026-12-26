package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.PostTag;
import com.bandup.modules.community.entity.Tag;
import com.bandup.modules.community.entity.TagUse;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Tags and which public articles have them. */
public interface TagRepository extends JpaRepository<Tag, UUID> {
    /** All tags, the ones with the most public articles first. */
    @Query(
            """
            SELECT t.id, t.name, t.slug, (SELECT count(*) FROM PostTag pt WHERE pt.tagId = t.id)
            FROM Tag t
            ORDER BY 4 DESC, t.name
            """)
    List<TagUse> findUses();

    @Query("SELECT pt FROM PostTag pt WHERE pt.postId IN :postIds")
    List<PostTag> findByPosts(Collection<UUID> postIds);

    @Modifying
    @Query("DELETE FROM PostTag pt WHERE pt.postId = :postId")
    void clear(UUID postId);
}
