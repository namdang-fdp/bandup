package com.bandup.modules.community.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.LocalDate;
import java.util.UUID;

/** Someone opened an article on a day. Who it was cannot be read from here. */
@Entity
@Table(schema = "community", name = "post_view")
@IdClass(PostView.Key.class)
@Getter
public class PostView {
    public record Key(UUID postId, LocalDate day, String viewer) {}

    @Id private UUID postId;
    @Id private LocalDate day;
    @Id private String viewer;
}
