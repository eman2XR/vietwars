#!/usr/bin/env python3
"""Plays through the site in WebKit on several Apple devices and saves screenshots to .checks/.

Serves web/ through request routing (no server), fakes the GitHub API, plays a whole issue
(article, quiz, warm-up, "I know it", tone keys, rush hour), checks what was saved and sent, runs a
review, asks the editors a question (in an issue and on the Ask page) and reads a faked answer,
then opens the site as a second device and checks that progress syncs. Fails on page
errors, horizontal overflow, or missing results.
Needs the Framework Python with Playwright:
  /Library/Frameworks/Python.framework/Versions/3.13/bin/python3 scripts/check_site.py
"""

import argparse
import json
import mimetypes
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
OUT = ROOT / ".checks"
BASE = "https://vietwars.test/"
DEVICES = [
    ("iPhone 15", "light", True),
    ("iPhone SE (3rd gen)", "light", False),
    ("iPad Pro 11", "dark", True),
    ("iPad Pro 11 landscape", "light", False),
    ("Desktop Safari", "light", True),
]
MARKER = re.compile(r"<!-- vietwars-result -->\n```json\n(.*)\n```", re.S)
QUESTION = "<!-- vietwars-question -->"
FEEDBACK = "<!-- vietwars-feedback -->"
ANSWER = 'Say **Cho tôi xin hóa đơn**.\n\n<!-- vietwars-answer {"phrases": [{"vi": "Cho tôi xin hóa đơn.", "en": "The bill, please."}]} -->'

STATE_JS = """() => {
  const h = JSON.parse(localStorage.getItem('vw-history') || '[]');
  const d = JSON.parse(localStorage.getItem('vw-deck') || '{}');
  const p = JSON.parse(localStorage.getItem('vw-progress') || '{}');
  const boxes = {};
  for (const k of Object.keys(d).sort()) boxes[k] = d[k].box;
  return { ids: h.map((r) => r.resultId).sort(), boxes, xp: p.xp || 0 };
}"""
mimetypes.add_type("audio/mp4", ".m4a")
mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("text/javascript", ".js")


TALK = "<!-- vietwars-talk -->"
# Stands in for Gemini Live: the microphone is refused (so the typed path is used), and the socket answers a typed
# question with a short transcribed reply. The setup message is kept so the check can see the context sent.
FAKE_GEMINI = """
(() => {
  // Keeps the checks silent: clips play muted and the speech fallback says nothing.
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { this.muted = true; return play.call(this); };
  if (window.speechSynthesis) window.speechSynthesis.speak = () => {};
  const Real = window.WebSocket;
  class Fake {
    constructor(url) {
      if (!String(url).includes('generativelanguage')) return new Real(url);
      this.readyState = 0;
      setTimeout(() => { this.readyState = 1; this.onopen && this.onopen({}); }, 50);
    }
    reply(obj) { setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify(obj) }), 50); }
    send(data) {
      const m = JSON.parse(data);
      if (m.setup) { window.__talkSetup = m.setup.systemInstruction.parts[0].text; this.reply({ setupComplete: {} }); }
      if (m.clientContent) {
        this.reply({ serverContent: { outputTranscription: { text: 'Say hai lăm, or hai nhăm.' } } });
        this.reply({ serverContent: { turnComplete: true } });
      }
    }
    close() { this.readyState = 3; }
  }
  window.WebSocket = Fake;
  if (window.MediaDevices) MediaDevices.prototype.getUserMedia = () => Promise.reject(new Error('denied'));
  if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('denied'));
})();
"""


def serve(route):
    path = urlparse(route.request.url).path.lstrip("/") or "index.html"
    file = (WEB / path).resolve()
    if WEB.resolve() not in file.parents or not file.is_file():
        route.fulfill(status=404, body="not found")
        return
    route.fulfill(status=200, body=file.read_bytes(), content_type=mimetypes.guess_type(file.name)[0] or "application/octet-stream")


