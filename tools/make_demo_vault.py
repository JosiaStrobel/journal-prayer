"""Create or refresh a demo vault with invented English content (README and catalog screenshots).

Usage: .venv/bin/python tools/make_demo_vault.py <vault> [--today YYYY-MM-DD] [--write]

Without --write only the planned changes are printed (dry run). The vault folder must not exist
yet, or must carry the marker file `.demo-vault` from an earlier run; then generated files are
rewritten where they differ (other files stay untouched). The plugin build (main.js, manifest.json,
styles.css) is copied from this repository. All dates are relative to --today (default: today).
All names and texts are invented.
"""

from __future__ import annotations

import argparse
import json
import random
import re
import sys
from datetime import date, timedelta
from pathlib import Path

#region ---constants---

PLUGIN_ID = "journal-prayer"
PLUGIN_DIR = Path(__file__).resolve().parent.parent
PLUGIN_FILES = ("main.js", "manifest.json", "styles.css")
MARKER = ".demo-vault"
SEED = 7

SETTINGS = {
    "schemaVersion": 2,
    "journalFolder": "Journal",
    "eventFolder": "Journal/events",
    "sections": [
        {"id": "dream", "heading": "Dream", "hint": "What did you dream?"},
        {"id": "thoughts", "heading": "Thoughts", "hint": "What is on your mind?"},
        {"id": "prayer", "heading": "Prayer", "hint": "Answered prayers, impressions while praying"},
        {"id": "bible", "heading": "Bible", "hint": "Verses that spoke to you"},
        {"id": "evening", "heading": "Review of the day",
         "hint": "How was your day? What are you thankful for?"},
    ],
    "prayerFolder": "prayer",
    "prayerLists": ["Family", "Friends", "Church", "Mission"],
    "prayerLogFolder": "prayer-log",
    "prayerTitle": "Prayer: {name}",
    "dateFormat": "dd YYYY-MM-DD",
    "titleFormat": "dddd, MMMM D, YYYY",
    "linkedDayLogs": [{"label": "Run log", "folder": "runlog"}],
}

HEADINGS = [s["heading"] for s in SETTINGS["sections"]]

#endregion

#region ---journal---

# Day offset (0 = today) -> sections; "{d:-3}" in a text becomes the date three days before today.
JOURNAL: dict[int, dict[str, str]] = {
    0: {
        "Dream": "I was on a train through the mountains, and every station had the name of a friend.",
        "Thoughts": "First full day at the lake. The kids were in the water before breakfast.\n\n"
                    "I want to keep the mornings slow this week: coffee on the jetty, no phone.",
        "Prayer": "- ✅ Answered: [[prayer_maya|Prayer: Maya]] – New job\n"
                  "\t- She signed the contract today and starts in January.\n"
                  "- 💡 [[prayer_jonas|Prayer: Jonas]] – Isaiah 41:10 came to mind",
        "Bible": "- Read: Psalm 23, John 15\n\n"
                 "> I am the vine. You are the branches. He who remains in me and I in him bears "
                 "much fruit, for apart from me you can do nothing. (John 15:5, WEB)",
        "Review of the day": "Long walk around the lake, pancakes for dinner. Thankful for "
                             "unhurried time together.",
    },
    1: {
        "Thoughts": "Packing day. Somehow the car is always too small.",
        "Review of the day": "Arrived late, but the cabin is lovely.",
    },
    2: {
        "Thoughts": "Last day at work before the holiday. Handed over the open tickets.",
        "Prayer": "- 💡 [[prayer_youth_group|Prayer: Youth group]] – Encourage the leaders",
    },
    4: {
        "Dream": "Something about a library with doors instead of books.",
        "Bible": "- Read: Psalm 121",
        "Review of the day": "Small group evening, good talk about patience.",
    },
    5: {"Thoughts": "Rainy day. Finished the book about the history of the city."},
    7: {
        "Thoughts": "Choir rehearsal for the Christmas service.",
        "Review of the day": "Tired, but happy. Grandma called.",
    },
    9: {"Dream": "Flying over the old school.", "Bible": "- Read: Philippians 4"},
    10: {"Review of the day": "Helped Ben move his furniture. Pizza on the floor of the new flat."},
    12: {
        "Thoughts": "Planning the week at the lake. Lists, lists, lists.",
        "Prayer": "- ✅ Answered: [[prayer_grandma_rose|Prayer: Grandma Rose]] – Good test results",
    },
    15: {"Bible": "- Read: Matthew 6", "Review of the day": "Quiet Sunday afternoon."},
    18: {"Thoughts": "First snow of the year!"},
    21: {"Dream": "A boat without oars, but it moved anyway.",
         "Review of the day": "Long call with Clara in Peru."},
    25: {"Thoughts": "Started reading through the Psalms again."},
    30: {"Review of the day": "Youth group game night, 23 teenagers and far too much popcorn."},
    37: {"Thoughts": "Autumn leaves everywhere. Raked the garden with the kids."},
}

