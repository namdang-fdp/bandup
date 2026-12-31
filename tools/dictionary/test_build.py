"""python3 -m unittest discover tools/dictionary

Every entry here is written for the test. Nothing is taken from the sources."""
import gzip
import json
import pathlib
import tempfile
import unittest

import build


def entry(word, pos, *senses, lang="en"):
    return {
        "word": word,
        "lang_code": lang,
        "pos": pos,
        "senses": [{"glosses": [one]} if isinstance(one, str) else one for one in senses],
    }


def made(entries=(), ipa_dict="", britfone=""):
    lines = [json.dumps(one, ensure_ascii=False) for one in entries]
    rows = build.build(lines, ipa_dict.splitlines(), britfone.splitlines())
    return {row["term"]: row for row in rows}


def meanings(row):
    return [sense["meaningVi"] for sense in row["senses"]]


class Senses(unittest.TestCase):
    def test_keeps_the_order_and_names_the_part_of_speech(self):
        row = made([entry("Tide", "noun", "Thử  một."), entry("tide", "verb", "thử hai"), entry("tide", "adj", "thử ba")])["tide"]
        # The word in lower case comes before the one with a capital.
        self.assertEqual(
            row["senses"],
            [
                {"partOfSpeech": "verb", "meaningVi": "thử hai"},
                {"partOfSpeech": "adjective", "meaningVi": "thử ba"},
                {"partOfSpeech": "noun", "meaningVi": "Thử một"},
            ],
        )

    def test_leaves_out_other_languages_affixes_and_letters(self):
        rows = made([entry("tide", "noun", "x", lang="fr"), entry("-ing", "suffix", "x"), entry("b", "letter", "x")])
        self.assertEqual(rows, {})

    def test_leaves_out_old_rare_double_and_long_ones(self):
        row = made(
            [
                entry(
                    "tide",
                    "noun",
                    "giữ lại",
                    "Giữ lại.",
                    {"glosses": ["a"], "tags": ["obsolete"]},
                    {"glosses": ["b"], "raw_tags": ["hiếm"]},
                    "(Từ cổ, nghĩa cổ) c",
                    "(Hiếm) d",
                    "x" * 201,
                    {"tags": ["no-gloss"]},
                    " ",
                    "(Thuộc) cổ",
                    "y" * 200,
                )
            ]
        )["tide"]
        self.assertEqual(meanings(row), ["giữ lại", "(Thuộc) cổ", "y" * 200])

    def test_leaves_out_what_is_no_longer_used(self):
        glosses = ("(không còn dùng) a", "(Scotland, lỗi thời) b", "(cổ xưa) c", "(khảo cổ học) d")
        self.assertEqual(meanings(made([entry("tide", "noun", *glosses)])["tide"]), ["(khảo cổ học) d"])

    def test_leaves_out_marks_of_the_editors(self):
        glosses = ("Một [từ thế kỷ 15].", "[[|]] Hai (ba, bốn... )", "Adj", "[NB]")
        self.assertEqual(meanings(made([entry("tide", "noun", *glosses)])["tide"]), ["Một", "Hai (ba, bốn...)"])

    def test_stops_at_eight(self):
        row = made([entry("tide", "noun", *(f"nghĩa {n}" for n in range(9)))])["tide"]
        self.assertEqual(meanings(row), [f"nghĩa {n}" for n in range(8)])

    def test_shares_the_places_between_the_parts_of_speech(self):
        def kept(**counts):
            entries = [entry("tide", pos, *(f"{pos} {n}" for n in range(count))) for pos, count in counts.items()]
            return meanings(made(entries)["tide"])

        # In the order of the source, not one of each in turn.
        self.assertEqual(kept(noun=9, verb=9), [f"noun {n}" for n in range(4)] + [f"verb {n}" for n in range(4)])
        # What one does not need goes to the others.
        self.assertEqual(kept(noun=9, verb=2), [f"noun {n}" for n in range(6)] + ["verb 0", "verb 1"])
        self.assertEqual(kept(noun=9, verb=9, adj=1), ["noun 0", "noun 1", "noun 2", "noun 3", "verb 0", "verb 1", "verb 2", "adj 0"])

    def test_two_entries_of_one_part_of_speech_share_its_places(self):
        rows = made([entry("tide", pos, *(f"{pos} {i} {n}" for n in range(5))) for i, pos in enumerate(("noun", "verb", "noun"))])
        self.assertEqual(
            meanings(rows["tide"]),
            ["noun 0 0", "noun 0 1", "noun 0 2", "noun 0 3", "verb 1 0", "verb 1 1", "verb 1 2", "verb 1 3"],
        )


