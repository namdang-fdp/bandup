package com.bandup.modules.community.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AddPostPictureRequest(@NotBlank @Size(max = 200) String uploadKey) {}
