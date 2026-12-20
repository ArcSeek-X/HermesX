# -*- coding: utf-8 -*-
"""Golden-style checks for notification report formatting fixtures.
测试通知报告fixtures相关功能测试
"""

import unittest

from tests.support.paths import get_python_root

from analysis_service.domain.shared.text_chunking import (
    chunk_markdown_preserving_blocks,
    utf16_len,
    utf8_len,
)


FIXTURE_DIR = get_python_root() / "tests" / "fixtures" / "notification_reports"


class NotificationReportFixtureTestCase(unittest.TestCase):
    def test_all_report_fixtures_exist(self):
        expected = {
            "aggregate_report.md",
            "single_stock_report.md",
            "market_review_report.md",
        }

        self.assertEqual(expected, {path.name for path in FIXTURE_DIR.glob("*.md")})

    def test_report_fixtures_keep_original_markdown_constructs(self):
        for path in FIXTURE_DIR.glob("*.md"):
            content = path.read_text(encoding="utf-8")

            self.assertIn("##", content)
            self.assertTrue("风险" in content or "操作" in content or "观察" in content)
            if "|" in content:
                self.assertRegex(content, r"\|[^\n]+\|")

    def test_fixture_chunking_preserves_markdown_boundaries(self):
        content = (FIXTURE_DIR / "aggregate_report.md").read_text(encoding="utf-8")

        for chunks in (
            chunk_markdown_preserving_blocks(content, 220),
            chunk_markdown_preserving_blocks(content, 360, len_fn=utf8_len),
            chunk_markdown_preserving_blocks(content, 220, len_fn=utf16_len),
        ):
            self.assertGreater(len(chunks), 1)
            for chunk in chunks:
                self.assertEqual(chunk.count("```") % 2, 0)


if __name__ == "__main__":
    unittest.main()
