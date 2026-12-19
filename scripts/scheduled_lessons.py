"""Twice-daily completion-gated lesson worker for a persistent Linux container."""

import argparse
import datetime as dt
import fcntl
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import time
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT / '.checks' / 'lesson-scheduler'
INTERVAL = 12 * 60 * 60
API = 'https://api.github.com/repos/eman2XR/vietwars'
MARKER = re.compile(r'<!-- vietwars-result -->\s*```json\s*(\{.*?\})\s*```', re.S)


def now():
    return dt.datetime.now(dt.timezone.utc).isoformat()


def read_json(path, default):
    return json.loads(path.read_text()) if path.exists() else default


def write_state(value):
    temporary = STATE / 'state.tmp'
    temporary.write_text(json.dumps(value, indent=2) + '\n')
    temporary.replace(STATE / 'state.json')


def fetch_json(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'vietwars-lesson-scheduler'})
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)


def pending_lessons(index, results):
    completed = {result['lessonId'] for result in results
                 if result.get('kind') == 'lesson' and not result.get('partial')
                 and result.get('finishedAt') and result.get('resultId')}
    return [lesson['id'] for lesson in index if lesson['id'] not in completed]


def check_completion():
    if subprocess.check_output(['git', 'status', '--porcelain'], cwd=ROOT, text=True).strip():
        raise RuntimeError('Working tree has changes; leaving them untouched.')
    local_commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    remote_commit = fetch_json(f'{API}/commits/main')['sha']
    if local_commit != remote_commit:
        raise RuntimeError('Local HEAD differs from published main; sync manually before continuing.')
    index = read_json(ROOT / 'web/lessons/index.json', {})['lessons']
    results = [read_json(path, {}) for path in (ROOT / 'learner/results').glob('*.json')]
    for page in range(1, 21):
        issues = fetch_json(f'{API}/issues?state=all&per_page=100&page={page}')
        for issue in issues:
            if issue.get('pull_request'):
                continue
            match = MARKER.search(issue.get('body') or '')
            if match:
                results.append(json.loads(match.group(1)))
        if len(issues) < 100:
            return pending_lessons(index, results)
    raise RuntimeError('Issue pagination limit reached; refusing to use incomplete progress.')


def run_agent():
    executable = shutil.which('codex')
    if not executable:
        raise RuntimeError('Codex CLI is missing.')
    stamp = dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    prompt = (ROOT / 'docs/SCHEDULED_LESSONS.md').read_text()
    environment = os.environ.copy()
    environment['PATH'] = str(ROOT / '.checks/bin') + os.pathsep + environment.get('PATH', '')
    with (STATE / f'{stamp}.log').open('w') as log:
        process = subprocess.Popen(
            [executable, 'exec', '--model', 'gpt-6.3-astra', '--approve-for-me', '--subagents', '-C', str(ROOT),
             '--color', 'never', '-o', str(STATE / 'last-result.md'), prompt],
            cwd=ROOT, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT,
            start_new_session=True, env=environment,
        )
        try:
            returncode = process.wait(timeout=2 * 60 * 60)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGTERM)
            try:
                process.wait(timeout=30)
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGKILL)
                process.wait()
            raise RuntimeError('Codex exceeded the two-hour run limit; inspect its log.')
    if returncode:
        raise RuntimeError(f'Codex exited {returncode}; inspect {stamp}.log.')


def worker(once=False):
    STATE.mkdir(parents=True, exist_ok=True)
    with (STATE / 'worker.lock').open('w') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise SystemExit('A lesson worker is already running.')
        (STATE / 'worker.pid').write_text(str(os.getpid()))
        while True:
            state = read_json(STATE / 'state.json', {})
            if time.time() >= state.get('nextCheckEpoch', 0):
                state.update(lastCheck=now(), nextCheckEpoch=time.time() + INTERVAL,
                             status='checking', pendingLessons=[])
                write_state(state)
                try:
                    pending = check_completion()
                    state['pendingLessons'] = pending
                    if pending:
                        state['status'] = 'waiting-for-completion'
                    else:
                        state['status'] = 'running-codex'
                        write_state(state)
                        run_agent()
                        state['status'] = 'codex-finished-see-last-result'
                    state.pop('error', None)
                except Exception as error:
                    state.update(status='blocked', error=str(error))
                write_state(state)
                print(json.dumps(state), flush=True)
            if once:
                return
            time.sleep(60)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['start', 'run', 'once', 'status'])
    args = parser.parse_args()
    STATE.mkdir(parents=True, exist_ok=True)
    if args.action == 'start':
        with (STATE / 'worker.log').open('a') as log:
            process = subprocess.Popen([sys.executable, __file__, 'run'], cwd=ROOT,
                                       stdin=subprocess.DEVNULL, stdout=log, stderr=log,
                                       start_new_session=True)
        print(f'Started worker candidate PID {process.pid}; check status for confirmation.')
    elif args.action == 'status':
        with (STATE / 'worker.lock').open('a') as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                running = False
            except BlockingIOError:
                running = True
        state = read_json(STATE / 'state.json', {})
        state['workerRunning'] = running
        if state.get('nextCheckEpoch'):
            state['nextCheckUTC'] = dt.datetime.fromtimestamp(state['nextCheckEpoch'], dt.timezone.utc).isoformat()
        print(json.dumps(state, indent=2))
    else:
        worker(once=args.action == 'once')


if __name__ == '__main__':
    main()
