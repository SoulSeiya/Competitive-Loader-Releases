import tempfile
from pathlib import Path
import unittest
from unittest.mock import patch
from diagnostic_reports import ReportManager, preference
from player_profile import ProfileStore
from tests import test_web_client as fixtures


class RequiredDiagnosticsTests(unittest.TestCase):
    def test_legacy_disabled_setting_cannot_suppress_reports(self):
        with tempfile.TemporaryDirectory() as folder:
            store=ProfileStore(Path(folder)/'profile.sqlite3','QA')
            with store.connect() as db:
                db.execute("INSERT OR REPLACE INTO settings VALUES('diagnostics_opt_in',?)",(b'0',))
            self.assertTrue(preference(store))
            manager=ReportManager(store,folder)
            with patch('social_client.protect',return_value=b'proof'):
                manager._persist({'report_id':'a'*32,'context':{'battle_id':'b'*24}})
            self.assertEqual(len(list(manager.root.glob('*.json'))),1)

    def test_attempt_to_disable_keeps_pending_evidence(self):
        with tempfile.TemporaryDirectory() as folder:
            store=ProfileStore(Path(folder)/'profile.sqlite3','QA')
            manager=ReportManager(store,folder)
            pending=manager.root/'pending.json';pending.write_text('{}')
            manager.accept({'report_id':'a'*32})
            with self.assertRaisesRegex(ValueError,'obligatori'):
                manager.enabled(False)
            self.assertTrue(pending.is_file())
            self.assertFalse(manager.incoming.empty())
            self.assertTrue(preference(store))


class RequiredDiagnosticsAPITests(unittest.TestCase):
    setUp=fixtures.WebClientTests.setUp

    def test_api_rejects_disable_and_state_marks_required(self):
        result=self.api.command('diagnostics',{'enabled':False})
        self.assertFalse(result['ok'])
        self.assertTrue(self.api.state()['diagnostics']['required'])
        self.assertTrue(self.api.state()['diagnostics']['enabled'])