EVENTS = [
    ("Week at the lake", -1, 5, "A week in a cabin by the lake with the whole family."),
    ("Youth retreat", -32, -30, "Weekend in the mountains with the youth group."),
    ("Summer camp", -160, -153, "Kids camp at the river, helped in the kitchen team."),
]

# Short entries every 1–5 days before the hand-written ones (calendar, timeline, search).
FILLER_DAYS = (40, 490)
FILLER = [
    ("Thoughts", "Quiet morning with a cup of tea and the Psalms."),
    ("Thoughts", "Busy week at work, but good conversations in between."),
    ("Thoughts", "Worked in the garden all afternoon. The tomatoes are finally red."),
    ("Thoughts", "Read a chapter about prayer and patience, worth reading again."),
    ("Dream", "A house with many rooms, and in every room someone was singing."),
    ("Dream", "I missed a bus, and then the whole city started walking with me."),
    ("Prayer", "Prayed for the families on our street during the evening walk."),
    ("Prayer", "Thankful for an answered prayer: the car repair was cheaper than feared."),
    ("Bible", "- Read: Psalm 46\n\n> Be still, and know that I am God. (Psalm 46:10, WEB)"),
    ("Bible", "- Read: Romans 8"),
    ("Bible", "- Read: Matthew 5, the sermon on the mount"),
    ("Review of the day", "Bike ride with the kids, ice cream on the way home."),
    ("Review of the day", "Dinner with friends from church, laughed a lot."),
    ("Review of the day", "Tired after a long day. Thankful for a quiet evening."),
    ("Review of the day", "Visited Grandma Rose, she showed us old photos."),
]

RUN_DAYS = {0: 5.2, 2: 8.0, 4: 5.1, 7: 10.4, 9: 6.3, 12: 5.0}

#endregion

#region ---prayer---

# (list, name, own cycle, paused, requests, impressions); request = (state, text, age in days,
# extra lines). States: " " open, "x" answered (today), "?" ask, "-" archived.
PRAYER = [
    ("Family", "Mum and Dad", "", False, [(" ", "Health and strength for the winter", 50, [])], []),
    ("Family", "Anna", "", False, [
        (" ", "Exams in February", 40, ["\t- 🔄 {d:-6} Started a study group"]),
        (" ", "Wisdom about where to live next year", 20, [])], []),
    ("Family", "Ben", "", False, [(" ", "Settling into the new flat", 15, [])], []),
    ("Family", "Grandma Rose", "", False, [
        ("x", "Good test results", 30, ["\t- ✅ {d:-12} All results fine"]),
        (" ", "Joy and visitors", 30, [])], []),
    ("Friends", "Maya", "", False, [
        ("x", "New job", 60, ["\t- ✅ {d:0} She starts in January"])],
     ["- {d:-20} Psalm 37:5 for her job search [shared:: {d:-18}]"]),
    ("Friends", "Jonas", "", False, [
        (" ", "Courage after the move", 35, []),
        ("?", "Talk with his boss", 25, [])],
     ["- {d:0} Isaiah 41:10 came to mind [share:: open]"]),
    ("Friends", "Lena and Tom", "", False, [(" ", "Their baby due in March", 45, [])], []),
    ("Friends", "Samuel", "", False, [(" ", "Healing of his knee", 30, [])], []),
    ("Friends", "Grace", "", False, [(" ", "Peace in the family", 55, [])], []),
    ("Church", "Youth group", "", False, [
        (" ", "Leaders with energy and wisdom", 60, []),
        (" ", "New teenagers who came in autumn", 25, [])], []),
    ("Church", "Worship team", "", False, [(" ", "Unity and joy in rehearsals", 40, [])], []),
    ("Church", "Pastor Daniel", "", False, [(" ", "Rest over Christmas", 20, [])], []),
    ("Church", "Small group", "", False, [(" ", "Deeper friendships", 50, [])], []),
    ("Church", "Our city", "mon, thu", False, [(" ", "The homeless shelter in winter", 30, [])], []),
    ("Mission", "Clara in Peru", "", False, [
        (" ", "Visa renewal", 30, ["\t- 🔄 {d:-21} Papers handed in"])], []),
    ("Mission", "Bible translation team", "", False, [(" ", "Health of the team", 60, [])], []),
    ("Mission", "Mission hospital", "2w", False, [(" ", "Doctors for the new ward", 45, [])], []),
    ("Mission", "Former neighbours", "", True, [(" ", "Good start abroad", 90, [])], []),
]

