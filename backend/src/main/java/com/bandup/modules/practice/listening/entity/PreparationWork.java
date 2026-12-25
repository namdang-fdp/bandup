package com.bandup.modules.practice.listening.entity;

import java.util.List;
import java.util.UUID;

public record PreparationWork(UUID sourceId, List<SpokenText> sentences) {}
