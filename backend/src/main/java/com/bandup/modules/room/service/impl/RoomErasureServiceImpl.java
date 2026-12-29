package com.bandup.modules.room.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.anonymise;
import static com.bandup.infrastructure.erasure.ErasureStep.delete;
import static com.bandup.infrastructure.erasure.ErasureStep.forget;
import static com.bandup.infrastructure.erasure.ErasureStep.update;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaErasers;
import com.bandup.modules.room.service.AlleyService;
import com.bandup.modules.room.service.RoomService;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Study rooms without one learner. A room goes on with somebody else as host, or not at all. */
@Service
public class RoomErasureServiceImpl implements PersonalData {
    /** First, so that leaving a room finds no running session and tells nobody about it. */
    private static final List<ErasureStep> FOCUS =
            List.of(
                    delete("study_interval", "user_id = :user"),
                    delete("study_session", "user_id = :user"),
                    delete("study_timer", "user_id = :user"));

    private static final String CLOSED =
            "room_id IN (SELECT id FROM room WHERE host_id = :user AND status = 'CLOSED')";

    private static final List<ErasureStep> STEPS =
            List.of(
                    delete("room_report", "user_id = :user"),
                    delete("room_report", "reporter_id = :user AND status = 'OPEN'"),
                    update("room_report", "reporter_id = NULL, note = NULL", "reporter_id = :user"),
                    forget("room_report", "handled_by"),
                    delete("message_reaction", "user_id = :user"),
                    delete("call_seat", "user_id = :user"),
                    delete("call_minutes", "user_id = :user"),
                    delete("call_hidden", "user_id = :user OR hidden_id = :user"),
                    delete("call_lock", "user_id = :user"),
                    delete("alley_choice", "user_id = :user"),
                    anonymise("call_lock", "locked_by"),
                    delete("plan_reminder", "user_id = :user"),
                    delete("plan_score", "user_id = :user"),
                    delete("study_task", "user_id = :user"),
                    delete("room_ban", "user_id = :user"),
                    delete("room_invite", "user_id = :user OR invited_by = :user"),
                    delete("room_message", "user_id = :user"),
                    delete("room_member", "user_id = :user"),
                    anonymise("study_plan", "created_by"),
                    // Rooms nobody can open any more. Others keep the time they studied there.
                    update("study_session", "room_id = NULL", CLOSED),
                    update("study_task", "room_id = NULL", CLOSED),
                    delete("room_report", CLOSED),
                    delete("call_seat", CLOSED),
                    delete("room_ban", CLOSED),
                    delete("room_invite", CLOSED),
                    delete("room_message", CLOSED),
                    delete("room_member", CLOSED),
                    delete("study_timer", CLOSED),
                    delete("study_plan", CLOSED),
                    delete("room", "host_id = :user AND status = 'CLOSED'"));

    private final SchemaEraser eraser;
    private final RoomService rooms;
    private final AlleyService alleys;

    RoomErasureServiceImpl(SchemaErasers erasers, RoomService rooms, AlleyService alleys) {
        eraser = erasers.of("room");
        this.rooms = rooms;
        this.alleys = alleys;
    }

    @Override
    public String part() {
        return "room";
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of(
                "rooms",
                eraser.count("room", "host_id = :user AND status = 'OPEN'", userId),
                "messages",
                eraser.count("room_message", "user_id = :user", userId));
    }

    @Override
    public void erase(UUID userId) {
        eraser.run(userId, FOCUS);
        alleys.leaveForGood(userId);
        rooms.openOf(userId).forEach(roomId -> rooms.leaveForGood(userId, roomId));
        eraser.run(userId, STEPS);
    }
}
