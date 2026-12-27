package com.bandup.modules.intake.api.dto;

import java.util.List;

/**
 * @param reason why something was not solved, stable; null when all of it was
 * @param text what the reason needs to be understood
 * @param findings every doubt about the key, also of an item that was only solved in part
 */
public record IntakeSolution(String reason, String text, List<IntakeFinding> findings) {}
