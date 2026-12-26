package com.bandup.modules.community.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.UUID;

/** A tag of a public article. */
@Entity
@Table(schema = "community", name = "post_tag")
@IdClass(PostTag.Key.class)
@Getter
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PostTag {
    public record Key(UUID postId, UUID tagId) {}

    @Id private UUID postId;
    @Id private UUID tagId;
}
