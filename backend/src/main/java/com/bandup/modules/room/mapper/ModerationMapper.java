package com.bandup.modules.room.mapper;

import com.bandup.modules.room.dto.response.AdminReportResponse;
import com.bandup.modules.room.dto.response.AdminRoomResponse;
import com.bandup.modules.room.entity.Room;
import com.bandup.modules.room.entity.RoomReport;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface ModerationMapper {
    AdminRoomResponse toRoom(Room room, String hostName, int members, int present, int openReports);

    @Mapping(target = "id", source = "report.id")
    @Mapping(target = "kind", source = "report.kind")
    @Mapping(target = "status", source = "report.status")
    @Mapping(target = "createdAt", source = "report.createdAt")
    @Mapping(target = "roomName", source = "room.name")
    @Mapping(target = "alley", expression = "java(!room.isStudy())")
    @Mapping(target = "roomOpen", source = "room.open")
    AdminReportResponse toReport(
            RoomReport report,
            Room room,
            AdminReportResponse.Person person,
            boolean messageShown,
            String reporterName,
            String handledByName);
}
