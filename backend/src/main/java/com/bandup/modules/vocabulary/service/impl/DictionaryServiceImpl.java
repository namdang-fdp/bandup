package com.bandup.modules.vocabulary.service.impl;

import com.bandup.modules.vocabulary.entity.DictionaryWord;
import com.bandup.modules.vocabulary.entity.SharedMeaning;
import com.bandup.modules.vocabulary.entity.WordEntry;
import com.bandup.modules.vocabulary.policy.WordFormPolicy;
import com.bandup.modules.vocabulary.repository.DictionaryWordRepository;
import com.bandup.modules.vocabulary.repository.SubmittedCardRepository;
import com.bandup.modules.vocabulary.service.DictionaryService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DictionaryServiceImpl implements DictionaryService {
    DictionaryWordRepository dictionary;
    SubmittedCardRepository cards;

    @Override
    @Transactional(readOnly = true)
    public Map<String, WordEntry> find(Collection<String> words) {
        Set<String> forms = new HashSet<>();
        for (String word : words) {
            String key = WordFormPolicy.key(word);
            forms.add(key);
            forms.addAll(WordFormPolicy.bases(key));
        }
        forms.remove("");
        if (forms.isEmpty())
            return words.stream()
                    .distinct()
                    .collect(Collectors.toMap(Function.identity(), word -> WordEntry.UNKNOWN));
        var known =
                dictionary.findWithBases(forms).stream()
                        .collect(Collectors.toMap(DictionaryWord::getTerm, Function.identity()));
        forms.addAll(known.keySet());
        var shared =
                cards.findMeanings(forms).stream()
                        .collect(
                                Collectors.groupingBy(
                                        card -> card.term().toLowerCase(Locale.ROOT)));
        var found = new Found(known, shared);
        Map<String, WordEntry> entries = new HashMap<>();
        for (String word : words) entries.computeIfAbsent(word, found::entry);
        return entries;
    }

    private record Found(
            Map<String, DictionaryWord> dictionary, Map<String, List<SharedMeaning>> shared) {
        WordEntry entry(String word) {
            String key = WordFormPolicy.key(word);
            // A word that was found as it is, is not cut.
            var senses =
                    Stream.concat(Stream.of(key), WordFormPolicy.bases(key).stream())
                            .map(this::senses)
                            .filter(some -> !some.isEmpty())
                            .findFirst()
                            .orElse(List.of());
            var own = dictionary.get(key);
            String ipa =
                    shared.getOrDefault(key, List.of()).stream()
                            .map(SharedMeaning::ipa)
                            .filter(Objects::nonNull)
                            .findFirst()
                            .orElse(own == null ? null : own.getIpa());
            return new WordEntry(ipa, senses);
        }

        /** Of the word itself, then of the one it is an irregular form of. */
        private List<WordEntry.Sense> senses(String term) {
            Map<String, WordEntry.Sense> once = new LinkedHashMap<>();
            var word = dictionary.get(term);
            var terms = new ArrayList<>(List.of(term));
            if (word != null && word.getBase() != null) terms.add(word.getBase());
            for (String one : terms) {
                for (var card : shared.getOrDefault(one, List.of()))
                    add(once, card.partOfSpeech(), card.meaningVi(), false);
                if (dictionary.containsKey(one))
                    for (var sense : dictionary.get(one).getSenses())
                        add(once, sense.partOfSpeech(), sense.meaningVi(), true);
            }
            return List.copyOf(once.values());
        }

        private static void add(
                Map<String, WordEntry.Sense> once,
                String partOfSpeech,
                String meaning,
                boolean fromDictionary) {
            once.putIfAbsent(
                    meaning.toLowerCase(Locale.ROOT),
                    new WordEntry.Sense(partOfSpeech, meaning, fromDictionary));
        }
    }
}
