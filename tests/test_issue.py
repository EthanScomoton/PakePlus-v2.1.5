from contextlib import redirect_stdout
from io import StringIO
import unittest
from unittest.mock import Mock
from scripts.issue import process


def issue(number, **kwargs):
    return dict({"number": number, "title": "build success", "state": "open",
                 "labels": [{"name": "keep"}]}, **kwargs)


class IssueTests(unittest.TestCase):
    def test_preview_paginates_without_writes_or_pull_requests(self):
        api = Mock(side_effect=[
            [issue(1), issue(2, pull_request={}), issue(3, title="old build success"),
             issue(4, state="closed")] + [issue(1)] * 96,
            [issue(5)],
        ])
        output = StringIO()
        with redirect_stdout(output):
            self.assertEqual(process("demo/project", api=api, token="testing"), [1, 5])
        self.assertEqual(api.call_count, 2)
        self.assertTrue(api.call_args.args[0].endswith("&page=2"))
        self.assertNotIn("testing", output.getvalue())

    def test_update_rechecks_the_selection_and_keeps_labels(self):
        api = Mock(side_effect=[[issue(1), issue(2)], issue(1, title="changed"),
                                issue(2), issue(2, state="closed")])
        with redirect_stdout(StringIO()):
            process("demo/project", apply=True, token="testing", api=api)
        api.assert_called_with("/repos/demo/project/issues/2", "testing",
                               {"state": "closed", "labels": ["keep", "success"]})
        self.assertEqual(api.call_count, 4)

    def test_missing_credentials_or_invalid_targets_do_nothing(self):
        api = Mock()
        for repo in ("a/..", "../other", "a", "a/b?next", "a/b/c", "a/."):
            with self.assertRaises(ValueError):
                process(repo, api=api)
        with self.assertRaises(ValueError):
            process("demo/project", api=api, apply=True)
        api.assert_not_called()
        with self.assertRaises(ValueError):
            process("demo/project", api=Mock(return_value={"message": "failed"}))

    def test_unconfirmed_update_is_an_error(self):
        api = Mock(side_effect=[[issue(9)], issue(9), issue(9)])
        with self.assertRaises(ValueError):
            process("demo/project", apply=True, token="testing", api=api)
