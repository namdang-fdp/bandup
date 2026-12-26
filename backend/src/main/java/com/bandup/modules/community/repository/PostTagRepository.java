package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.PostTag;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PostTagRepository extends JpaRepository<PostTag, PostTag.Key> {}