class Bases(unittest.TestCase):
    def test_a_form_points_to_its_base(self):
        rows = made(
            [
                entry("wug", "noun", "con thử"),
                entry("wugs", "noun", "Số nhiều của wug."),
                entry("blick", "verb", "thử"),
                entry("blicked", "verb", "Quá khứ và phân từ quá khứ của blick"),
                entry("blicken", "verb", {"glosses": ["dạng khác"], "form_of": [{"word": "blick"}]}),
                entry("blicks", "verb", "Quá khứ của blick, và một nghĩa khác"),
            ]
        )
        for form, base in (("wugs", "wug"), ("blicked", "blick"), ("blicken", "blick")):
            self.assertEqual((rows[form]["base"], rows[form]["senses"]), (base, []), form)
        self.assertIsNone(rows["blicks"]["base"])
        self.assertEqual(len(rows["blicks"]["senses"]), 1)

    def test_a_verb_form_points_to_its_base(self):
        for gloss in ("Động từ chia ở ngôi thứ ba số ít của blick", "động từ quá khứ của blick", "Quá khứ của to blick"):
            rows = made([entry("blick", "verb", "thử"), entry("blicks", "verb", gloss)])
            self.assertEqual((rows["blicks"]["base"], rows["blicks"]["senses"]), ("blick", []), gloss)

    def test_a_pointer_to_another_word_is_no_meaning(self):
        glosses = ("Xem blick", "(xem) blick", "Như blick", "Giống như blick.", "Dạng thay thế của blick [từ thế kỷ 19]",
                   "Cách viết khác của blick", "(viết tắt) của blick", "Viết tắt của blick")
        for gloss in glosses:
            rows = made([entry("blick", "adj", "thử"), entry("blickly", "adv", gloss)])
            self.assertEqual((rows["blickly"]["base"], rows["blickly"]["senses"]), ("blick", []), gloss)
        # Nothing to learn from it, even when the other word is not there.
        self.assertNotIn("blickly", made([entry("blickly", "adv", "Xem blick")]))

    def test_what_only_looks_like_a_pointer_stays(self):
        # A Vietnamese word that is also an English one, a word that is not there, a full name.
        glosses = ("Như than", "Như lanhs", "Viết tắt của World Wug Day", "Xem thường, coi nhẹ", "Xem như")
        row = made([entry("than", "conj", "hơn"), entry("wug", "noun", *glosses)])["wug"]
        self.assertEqual((row["base"], meanings(row)), (None, list(glosses)))

    def test_irregular_forms_are_known_without_the_source(self):
        rows = made([entry("come", "verb", "x"), entry("find", "verb", "y"), entry("found", "verb", "z")])
        self.assertEqual((rows["came"]["base"], rows["came"]["senses"]), ("come", []))
        # A word of its own and a form of another one.
        self.assertEqual((rows["found"]["base"], meanings(rows["found"])), ("find", ["z"]))

    def test_a_base_without_a_meaning_is_none(self):
        rows = made([entry("wugs", "noun", "Số nhiều của wug")], ipa_dict="came\t/kˈeɪm/")
        self.assertNotIn("wugs", rows)
        self.assertIsNone(rows["came"]["base"])

    def test_a_form_of_a_form_goes_on_to_the_word(self):
        rows = made(
            [
                entry("wug", "noun", "x"),
                entry("wugs", "noun", "Số nhiều của wug"),
                entry("wugses", "noun", "Số nhiều của wugs"),
                entry("dax", "noun", "Số nhiều của daxes"),
                entry("daxes", "noun", "Số nhiều của dax"),
            ]
        )
        self.assertEqual(rows["wugses"]["base"], "wug")
        self.assertNotIn("dax", rows)


