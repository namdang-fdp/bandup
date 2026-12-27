package com.bandup.modules.intake.api.dto;

import java.util.UUID;

/**
 * Something a machine noticed in an item.
 *
 * @param blocking the item is refused; otherwise a person has to look
 * @param code stable, translated by the web
 * @param part the code of the part, when it is about one
 * @param group counted from 0 within the part
 * @param question the number printed in the test
 * @param text what the code needs to be understood, such as the option AI chose
 * @param contentId other content it is about, such as the test that has the same questions
 */
public record IntakeFinding(
        boolean blocking,
        String code,
        String part,
        Integer group,
        Integer question,
        String text,
        UUID contentId) {}
