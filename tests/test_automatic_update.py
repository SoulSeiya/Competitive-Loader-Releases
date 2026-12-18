import unittest
from unittest.mock import Mock, patch
from tests import test_web_client as fixtures


class AutomaticUpdateTests(unittest.TestCase):
    setUp = fixtures.WebClientTests.setUp

    def ready(self):
        self.api._release = {'version': (2, 9, 0), 'download_url': 'https://example.invalid/update.zip',
                             'digest': 'sha256:' + 'a' * 64}
        self.api._window = Mock()
        self.api._update = Mock()
        self.api._update.snapshot.return_value = {'phase': 'ready'}

    def test_installs_once_after_idle_notice(self):
        self.ready()
        with patch('sys.frozen', True, create=True), patch.object(self.api, 'command', return_value={'ok': True}) as command, patch.object(self.api, '_check'), patch.object(self.api, '_update_blocked', return_value=False):
            self.api._automatic_update_tick(100)
            command.assert_not_called()
            self.api._automatic_update_tick(111)
            command.assert_called_once_with('update')
            self.api._automatic_update_tick(112)
            command.assert_called_once()

    def test_game_room_queue_install_and_pending_duel_defer_update(self):
        self.ready()
        for field, value in [('_busy', True), ('_pending_launch', ({}, 100)),
                             ('_pending_game_close', ('set',)), ('_pending_rematch', {} )]:
            old = getattr(self.api, field)
            setattr(self.api, field, value or {'id': 'pending'})
            self.assertTrue(self.api._update_blocked(), field)
            setattr(self.api, field, old)
        with patch.object(self.api, '_running', return_value=True):
            self.assertTrue(self.api._update_blocked())
        self.api._ranked.snapshot = {'queued': True}
        self.assertTrue(self.api._update_blocked())
        self.api._ranked.snapshot = None
        self.bridge.client = object()
        self.assertTrue(self.api._update_blocked())

    def test_blocked_period_restarts_notice(self):
        self.ready()
        with patch('sys.frozen', True, create=True), patch.object(self.api, 'command') as command, patch.object(self.api, '_check'), patch.object(self.api, '_update_blocked', side_effect=[False, True, False, False]):
            for now in (100, 109, 110, 119):
                self.api._automatic_update_tick(now)
            command.assert_not_called()

    def test_admin_source_and_missing_digest_never_auto_install(self):
        self.ready()
        with patch.object(self.api, 'command') as command, patch.object(self.api, '_check'):
            self.api._automatic_update_tick(100)
            with patch('sys.frozen', True, create=True):
                self.api._admin = True
                self.api._automatic_update_tick(111)
                self.api._admin = False
                self.api._release['digest'] = ''
                self.api._automatic_update_tick(122)
            command.assert_not_called()

    def test_manual_update_cannot_interrupt_casual_room(self):
        self.ready()
        self.bridge.client = object()
        with patch.object(self.api, '_work') as work, patch.object(__import__('competitive_loader'), '_is_game_running', return_value=False):
            self.assertFalse(self.api.command('update')['ok'])
            work.assert_not_called()

    def test_ready_update_uses_verified_helper_and_closes_window(self):
        import competitive_loader as core
        self.ready()
        self.api._update.wait_ready.return_value = self.folder / 'verified.exe'
        with patch.object(self.api, '_work', side_effect=lambda label, fn: fn()), patch.object(core, '_is_game_running', return_value=False), patch.object(core, 'schedule_loader_update') as install:
            self.assertTrue(self.api.command('update')['ok'])
            install.assert_called_once_with(self.folder / 'verified.exe')
            self.api._window.destroy.assert_called_once()
            self.assertFalse(self.api.command('play')['ok'])

    def test_install_error_leaves_client_open_and_allows_retry(self):
        import competitive_loader as core
        self.ready()
        with patch.object(self.api, '_work', side_effect=lambda label, fn: fn()), patch.object(core, '_is_game_running', return_value=False), patch.object(core, 'schedule_loader_update', side_effect=OSError('Locked executable')):
            self.assertFalse(self.api.command('update')['ok'])
            self.assertFalse(self.api._update_installing)
            self.api._window.destroy.assert_not_called()
