package com.bandup.modules.content.importing.entity;

import java.util.List;

/**
 * What AI got to read.
 *
 * @param hidden pieces of the text that nobody sees in the file
 * @param scan read from a picture by AI
 */
public record ImportPage(int number, String text, List<String> hidden, boolean scan) {}
