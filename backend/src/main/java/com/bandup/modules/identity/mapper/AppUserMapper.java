package com.bandup.modules.identity.mapper;

import com.bandup.common.security.AdminAccess;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.identity.dto.response.UserResponse;
import com.bandup.modules.identity.entity.AppUser;

import org.mapstruct.Mapper;

import java.util.List;
import java.util.SortedSet;

@Mapper(componentModel = "spring")
public interface AppUserMapper {
    UserResponse toResponse(AppUser user, List<String> roles);

    Principal toPrincipal(AppUser user, SortedSet<String> permissions, AdminAccess adminAccess);
}
