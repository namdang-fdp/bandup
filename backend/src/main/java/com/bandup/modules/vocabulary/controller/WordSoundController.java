package com.bandup.modules.vocabulary.controller;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.common.security.ClientAddress;
import com.bandup.modules.vocabulary.service.WordSoundService;

import jakarta.servlet.http.HttpServletRequest;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping(path = ApiConfiguration.V1 + "/word-sounds", version = ApiConfiguration.VERSION)
@PreAuthorize("permitAll()")
@Tag(
        name = "Word sounds",
        description =
                "Words of public decks, read aloud. Public, so that a browser and the proxy may"
                        + " keep them: the address is random and the file holds one word.")
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class WordSoundController {
    /** A new file has a new address, so this one never changes. */
    private static final CacheControl KEPT =
            CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable();

    WordSoundService sounds;

    @GetMapping(path = "/{soundId}.mp3", produces = "audio/mpeg")
    @Operation(
            summary = "Read one word aloud",
            description = "The address comes with a card, as sound. Byte ranges work.")
    @ApiResponses({
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "200",
                description = "The file",
                content =
                        @Content(
                                mediaType = "audio/mpeg",
                                schema = @Schema(type = "string", format = "binary"))),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "404",
                description = "No word has this file"),
        @io.swagger.v3.oas.annotations.responses.ApiResponse(
                responseCode = "429",
                description = "Too many files from one address")
    })
    public ResponseEntity<Resource> sound(@PathVariable UUID soundId, HttpServletRequest request) {
        return ResponseEntity.ok()
                .cacheControl(KEPT)
                .contentType(MediaType.parseMediaType("audio/mpeg"))
                .body(new ByteArrayResource(sounds.file(soundId, ClientAddress.of(request))));
    }
}
