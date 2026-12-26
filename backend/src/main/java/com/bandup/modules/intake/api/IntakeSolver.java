package com.bandup.modules.intake.api;

import com.bandup.modules.intake.api.dto.IntakeCost;
import com.bandup.modules.intake.api.dto.IntakeSolution;

import java.util.Collection;
import java.util.UUID;

/**
 * Has AI solve items again without seeing their key. A module offers it for a type whose content
 * has one. It only finds doubts: a person decides.
 */
public interface IntakeSolver {
    /** The one of the {@link IntakeHandler}. */
    String type();

    /** Free, and nothing starts. */
    IntakeCost cost(UUID actorId, Collection<UUID> itemIds);

    /** Refuses when AI is off, its money is spent, or the actor has other AI work running. */
    void requireReady(UUID actorId);

    /** Takes the place of the actor's one piece of AI work. Call it where the action is stored. */
    void start(UUID actorId, UUID actionId);

    /**
     * May take minutes, so open no transaction. Asking again within one action is paid once. An
     * exception means that trying later may help.
     */
    IntakeSolution solve(UUID actorId, UUID actionId, UUID itemId);

    /** Gives the place back. Call it where the action ends. */
    void end(UUID actionId);
}