class Pronunciations(unittest.TestCase):
    def ipa(self, word, ipa_dict="", britfone=""):
        rows = made(
            ipa_dict=f"{word}\t/{ipa_dict}/" if ipa_dict else "",
            britfone="\n".join(f"{word.upper()}{number}, {sounds}" for number, sounds in britfone)
            if britfone
            else "",
        )
        return rows[word]["ipa"] if word in rows else None

    def test_is_written_as_on_the_cards(self):
        for word, written, wanted in (
            ("tomato", "təmˈɑːtəʊ", "/təˈmɑːtəʊ/"),
            ("extreme", "ɛkstɹˈiːm", "/ekˈstriːm/"),
            ("agree", "ɐɡɹˈiː", "/əˈɡriː/"),
            ("better", "bˈɛtɐ", "/ˈbetə/"),
            ("create", "kɹiːˈeɪt", "/kriːˈeɪt/"),
            ("singer", "sˈɪŋɐ", "/ˈsɪŋə/"),
            ("education", "ˌɛdʒuːkˈeɪʃən", "/ˌedʒuːˈkeɪʃən/"),
            # The second stress behind the first is left out, as learners' dictionaries do.
            ("photograph", "fˈəʊtəɡɹˌæf", "/ˈfəʊtəɡræf/"),
            # One syllable has no mark.
            ("cat", "kˈæt", "/kæt/"),
            ("near", "nˈiə", "/nɪə/"),
        ):
            self.assertEqual(self.ipa(word, written), wanted, word)

    def test_the_second_source_fills_the_gaps(self):
        self.assertEqual(self.ipa("button", britfone=[("", "b ˈɐ t ə n")]), "/ˈbʌtən/")
        self.assertEqual(self.ipa("goat", britfone=[("", "g ˈəʊ t")]), "/ɡəʊt/")
        self.assertEqual(self.ipa("goat", "ɡˈəʊt", [("", "k ˈæ t")]), "/ɡəʊt/")
        # Said in two ways that only differ in a sound.
        self.assertEqual(self.ipa("poor", britfone=[("(1)", "p ˈɔː"), ("(2)", "p ˈʊə")]), "/pɔː/")

    def test_nothing_is_guessed_when_the_meaning_decides(self):
        # The stress moves.
        self.assertIsNone(self.ipa("wuggest", britfone=[("(1)", "w ˈɐ g ɛ s t"), ("(2)", "w ə g ˈɛ s t")]))
        self.assertIsNone(self.ipa("wugget", "wˈʌɡɪt", [("", "w ə g ˈɛ t")]))
        for word in ("record", "present", "lead", "live", "lives", "read"):
            self.assertIsNone(self.ipa(word, "lˈiːd"), word)

    def test_an_unknown_sound_is_left_out(self):
        self.assertIsNone(self.ipa("loch", "lˈɒx"))

    def test_an_apostrophe_is_a_straight_one(self):
        self.assertEqual(self.ipa("it’s", "ˈɪts"), None)
        self.assertEqual(made(ipa_dict="it’s\t/ˈɪts/")["it's"]["ipa"], "/ɪts/")


class File(unittest.TestCase):
    def test_two_runs_give_the_same_bytes(self):
        with tempfile.TemporaryDirectory() as folder:
            folder = pathlib.Path(folder)
            lines = [json.dumps(entry(word, "noun", "thử"), ensure_ascii=False) for word in ("wug", "blick")]
            with gzip.open(folder / "w.jsonl.gz", "wt", encoding="utf-8") as file:
                file.write("\n".join(lines))
            (folder / "i.txt").write_text("wug\t/wˈʌɡ/\n", encoding="utf-8")
            (folder / "b.csv").write_text("BLICK, b l ˈɪ k\n", encoding="utf-8")
            outs = [folder / "one.gz", folder / "two.gz"]
            for out in outs:
                build.main(
                    ["--wiktionary", str(folder / "w.jsonl.gz"), "--ipa-dict", str(folder / "i.txt"),
                     "--britfone", str(folder / "b.csv"), "--out", str(out)]
                )
            self.assertEqual(outs[0].read_bytes(), outs[1].read_bytes())
            with gzip.open(outs[0], "rt", encoding="utf-8") as file:
                rows = [json.loads(line) for line in file]
            self.assertEqual([row["term"] for row in rows], ["blick", "wug"])
            self.assertEqual(rows[1], {"term": "wug", "ipa": "/wʌɡ/", "base": None,
                                       "senses": [{"partOfSpeech": "noun", "meaningVi": "thử"}]})


if __name__ == "__main__":
    unittest.main()
