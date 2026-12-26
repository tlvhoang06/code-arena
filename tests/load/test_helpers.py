#!/usr/bin/env python3
"""Unit tests of the helpers in tests/load/ (no backend, Docker or go-judge needed).

    python3 -m unittest discover -s tests/load -p "test_*.py"
"""
import argparse
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.dont_write_bytecode = True
import common  # noqa: E402
import run_all  # noqa: E402


class ParseTimeTest(unittest.TestCase):
    EXPECTED = datetime(2026, 12, 20, 22, 23, 37, tzinfo=timezone.utc)

    def test_every_fraction_length_keeps_the_offset(self):
        for text, micros in (("", 0), (".7", 700000), (".731", 731000), (".731538", 731538),
                             (".731538123", 731538), (".000001", 1)):
            with self.subTest(fraction=text):
                parsed = common.parse_time(f"2026-12-20T22:23:37{text}Z")
                self.assertEqual(parsed.utcoffset(), timedelta(0))
                self.assertEqual(parsed, self.EXPECTED + timedelta(microseconds=micros))

    def test_other_offsets_are_the_same_instant(self):
        for text in ("2026-12-21T05:23:37+07:00", "2026-12-21T05:23:37.000+07:00",
                     "2026-12-20T17:23:37-05:00", "2026-12-20T17:23:37.000000-05:00"):
            with self.subTest(text=text):
                self.assertEqual(common.parse_time(text), self.EXPECTED)

    def test_with_and_without_fraction_can_be_compared(self):
        whole = common.parse_time("2026-12-20T22:23:37Z")
        self.assertLess(whole, common.parse_time("2026-12-20T22:23:37.5Z"))
        self.assertLess(common.parse_time("2020-01-01T00:00:00.5Z"), datetime.now(timezone.utc))

    def test_iso_round_trip(self):
        moment = self.EXPECTED + timedelta(microseconds=731538)
        self.assertEqual(common.parse_time(common.iso(moment)), moment)


class PollTest(unittest.TestCase):
    def test_returns_as_soon_as_done(self):
        values = iter(["UPCOMING", "ACTIVE", "CLOSED"])
        self.assertEqual(common.poll(lambda: next(values), lambda v: v == "ACTIVE", 5, 0), "ACTIVE")

    def test_returns_the_last_value_on_timeout(self):
        self.assertEqual(common.poll(lambda: "UPCOMING", lambda v: v == "ACTIVE", 0.02, 0.01), "UPCOMING")


class RunAllArgumentsTest(unittest.TestCase):
    def test_suites_accept_spaces_and_keep_the_running_order(self):
        self.assertEqual(run_all.parse_suites("tc06, load"), ["load", "tc06"])

    def test_unknown_or_empty_suites_are_refused(self):
        for text in ("laod", "load,sandbx", "", " , "):
            with self.subTest(text=text), self.assertRaises(argparse.ArgumentTypeError):
                run_all.parse_suites(text)

    def test_bad_levels_are_refused(self):
        for text in ("", "ten", "10,0", "10,"):
            with self.subTest(text=text), self.assertRaises(argparse.ArgumentTypeError):
                run_all.parse_levels(text)

    def test_suffix_names_what_was_run(self):
        every, python = list(run_all.SUITES), ("PYTHON3",)
        for suites, levels, languages, expected in (
                (every, (10, 25, 50), python, ""),
                (every, (75,), python, "-all-python3-75"),
                (["load"], (75, 100), python, "-load-python3-75-100"),
                (["load"], (10, 25, 50), ("PYTHON3", "CPP17"), "-load-python3-cpp17"),
                (["sandbox"], (75,), python, "-sandbox")):
            with self.subTest(expected=expected):
                self.assertEqual(run_all.results_suffix(suites, levels, languages), expected)

    def test_partial_run_does_not_overwrite_an_earlier_one(self):
        started = datetime(2026, 12, 21, 5, 23, 7)
        with tempfile.TemporaryDirectory() as folder:
            first = run_all.results_path(Path(folder), started, "-load")
            first.touch()
            second = run_all.results_path(Path(folder), started, "-load")
            self.assertNotEqual(first, second)
            self.assertTrue(second.name.endswith("-load-052307.md"))


if __name__ == "__main__":
    unittest.main()
