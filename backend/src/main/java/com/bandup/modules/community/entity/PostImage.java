package com.bandup.modules.community.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(schema = "community", name = "post_image")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PostImage {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID postId;
    private String objectKey;
    private int width;
    private int height;
    private long sizeBytes;
    @CreationTimestamp private Instant createdAt;

    public PostImage(UUID postId, String objectKey, int width, int height, long sizeBytes) {
        this.postId = postId;
        this.objectKey = objectKey;
        this.width = width;
        this.height = height;
        this.sizeBytes = sizeBytes;
    }
}
