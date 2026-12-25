package com.bandup.modules.content.importing.entity;

import java.util.List;

/**
 * What AI got to read.
 *
 * @param text null for a scan that no AI has read yet
 * @param hidden pieces that nobody sees in the file. They are in the text too, except in a scan:
 *     there AI sees only what a person sees
 * @param scan read from a picture by AI
 */
public record ImportPage(int number, String text, List<String> hidden, boolean scan) {}
