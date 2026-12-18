import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch
import tempfile


def module(name):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).resolve().parents[1] / 'scripts' / f'{name}.py')
    loaded = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(loaded)
    return loaded


scheduler = module('scheduled_lessons')
status = module('status')


class CompletionTests(unittest.TestCase):
    def setUp(self):
        self.index = [{'id': 'lesson-01'}, {'id': 'lesson-02'}]
        self.result = dict(kind='lesson', lessonId='lesson-02', resultId='result-2', finishedAt='2026-12-18T00:00:00Z')

    def test_older_unplayed_lesson_blocks(self):
        self.assertEqual(scheduler.pending_lessons(self.index, [self.result]), ['lesson-01'])

    def test_partial_does_not_count(self):
        self.assertEqual(scheduler.pending_lessons(self.index, [dict(self.result, partial=True)]), ['lesson-01', 'lesson-02'])

    def test_review_does_not_complete_lesson(self):
        self.assertEqual(scheduler.pending_lessons(self.index, [dict(self.result, kind='review')]), ['lesson-01', 'lesson-02'])

    def test_every_lesson_finished(self):
        results = [self.result, dict(self.result, lessonId='lesson-01')]
        self.assertEqual(scheduler.pending_lessons(self.index, results), [])

    def test_missing_finish_time_does_not_count(self):
        self.assertEqual(scheduler.pending_lessons(self.index, [dict(self.result, finishedAt=None)]), ['lesson-01', 'lesson-02'])

    def test_incomplete_check_skips_agent_and_respects_next_time(self):
        with tempfile.TemporaryDirectory() as temporary, patch.object(scheduler, 'STATE', Path(temporary)):
            with patch.object(scheduler, 'check_completion', return_value=['lesson-01']) as check, patch.object(scheduler, 'run_agent') as agent:
                scheduler.worker(once=True)
                scheduler.worker(once=True)
                self.assertEqual(check.call_count, 1)
                agent.assert_not_called()
                saved = scheduler.read_json(Path(temporary) / 'state.json', {})
                self.assertEqual(saved['status'], 'waiting-for-completion')

    def test_network_failure_blocks_agent(self):
        with tempfile.TemporaryDirectory() as temporary, patch.object(scheduler, 'STATE', Path(temporary)):
            with patch.object(scheduler, 'check_completion', side_effect=RuntimeError('offline')), patch.object(scheduler, 'run_agent') as agent:
                scheduler.worker(once=True)
                agent.assert_not_called()
                saved = scheduler.read_json(Path(temporary) / 'state.json', {})
                self.assertEqual(saved['status'], 'blocked')

    def test_status_gate_and_daily_limit(self):
        state = dict(githubError=None, questionsWaiting=0, resultsWaitingOnGitHub=0,
                     results=2, sessionsSinceReview=0, daysSinceReview=0,
                     newestPlayed=True, newestUnfinished=0, lessonsAddedToday=0,
                     pendingLessons=['lesson-01'])
        self.assertEqual(status.decide(state), 'wait')
        state['pendingLessons'] = []
        self.assertEqual(status.decide(state), 'next-lesson')
        state['lessonsAddedToday'] = 2
        self.assertEqual(status.decide(state), 'wait')
        state.update(lessonsAddedToday=0, githubError='offline')
        self.assertEqual(status.decide(state), 'wait')


if __name__ == '__main__':
    unittest.main()
