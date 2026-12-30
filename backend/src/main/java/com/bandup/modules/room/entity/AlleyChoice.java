package com.bandup.modules.room.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.UUID;

/** How a learner wants to be seen in the alley. Who never chose has no row. */
@Entity
@Table(schema = "room", name = "alley_choice")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AlleyChoice {
    @Id private UUID userId;

    @Setter private boolean nameOnly;

    public AlleyChoice(UUID userId) {
        this.userId = userId;
    }
}
