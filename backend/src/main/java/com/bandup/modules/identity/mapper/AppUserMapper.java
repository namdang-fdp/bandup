package com.bandup.modules.identity.mapper;

import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.identity.entity.AppUser;

import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface AppUserMapper {
    Principal toPrincipal(AppUser user);
}
