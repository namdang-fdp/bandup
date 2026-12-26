package com.bandup.modules.engagement.mapper;

import com.bandup.modules.engagement.dto.response.NotificationResponse;
import com.bandup.modules.engagement.entity.Notification;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface NotificationMapper {
    @Mapping(target = "read", expression = "java(notification.getReadAt() != null)")
    NotificationResponse toResponse(Notification notification);
}
