from pathlib import Path
import unittest
from unittest.mock import MagicMock,patch
from tests import test_web_client as fixtures
from session_diagnostics import SessionDiagnostics
from rising_room_bridge import RoomBridge
import competitive_loader as core


class RoomRecoveryTests(unittest.TestCase):
    setUp=fixtures.WebClientTests.setUp
    duel_fixture=fixtures.WebClientTests.duel_fixture

    def test_room_heartbeat_replaces_poll_to_avoid_extra_cloudflare_requests(self):
        bridge=object.__new__(RoomBridge);bridge.client=MagicMock()
        bridge.snapshot={'combat':{'status':'running','recovery_supported':1}}
        bridge.recovery_telemetry=lambda:{'battle_id':'battle','compat':'a'*64}
        bridge._poll_service()
        bridge.client.send.assert_called_once_with('duel_recovery_heartbeat',battle_id='battle',compat='a'*64)
        bridge.client.send.reset_mock();bridge.snapshot['combat']['recovery']={'score':[1,0]}
        bridge._poll_service();bridge.client.send.assert_called_once_with('poll')

    def test_native_room_seed_accepts_ft5_without_finishing_or_changing_ranked(self):
        session=object.__new__(SessionDiagnostics);session.summary={}
        session.local=MagicMock();session.online=MagicMock();session.report_capture=MagicMock()
        session.record_engine_line('btc: session_begin online=1')
        session.record_engine_line('btc: room_resume_score P1=4 P2=2 target=5')
        self.assertEqual(session.summary['ranked_score'],[4,2])
        self.assertFalse(session.summary['ranked_completed'])

    def test_recovery_does_not_cancel_or_leave_the_room(self):
        summary=self.duel_fixture();summary.update(ranked_serial=1,ranked_failed=True,ranked_connected=False,ranked_desync_proof={'blank':32})
        self.bridge.snapshot['combat'].update(recovery_supported=1)
        self.api._casual_bindings['battle']['ended']=0
        self.api._casual_duel_tick()
        self.bridge.submit.assert_not_called()
        self.bridge.snapshot['combat']['recovery']={'score':[1,0]}
        self.api._casual_duel_tick();self.bridge.submit.assert_not_called()

    def test_votes_are_bound_to_exact_battle_and_never_sent_to_ranked(self):
        self.duel_fixture();self.api._session.running=False
        self.bridge.snapshot['combat'].update(recovery={'score':[1,0]},recovery_attempt=1)
        with patch.object(self.api,'_work',side_effect=lambda label,fn,**kw:fn()),patch('ranked_client.compatibility_key',return_value='a'*64):
            self.assertTrue(self.api.command('room_recovery',{'accept':True,'battle_id':'battle'})['ok'])
            self.bridge.submit_service.assert_called_once_with('duel_recovery_vote',duel_id='offer',battle_id='battle',attempt=1,accept=True,compat='a'*64)
            self.assertFalse(self.api.command('room_recovery',{'accept':True,'battle_id':'old-battle'})['ok'])
            self.assertFalse(self.api.command('room_recovery',{'accept':'yes','battle_id':'battle'})['ok'])

    def test_relaunched_room_game_gets_validated_score_seed(self):
        self.duel_fixture();self.api._session.running=False
        self.bridge.snapshot['combat'].update(ft=5,recovery_supported=1,recovery_attempt=1,resume_score=[4,2])
        runtime=self.folder/'runtime';(runtime/'gamedata').mkdir(parents=True);(runtime/'Tenkaichi3Decomp.exe').write_bytes(b'MZ')
        session=MagicMock(path=Path('resumed-room-game'),running=True);session.summary={}
        image=MagicMock();image.pe.preferred_base=0
        with patch.object(self.api,'_runtime',return_value=runtime),patch('competitive_web_client.SessionDiagnostics',return_value=session),patch.object(core,'validate_payload',return_value=image),patch.object(self.api,'_work',side_effect=lambda label,fn:fn()),patch('ranked_client.compatibility_key',return_value='a'*64):
            self.api._play(origin='duel')
        env=session.launch.call_args.kwargs['env']
        self.assertEqual(env['BTC_ROOM_RESUME_SCORE'],'4:2')
        self.assertEqual(env['BTC_RANKED_SESSION'],'0')
