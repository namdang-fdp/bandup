package com.bandup.modules.community.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.LocalDate;

/** The secret of one day. Deleting it makes the views of that day anonymous for good. */
@Entity
@Table(schema = "community", name = "post_view_key")
@Getter
public class PostViewKey {
    @Id private LocalDate day;
    private byte[] secret;
}