UMLAUTS = {"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"}

#endregion


def fill_dates(text: str, today: date) -> str:
    """Replace `{d:<offset>}` with the ISO date `offset` days from today."""
    return re.sub(r"\{d:(-?\d+)\}", lambda m: (today + timedelta(int(m.group(1)))).isoformat(), text)


def prayer_file(name: str) -> str:
    """File stem of a prayer note, as the plugin derives it."""
    lower = "".join(UMLAUTS.get(c, c) for c in name.lower())
    return "prayer_" + re.sub(r"[^a-z0-9]", "_", lower)


def journal_files(today: date) -> dict[str, str]:
    """Journal notes, event notes and run logs."""
    files: dict[str, str] = {}
    for offset, sections in JOURNAL.items():
        day = today - timedelta(offset)
        body = "\n\n".join(f"## {h}\n\n{fill_dates(t, today)}" for h, t in sections.items())
        files[f"Journal/{day.year}/{day.isoformat()}.md"] = f"---\njournal-schema: 1\n---\n{body}\n"
    rng = random.Random(SEED)
    offset = FILLER_DAYS[0]
    while offset < FILLER_DAYS[1]:
        day = today - timedelta(offset)
        picks = rng.sample(FILLER, rng.choice((1, 1, 2)))
        picks.sort(key=lambda p: HEADINGS.index(p[0]))
        body = "\n\n".join(f"## {h}\n\n{t}" for h, t in picks)
        files[f"Journal/{day.year}/{day.isoformat()}.md"] = f"---\njournal-schema: 1\n---\n{body}\n"
        offset += rng.randint(1, 5)
    for title, start, end, text in EVENTS:
        s, e = today + timedelta(start), today + timedelta(end)
        files[f"Journal/events/{title}.md"] = (
            f'---\ntitle: "{title}"\nevent-start: {s.isoformat()}\nevent-end: {e.isoformat()}\n'
            f"---\n{text}\n"
        )
    for offset, km in RUN_DAYS.items():
        day = today - timedelta(offset)
        files[f"runlog/{day.year}/{day.isoformat()}.md"] = f"- {km} km, {round(km * 6)} min\n"
    return files