class Run:
    def __init__(self, name, scheme, shots, lesson, review_issue=None):
        self.name = name
        self.lesson = lesson
        # A review issue (reviewOnly) has no words of its own: it is played after the lesson and the review, with every
        # deck word made due, and must bring them back heard and in Pairs.
        self.review_issue = review_issue
        self.slug = re.sub(r"\W+", "-", name.lower()).strip("-")
        self.scheme = scheme
        self.shots = shots
        self.errors = []
        self.posts = []
        self.shot_steps = set()
        self.n = 0
        self.seen_types = set()
        self.asked = False

    def shot(self, page, label):
        if not self.shots:
            return
        self.n += 1
        page.wait_for_timeout(300)
        folder = OUT / self.slug
        folder.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(folder / f"{self.n:02d}-{label}.png"), full_page=True)

    def overflow(self, page, where):
        wide = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        if wide > 1:
            self.errors.append(f"{where}: page is {wide}px wider than the screen")

    def console(self, msg):
        if msg.type != "error":
            return
        # Playwright injects a stylesheet when it takes screenshots, which the page's CSP refuses; runs without screenshots still catch real ones.
        if self.shots and "Refused to apply a stylesheet" in msg.text:
            return
        self.errors.append(f"console: {msg.text}")

    def github(self, route):
        req = route.request
        path = urlparse(req.url).path
        if req.method == "POST" and path.endswith("/issues"):
            self.posts.append(json.loads(req.post_data or "{}"))
            route.fulfill(status=201, content_type="application/json", body=json.dumps({"number": len(self.posts)}))
        elif req.method == "GET" and path.endswith("/issues"):
            issues = [{"number": i + 1, "title": p["title"], "body": p["body"], "state": "open", "comments": int(QUESTION in p["body"])} for i, p in enumerate(self.posts)]
            route.fulfill(status=200, content_type="application/json", body=json.dumps(list(reversed(issues))))
        elif req.method == "GET" and path.endswith("/comments"):
            n = int(path.split("/")[-2])
            post = self.posts[n - 1] if 0 < n <= len(self.posts) else {}
            comments = [{"body": ANSWER, "created_at": "2026-11-21T12:00:00Z"}] if QUESTION in post.get("body", "") else []
            route.fulfill(status=200, content_type="application/json", body=json.dumps(comments))
        else:
            route.fulfill(status=200, content_type="application/json", body="{}")

    def second_device(self, p, browser, expected):
        ctx = browser.new_context(**p.devices[self.name], service_workers="block", color_scheme=self.scheme)
        ctx.route(f"{BASE}**", serve)
        ctx.route("https://api.github.com/**", self.github)
        ctx.route("https://generativelanguage.googleapis.com/**", lambda route: route.fulfill(status=200, content_type="application/json", body=json.dumps({"models": [{"name": "models/gemini-test-native-audio", "supportedGenerationMethods": ["bidiGenerateContent"]}]})))
        ctx.add_init_script(FAKE_GEMINI)
        page = ctx.new_page()
        page.on("pageerror", lambda e: self.errors.append(f"second device page error: {e}"))
        page.goto(f"{BASE}?test=1#/")
        try:
            page.wait_for_selector(f".issue.status-done[href='#/lesson/{self.lesson['id']}']", state="attached", timeout=8000)
        except Exception:
            self.errors.append("a second device did not pick up the played lesson from GitHub")
        self.first(page, "second-device-home")
        got = page.evaluate(STATE_JS)
        if got["ids"] != expected["ids"]:
            self.errors.append(f"second device has sessions {got['ids']}, expected {expected['ids']}")
        if got["boxes"] != expected["boxes"]:
            self.errors.append(f"second device review deck {got['boxes']} differs from the first device's {expected['boxes']}")
        if got["xp"] != expected["xp"]:
            self.errors.append(f"second device has {got['xp']} XP, the first device {expected['xp']}")
        ctx.close()

    def first(self, page, label):
        if label not in self.shot_steps:
            self.shot_steps.add(label)
            self.overflow(page, label)
            self.shot(page, label)

    def leave_and_resume(self, page, label):
        step = page.get_attribute(".stage", "data-step")
        page.click("[data-act=quit]")
        page.wait_for_selector(".home")
        if not page.locator(".notice").count():
            self.errors.append("leaving an issue midway showed no saved-place notice")
        self.first(page, f"{label}-saved-notice")
        page.evaluate(f"location.hash = '#/lesson/{self.lesson['id']}'")
        try:
            page.wait_for_selector(".resume-page [data-act=resume]", timeout=5000)
        except Exception:
            self.errors.append("reopening the issue did not offer to continue")
            return
        self.first(page, f"{label}-resume")
        page.click(".resume-page [data-act=resume]")
        page.wait_for_selector(".stage")
        now = page.get_attribute(".stage", "data-step")
        if now != step:
            self.errors.append(f"resumed at a {now} step instead of the {step} step where it stopped")

    def play_session(self, page, label):
        meets = 0
        typed = 0
        actions = 0
        resumed = label != "lesson"
        for _ in range(600):
            actions += 1
            if not resumed and actions >= 12 and page.locator(".stage").count() and page.get_attribute(".stage", "data-step") in ("listen", "meet", "type", "spell", "reverse"):
                resumed = True
                self.leave_and_resume(page, label)
            if page.locator(".done-page").count():
                return True
            step = page.get_attribute(".stage", "data-step")
            classes = page.get_attribute(".stage", "class") or ""
            kind = "warmup" if "is-warmup" in classes else step
            self.seen_types.add(kind)
            self.first(page, f"{label}-{kind}")
            if step in ("feature", "reviewIntro", "stage", "story", "grammar", "speedIntro", "results", "mixup"):
                page.click("[data-act=next]")
            elif step == "situation":
                if page.locator(".tray").count():
                    # Mind the stall: two taps on the first item, Start again, one tap on each of the first two, then serve.
                    self.seen_types.add("tray")
                    plus = page.locator(".tray-plus")
                    plus.first.click()
                    plus.first.click()
                    if "2" not in page.inner_text(".tray-count >> nth=0"):
                        self.errors.append("a tray item does not count its taps")
                    page.locator(".tray-minus").first.click()
                    if "2" in page.inner_text(".tray-count >> nth=0"):
                        self.errors.append("the tray's minus button does not take one off")
                    page.locator(".tray-hear").nth(1).click()
                    if page.inner_text(".tray-count >> nth=1").strip():
                        self.errors.append("hearing a tray item added it to the tray")
                    page.click(".tray-clear")
                    plus.first.click()
                    plus.nth(1).click()
                    self.first(page, f"{label}-tray")
                    page.click("[data-act=serve]")
                    self.first(page, f"{label}-tray-answered")
                    page.click("[data-act=next]")
                elif page.locator(".clock-set").count():
                    # Set the clock: one hour on, one back, half past, then set.
                    self.seen_types.add("clock")
                    start = page.inner_text(".clock-digital")
                    page.click(".clock-plus")
                    if page.inner_text(".clock-digital") == start:
                        self.errors.append("the clock's + button does not move the hour on")
                    page.click(".clock-minus")
                    page.click(".clock-m[data-m='30']")
                    if not page.inner_text(".clock-digital").endswith(":30") or "rưỡi" not in page.inner_text(".clock-vi"):
                        self.errors.append("the clock's :30 switch does not set half past")
                    self.first(page, f"{label}-clock")
                    page.click("[data-act=serve]")
                    self.first(page, f"{label}-clock-answered")
                    page.click("[data-act=next]")
                elif page.locator(".digits-input").count():
                    page.fill(".digits-input", "50000")
                    page.click("[data-act=check]")
                    self.first(page, f"{label}-situation-answered")
                    page.click("[data-act=check]")
                else:
                    if page.locator(".pic-options").count():
                        self.seen_types.add("who")
                    walk = page.locator(".map-wrap").count() > 0
                    if walk:
                        self.seen_types.add("map")
                        self.first(page, f"{label}-map")
                    page.locator(".opt").first.click()
                    if walk:
                        page.wait_for_timeout(2000)
                        self.first(page, f"{label}-map-answered")
                    self.first(page, f"{label}-situation-answered")
                    page.click("[data-act=next]")
            elif step == "say":
                page.fill(".say-form .type-input", "hai mươi")
                page.click("[data-act=check]")
                self.first(page, f"{label}-say-answered")
                page.click("[data-act=check]")
            elif step == "match":
                n = page.locator(".match-vi").count()
                if n > 1:
                    # One wrong pair first, so the shake and the slips list are seen too.
                    page.click(".match-vi[data-i='0']")
                    page.click(".match-en[data-i='1']")
                self.first(page, f"{label}-match")
                for i in range(n):
                    page.click(f".match-vi[data-i='{i}']")
                    page.click(f".match-en[data-i='{i}']")
                self.first(page, f"{label}-match-done")
                page.click("[data-act=next]")
            elif step == "dialogue":
                if page.locator(".line-vi .gl").count():
                    page.locator(".line-vi .gl").first.click()
                    page.wait_for_selector(".fact-card.show .gloss-en", timeout=3000)
                    self.seen_types.add("gloss")
                    self.first(page, f"{label}-gloss")
                page.locator(".opt").first.click()
                self.first(page, f"{label}-dialogue-answered")
                page.click("[data-act=next]")
            elif step == "quiz":
                page.locator(".opt").nth(typed % 2).click()
                typed += 1
                self.first(page, f"{label}-quiz-answered")
                page.click("[data-act=next]")
            elif step == "meet" and label == "lesson" and not self.asked:
                self.asked = True
                self.in_session_buttons(page)
            elif step == "meet":
                meets += 1
                page.click("[data-act=known]" if meets == 2 else "[data-act=next]")
            elif step in ("listen", "spell", "reverse"):
                opts = page.locator(".opt")
                opts.nth(typed % opts.count()).click()
                typed += 1
                self.first(page, f"{label}-{kind}-answered")
                page.click("[data-act=next]")
            elif step == "type" and page.locator(".tiles").count():
                page.locator(".tile").first.click()
                page.locator(".tile").nth(1).click()
                self.first(page, f"{label}-tiles")
                page.click("[data-act=check]")
                page.click("[data-act=check]")
            elif step == "type":
                if typed % 3 == 0:
                    page.fill(".type-input", "pho")
                    page.click(".vkey[data-key='ơ']")
                    page.click(".vkey[data-key='hoi']")
                    value = page.input_value(".type-input")
                    if value != "phở":
                        self.errors.append(f"tone keys produced {value!r} instead of 'phở'")
                    self.first(page, f"{label}-type-keys")
                else:
                    page.fill(".type-input", ["cha", "xyz", "nuwowcs"][typed % 3])
                typed += 1
                page.click("[data-act=check]")
                if page.locator(".mark-pick .opt").count():
                    # Right letters without the marks: the learner taps the written form before going on.
                    self.first(page, f"{label}-type-marks")
                    page.locator(".mark-pick .opt").first.click()
                self.first(page, f"{label}-type-answered")
                page.click("[data-act=check]")
            elif step == "speed":
                opt = page.locator(".step-speed .opt").first
                if opt.count():
                    try:
                        opt.click(timeout=500)
                    except Exception:
                        pass
                page.wait_for_timeout(120)
            elif step == "feedback":
                page.click("[data-name=difficulty] .seg-btn >> nth=1")
                page.click("[data-name=fun] .seg-btn >> nth=3")
                if page.locator("[data-name=article]").count():
                    page.click("[data-name=article] .seg-btn >> nth=2")
                page.fill("#want-next", "numbers and prices at the market")
                page.fill("#note", "check run")
                self.first(page, f"{label}-feedback-filled")
                page.click("[data-act=save]")
                page.wait_for_selector(".done-page")
            else:
                self.errors.append(f"{label}: unknown step {step!r}")
                return False
        self.errors.append(f"{label}: did not finish within 600 actions")
        return False

    def in_session_buttons(self, page):
        if page.locator(".ask-btn").count():
            self.errors.append("an issue still shows the ? button for typed questions")
        if not page.locator(".talk-btn").count():
            self.errors.append("an issue has no Ask button for questions out loud")
        back = page.locator(".back-btn:not([hidden])")
        if not back.count():
            self.errors.append("an issue has no back button on its second word card")
            return
        here = page.locator(".stage").get_attribute("data-step")
        word = page.locator(".stage").inner_text()[:40]
        back.click()
        page.wait_for_selector(".stage [data-act=next]:has-text('Back to where I was')")
        self.first(page, "lesson-back")
        page.click(".stage [data-act=next]")
        page.wait_for_timeout(200)
        if page.locator(".stage").get_attribute("data-step") != here or page.locator(".stage").inner_text()[:40] != word:
            self.errors.append("Back, then Back to where I was, did not return to the same screen")

    def check_ask_page(self, page):
        page.evaluate("location.hash = '#/ask'")
        page.wait_for_selector(".ask-page")
        if page.locator(".question").count():
            self.errors.append("the Ask page still lists typed questions")
        self.first(page, "ask")
        before = len([x for x in self.posts if FEEDBACK in x["body"]])
        page.fill(".page-feedback textarea", "The haggling in issue 9 was fun.")
        page.click(".page-feedback [type=submit]")
        page.locator(".page-feedback .form-status", has_text="Sent").wait_for()
        sent = [x for x in self.posts if FEEDBACK in x["body"]]
        if len(sent) != before + 1 or "feedback" not in (sent[-1].get("labels") or []):
            self.errors.append("feedback from the Ask page was not posted with the feedback label")

    def check_talk(self, page):
        page.evaluate("location.hash = '#/settings'")
        page.evaluate("location.hash = '#/ask'")
        page.wait_for_selector(".ask-page .talk-now")
        page.click(".talk-now")
        try:
            page.locator(".talk-status", has_text=re.compile("Type your question|Listening|or type")).wait_for(timeout=8000)
            page.fill(".talk-form input", "How do I say 25?")
            page.click(".talk-form [type=submit]")
            page.wait_for_selector(".talk-line.editor", timeout=8000)
        except Exception:
            self.errors.append("a live conversation did not connect or did not show the editor's reply")
        self.first(page, "talk")
        if "Words the learner has met" not in (page.evaluate("window.__talkSetup") or ""):
            self.errors.append("the live conversation was not told what the learner knows")
        before = len([x for x in self.posts if TALK in x["body"]])
        page.click(".talk-end")
        page.wait_for_timeout(1500)
        talks = [x for x in self.posts if TALK in x["body"]]
        if len(talks) != before + 1 or "talk" not in talks[-1].get("labels", []) or "How do I say 25?" not in talks[-1]["body"]:
            self.errors.append("the transcript of a live conversation was not posted with the talk label")

    def run(self, p):
        browser = p.webkit.launch()
        ctx = browser.new_context(**p.devices[self.name], service_workers="block", color_scheme=self.scheme)
        ctx.route(f"{BASE}**", serve)
        ctx.route("https://api.github.com/**", self.github)
        ctx.route("https://generativelanguage.googleapis.com/**", lambda route: route.fulfill(status=200, content_type="application/json", body=json.dumps({"models": [{"name": "models/gemini-test-native-audio", "supportedGenerationMethods": ["bidiGenerateContent"]}]})))
        ctx.add_init_script(FAKE_GEMINI)
        page = ctx.new_page()
        page.on("pageerror", lambda e: self.errors.append(f"page error: {e}"))
        page.on("console", self.console)

        page.goto(f"{BASE}?test=1#/")
        page.wait_for_selector(".home")
        self.first(page, "home-new")

        page.evaluate("location.hash = '#/settings'")
        page.wait_for_selector(".settings")
        try:
            page.locator(".notify-body", has_text=re.compile("Notify me|On for this|cannot show|Home Screen")).wait_for(timeout=4000)
        except Exception:
            self.errors.append("the notifications section in Settings did not finish loading")
        page.fill(".token-form input", "test-token")
        page.click(".token-form button[type=submit]")
        page.locator(".token-form .form-status", has_text="works").wait_for()
        page.fill(".gemini-form input", "test-gemini-key")
        page.click(".gemini-form button[type=submit]")
        page.locator(".gemini-status", has_text="works").wait_for()
        self.first(page, "settings")

        page.evaluate("location.hash = '#/'")
        page.wait_for_selector(".home")
        page.evaluate(f"location.hash = '#/lesson/{self.lesson['id']}'")
        if self.play_session(page, "lesson"):
            page.wait_for_selector(".send-status:not([data-state=sending])")
            self.first(page, "lesson-done")
            state = page.get_attribute(".send-status", "data-state")
            if state != "sent":
                self.errors.append(f"results were not sent (state {state})")
        expect = ["feature", "meet", "listen", "type", "speed", "results"] + (["warmup"] if self.lesson.get("warmup") else []) + (["story"] if any(b.get("word") for b in (self.lesson.get("feature") or {}).get("beats", [])) else []) + (["situation"] if any(not x.get("say") for x in self.lesson.get("situations", [])) else []) + (["say"] if any(x.get("say") for x in self.lesson.get("situations", [])) else []) + (["dialogue"] if self.lesson.get("dialogues") else []) + (["map"] if any(x.get("map") for x in self.lesson.get("situations", [])) else []) + (["match", "gloss"] if self.lesson.get("match") else []) + (["tray"] if any(x.get("tray") for x in self.lesson.get("situations", [])) else []) + (["clock"] if any(x.get("clock") for x in self.lesson.get("situations", [])) else [])
        for kind in expect:
            if kind not in self.seen_types:
                self.errors.append(f"lesson never showed a {kind} step")

        data = page.evaluate("({h: JSON.parse(localStorage.getItem('vw-history') || '[]'), d: JSON.parse(localStorage.getItem('vw-deck') || '{}'), o: JSON.parse(localStorage.getItem('vw-outbox') || '[]'), saved: localStorage.getItem('vw-resume-' + '%s')})" % self.lesson["id"])
        full = [x for x in data["h"] if not x.get("partial")]
        if not any(x.get("partial") for x in data["h"]):
            self.errors.append("leaving midway saved no unfinished result")
        if data["saved"]:
            self.errors.append("the saved place was not cleared after finishing")
        if len(full) != 1:
            self.errors.append(f"expected 1 finished result, found {len(full)}")
        else:
            r = full[0]
            verified = {w["vi"] for w in r["words"] if w.get("known") and (w.get("firstTry") or {}).get("type") in ("perfect", "tone", "marks", "sound")}
            expected = {w["vi"] for w in r["words"]} - verified
            expected |= {m["vi"] for m in r.get("warmup", []) if not m["ok"]}
            if set(data["d"]) != expected:
                self.errors.append(f"review deck has {sorted(data['d'])}, expected {sorted(expected)}")
            if self.lesson.get("situations") and not (r.get("situations") or {}).get("total"):
                self.errors.append("result has no real-life score")
            if not r.get("timing"):
                self.errors.append("result has no timing")
            if "readSec" not in (r.get("article") or {}):
                self.errors.append("result has no article reading time")
        if data["o"]:
            self.errors.append(f"{len(data['o'])} results left unsent")
        finished_posts = [x for x in self.posts if MARKER.search(x["body"]) and '"partial": true' not in x["body"]]
        if len(finished_posts) != 1:
            self.errors.append(f"expected 1 finished result posted, found {len(finished_posts)}")
        else:
            body = finished_posts[0]["body"]
            m = MARKER.search(body)
            if not m:
                self.errors.append("posted issue has no result block")
            else:
                r = json.loads(m.group(1))
                for key in ("resultId", "lessonId", "words", "events", "typed", "toneConfusions", "feedback", "summary", "article", "timing", "warmup"):
                    if key not in r:
                        self.errors.append(f"posted result is missing {key}")
                if (r.get("feedback") or {}).get("wantNext") != "numbers and prices at the market":
                    self.errors.append("feedback was not included in the posted result")
                if len(body) > 60000:
                    self.errors.append(f"issue body is {len(body)} characters, close to GitHub's limit")

        page.evaluate("""() => {
            const d = JSON.parse(localStorage.getItem('vw-deck'));
            for (const k of Object.keys(d)) d[k].due = Date.now() - 1000;
            localStorage.setItem('vw-deck', JSON.stringify(d));
            location.hash = '#/x';
            location.hash = '#/';
        }""")
        page.wait_for_selector(".review-card.is-due, .cover-meta:has-text('due words')")
        self.first(page, "home-due")
        # While an issue is waiting its due words come back inside it, so the home page has no review box; the cover
        # says how many come back. The review desk is still reached by its address (and from the home page once every
        # issue is played).
        if page.locator(".review-card .btn").count():
            page.click(".review-card .btn")
        else:
            if "due words" not in page.inner_text(".cover-meta"):
                self.errors.append("the home page neither offers a review nor says the due words come back inside the issue")
            page.evaluate("location.hash = '#/review'")
        if self.play_session(page, "review"):
            page.wait_for_selector(".send-status:not([data-state=sending])")
        if len([x for x in self.posts if MARKER.search(x["body"]) and '"partial": true' not in x["body"]]) != 2:
            self.errors.append(f"expected 2 finished results after the review, found {len(self.posts)} posts")

        if self.review_issue:
            page.evaluate("""() => {
                const d = JSON.parse(localStorage.getItem('vw-deck') || '{}');
                for (const k of Object.keys(d)) d[k].due = Date.now() - 1000;
                localStorage.setItem('vw-deck', JSON.stringify(d));
            }""")
            before = self.seen_types
            self.seen_types = set()
            page.evaluate(f"location.hash = '#/lesson/{self.review_issue['id']}'")
            if self.play_session(page, "review-issue"):
                page.wait_for_selector(".send-status:not([data-state=sending])")
            for kind in ["feature", "listen", "match", "dialogue", "situation", "say", "speed", "results"] + (["tray"] if any(x.get("tray") for x in self.review_issue.get("situations", [])) else []) + (["who"] if any(x.get("optionPictures") for x in self.review_issue.get("situations", [])) else []) + (["clock"] if any(x.get("clock") for x in self.review_issue.get("situations", [])) else []):
                if kind not in self.seen_types:
                    self.errors.append(f"review issue never showed a {kind} step")
            if "meet" in self.seen_types:
                self.errors.append("review issue introduced a new word")
            self.seen_types |= before
            if len([x for x in self.posts if MARKER.search(x["body"]) and '"partial": true' not in x["body"]]) != 3:
                self.errors.append(f"expected 3 finished results after the review issue, found {len(self.posts)} posts")

        posted = [json.loads(m.group(1)) for m in (MARKER.search(x["body"]) for x in self.posts) if m]
        OUT.mkdir(exist_ok=True)
        (OUT / f"{self.slug}-posted.json").write_text(json.dumps(posted, ensure_ascii=False, indent=1), encoding="utf-8")

        page.click("[data-act=home]")
        page.wait_for_selector(".home")
        self.first(page, "home-after")
        if not page.locator(".rank-line").count():
            self.errors.append("the home page has no rank line for word milestones")
        page.evaluate("location.hash = '#/milestones'")
        page.wait_for_selector(".milestones-page")
        if page.locator(".seal-slot").count() < 10:
            self.errors.append("the Milestones page does not show the seals")
        self.first(page, "milestones")
        page.evaluate("location.hash = '#/'")
        page.wait_for_selector(".home")
        if not page.locator(".ask-link").count():
            self.errors.append("the home page has no link to Ask")
        page.evaluate("location.hash = '#/words'")
        page.wait_for_selector(".word-list")
        self.first(page, "words")
        self.check_ask_page(page)
        self.check_talk(page)
        expected = page.evaluate(STATE_JS)
        self.second_device(p, browser, expected)
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-shots", action="store_true", help="skip screenshots")
    parser.add_argument("--lesson", help="lesson id to play (default: the newest)")
    parser.add_argument("--device", action="append", help="only these devices (repeatable)")
    args = parser.parse_args()
    index = json.loads((WEB / "lessons" / "index.json").read_text(encoding="utf-8"))["lessons"]
    entry = next((e for e in index if e["id"] == args.lesson), None) if args.lesson else index[-1]
    if not entry:
        print(f"no lesson {args.lesson!r}")
        return 1
    load = lambda e: json.loads((WEB / "lessons" / e["file"]).read_text(encoding="utf-8"))
    lesson = load(entry)
    review_issue = None
    if lesson.get("reviewOnly"):
        review_issue = lesson
        lesson = next(load(e) for e in reversed(index) if not load(e).get("reviewOnly"))
        print(f"playing {lesson['id']}: {lesson['title']}, then the review issue {review_issue['id']}: {review_issue['title']}")
    else:
        print(f"playing {lesson['id']}: {lesson['title']}")
    failed = False
    with sync_playwright() as p:
        for name, scheme, shots in DEVICES:
            if args.device and name not in args.device:
                continue
            run = Run(name, scheme, shots and not args.no_shots, lesson, review_issue)
            run.run(p)
            status = "ok" if not run.errors else "FAILED"
            print(f"{name} ({scheme}): {status}, {len(run.posts)} issues posted")
            for e in run.errors:
                print(f"  {e}")
            failed = failed or bool(run.errors)
    if not args.no_shots:
        print(f"screenshots in {OUT}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
