package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.PostImage;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface PostImageRepository extends JpaRepository<PostImage, UUID> {
    List<PostImage> findByPostIdOrderById(UUID postId);

    List<PostImage> findByPostIdIn(Collection<UUID> postIds);

    long countByPostId(UUID postId);
}
