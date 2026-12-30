package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.request.ListAdminRoomsRequest;
import com.bandup.modules.room.dto.response.AdminAlleyResponse;
import com.bandup.modules.room.dto.response.AdminReportResponse;
import com.bandup.modules.room.dto.response.AdminRoomResponse;
import com.bandup.modules.room.dto.response.CallLockResponse;
import com.bandup.modules.room.dto.response.RoomTotalsResponse;
import com.bandup.modules.room.enumType.ReportStatus;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.UUID;

/** For administrators. They see no chat, only the messages somebody reported. */
public interface ModerationService {
    RoomTotalsResponse totals();

    Page<AdminRoomResponse> rooms(ListAdminRoomsRequest request);

    /** The open alleys and who is in them now. */
    List<AdminAlleyResponse> alleys();

    void showOut(UUID actorId, UUID roomId, UUID userId);

    void close(UUID actorId, UUID roomId);

    /** The queue with the oldest first, or what was handled with the latest first. */
    Page<AdminReportResponse> reports(boolean handled, int page, int size);

    void handle(UUID actorId, UUID reportId, ReportStatus status);

    void deleteMessage(UUID actorId, UUID reportId);

    List<CallLockResponse> locks();

    /** Ends the call they are in, too. */
    void lock(UUID actorId, UUID userId);

    void unlock(UUID actorId, UUID userId);
}