def prayer_note(entry: tuple, today: date) -> str:
    """Content of one prayer note."""
    lst, name, cycle, paused, requests, impressions = entry
    head = [f'title: "Prayer: {name}"', "aliases:", f'  - "Prayer: {name}"', "prayer-schema: 1",
            f"prayer-list: {lst}"]
    if cycle:
        head.append(f"prayer-cycle: {cycle}")
    if paused:
        head.append("prayer-paused: true")
    fields = {"x": "answered", "?": "ask", "-": "archived"}
    lines: list[str] = []
    for state, text, age, extra in requests:
        created = (today - timedelta(age)).isoformat()
        line = f"- [{state}] {text} [created:: {created}]"
        if state in fields:
            done = re.search(r"\{d:(-?\d+)\}", "".join(extra))
            closed = today + timedelta(int(done.group(1)) if done else -age // 2)
            line += f" [{fields[state]}:: {closed.isoformat()}]"
        lines += [line, *(fill_dates(x, today) for x in extra)]
    if impressions:
        lines += ["", "## Impressions", "", *(fill_dates(x, today) for x in impressions)]
    return "---\n" + "\n".join(head) + "\n---\n" + "\n".join(lines) + "\n"


def prayer_log(today: date, days: int = 70) -> tuple[str, dict[str, int]]:
    """Simulated log: rounds per list, 1–2 notes a day; returns the log and open notes per list."""
    rng = random.Random(SEED)
    lines: list[str] = []
    open_left: dict[str, int] = {}
    for lst in SETTINGS["prayerLists"]:
        members = [prayer_file(e[1]) for e in PRAYER if e[0] == lst and not e[2] and not e[3]]
        open_now: list[str] = []
        for offset in range(days, -1, -1):
            if not open_now:
                open_now = members.copy()
            if rng.random() < 0.25:
                continue
            for _ in range(rng.choice((1, 1, 2))):
                if open_now and len(open_now) > (2 if offset < 3 else 0):
                    pick = open_now.pop(rng.randrange(len(open_now)))
                    lines.append(f"{(today - timedelta(offset)).isoformat()} [[{pick}]]")
        open_left[lst] = len(open_now)
    for e in PRAYER:
        if e[2]:
            step = 3 if "mon" in e[2] else 14
            lines += [f"{(today - timedelta(o)).isoformat()} [[{prayer_file(e[1])}]]"
                      for o in range(days, 0, -step)]
    lines.sort(key=lambda line: line[:10])
    return "---\nprayer-log-schema: 1\n---\n" + "\n".join(lines) + "\n", open_left


def demo_files(today: date) -> dict[str, bytes]:
    """All generated files of the demo vault, by vault-relative path."""
    text = journal_files(today)
    for entry in PRAYER:
        text[f"prayer/{prayer_file(entry[1])}.md"] = prayer_note(entry, today)
    text["prayer-log/Computer.md"], _ = prayer_log(today)
    text[".obsidian/community-plugins.json"] = json.dumps([PLUGIN_ID]) + "\n"
    text[f".obsidian/plugins/{PLUGIN_ID}/data.json"] = json.dumps(SETTINGS, indent=2) + "\n"
    text[MARKER] = "Generated by journal-prayer tools/make_demo_vault.py; content is invented.\n"
    files = {path: content.encode() for path, content in text.items()}
    for name in PLUGIN_FILES:
        files[f".obsidian/plugins/{PLUGIN_ID}/{name}"] = (PLUGIN_DIR / name).read_bytes()
    return files


def main() -> int:
    """Check the target, then print or write the changed files."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("vault", type=Path)
    parser.add_argument("--today", type=date.fromisoformat, default=date.today())
    parser.add_argument("--write", action="store_true", help="write files (default: dry run)")
    args = parser.parse_args()
    vault: Path = args.vault.expanduser().resolve()
    if vault.exists() and not (vault / MARKER).is_file():
        print(f"Error: {vault} exists and is no demo vault (no {MARKER}).", file=sys.stderr)
        return 1
    if not vault.parent.is_dir():
        print(f"Error: parent folder {vault.parent} does not exist.", file=sys.stderr)
        return 1
    missing = [n for n in PLUGIN_FILES if not (PLUGIN_DIR / n).is_file()]
    if missing:
        print(f"Error: plugin build missing ({', '.join(missing)}); run npm run build.",
              file=sys.stderr)
        return 1
    changed = [(p, c) for p, c in sorted(demo_files(args.today).items())
               if not (vault / p).is_file() or (vault / p).read_bytes() != c]
    for path, content in changed:
        state = "update" if (vault / path).exists() else "create"
        print(f"{state}: {path}")
        if args.write:
            (vault / path).parent.mkdir(parents=True, exist_ok=True)
            (vault / path).write_bytes(content)
    _, open_left = prayer_log(args.today)
    print(f"Open in current round: {open_left}")
    verb = "Wrote" if args.write else "Dry run, would write"
    print(f"{verb} {len(changed)} file(s) in {vault} (today = {args.today}).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
