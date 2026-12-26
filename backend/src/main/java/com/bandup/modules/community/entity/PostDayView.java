package com.bandup.modules.community.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.LocalDate;
import java.util.UUID;

/** How many people opened an article on a day. */
@Entity
@Table(schema = "community", name = "post_day_view")
@IdClass(PostDayView.Key.class)
@Getter
public class PostDayView {
    public record Key(UUID postId, LocalDate day) {}

    @Id private UUID postId;
    @Id private LocalDate day;
    private int views;
}
