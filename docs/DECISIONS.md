# Decision log

Lightweight ADR-style log: one entry per decision, newest at the bottom. When a
decision is revisited, add a new entry that supersedes the old one — don't rewrite
history.

## 001 — Three user tiers, one engine (2026-07)

**Decision:** Design for three prioritized use cases: (1) fluent English readers
pre-learning literary vocabulary — the v1 target; (2) L2 learning from real media
(e.g., Dutch podcast transcripts); (3) future: programming/library docs.
**Why:** They share the same core loop (extract → drill → schedule). Tier 3 is
design-only for now, but no architectural choice may preclude it.

## 002 — The learning unit is a policy-defined "item", not a word (2026-07)

**Decision:** Ingestion applies a per-language extraction policy that decides what
an item is: lemmas for fluent-English mode, exact surface forms for L2 mode,
methods/functions for future code mode. Downstream code treats items as opaque.
**Why:** A fluent reader conjugates intuitively, so lemmas avoid drilling
`run/ran/running` separately. An L2 beginner should learn only what the source
actually says ("was", not the whole paradigm) to keep learning targeted;
conjugations emerge from input volume. Making this a policy keeps the tiers from
forcing incompatible pipelines.

## 003 — `language` is a namespace that includes programming languages (2026-07)

**Decision:** `python` (or `pandas-docs`, etc.) is just another `language` value on
items and sources.
**Why:** Tier 3 then needs only a new extraction policy and a new embedding
source — zero schema or engine changes.

## 004 — SQLite over JSON saves (2026-07)

**Decision:** One SQLite database file (stdlib `sqlite3`) behind a thin storage
module; no ORM.
**Why:** The model is relational from day 1 — occurrences with context sentences
(~80k tokens for one novel), cached definitions, multiple profiles, and an
append-only review log. JSON handles the profile save alone, but retrofitting the
rest later is the expensive path. SQLite adds no dependency and keeps everything
in one file.

## 005 — Scheduler behind an interface, owning an opaque state blob (2026-07)

**Decision:** A `Scheduler` protocol (`next_items`, `record_review`); per-item
scheduler state is an opaque JSON blob in `item_state.scheduler_state`, with
`due_at` as the only scheduler output core code reads. Default algorithm: SM-2.
**Why:** The scheduler must be swappable without touching other code — the
long-term idea is an RL scheduler personalized per player. "Ebbinghaus curve" is a
concept, not an algorithm; SM-2 is the simple, battle-tested stand-in until then.
The opaque blob means swapping algorithms is config, not a migration.

## 006 — Append-only review log from day 1 (2026-07)

**Decision:** Every answer is recorded as an event (timestamp, exercise, response,
correct, latency) in `review_log`, never overwritten.
**Why:** A future RL/personalized scheduler needs per-review history as training
data; aggregate state can't be un-aggregated later. Recording it now is nearly
free.

## 007 — Offline-first, free-only definition chain (2026-07)

**Decision:** Definition lookup: WordNet (offline) → local `senses` cache → free
keyless API (dictionaryapi.dev), with API results cached so each word is fetched
at most once. The project uses no paid sources or APIs, ever.
**Why:** PreLexy must be entirely free and usable offline. WordNet is weak on
rare/literary words, so the cached fallback matters; Wiktionary extracts
(kaikki.org) are the noted upgrade path and the likely bilingual source for L2
mode.

## 008 — Dictionary-membership as the noise filter (2026-07)

**Decision:** A candidate item must be found in the dictionary chain to be
offered as vocabulary; unknown tokens are quarantined, and deep OCR repair is out
of scope.
**Why:** The committed Dorian Gray scan is imperfect OCR ("|" for "I", etc.).
Membership filtering removes that garbage as a side effect of a check we need
anyway; input text quality remains the user's responsibility, not core scope.

## 009 — wordfreq for rarity ranking; Zipf score stored in item metadata (2026-07)

**Decision:** Candidates are ranked by wordfreq's Zipf frequency scale (rarest
first), computed once at ingest and stored in `items.metadata` as
`{"zipf": …}`. wordfreq is added as a dependency (pip).
**Why:** Modern spaCy models no longer ship lexeme probabilities and WordNet
has no frequency data, so a frequency source is needed. wordfreq is free,
offline (data bundled), and covers Dutch and many other languages — so the
same ranking works for tier 2. Storing the score at ingest keeps later queries
free of the dependency.

## 010 — Distractors: similarity ceiling, not a band; offline glosses only (2026-07)

**Decision:** Distractor selection uses only an upper similarity bound
(near-synonym exclusion); plausibility comes from matching POS and picking
pool words closest in rarity to the target. Distractor glosses are resolved
through the offline chain only (`allow_api=False`), and a question may have
fewer than four options while the store is small. Supersedes the
"similarity band" proposal in 003-era DESIGN drafts.
**Why:** A similarity floor empties the candidate pool in young databases
and adds nothing POS+rarity matching doesn't already give; the upper bound
is the part that protects fairness. Allowing API calls for pool words would
fire dozens of HTTP requests per question for marginal gain — the API stays
reserved for the one word being asked about.

## 011 — Session semantics (2026-07)

**Decision:** The review log stores the chosen gloss text as the response
(not an option index). Words for which no question can be built (no
definition anywhere, or no distractors) are auto-suspended so they stop
being served. The scheduler seam ships in phase 3 with a placeholder
(SimpleScheduler: missed words first, then new rarest-first, one correct
answer graduates a word) so the session loop runs against the real
interface before SM-2 lands.
**Why:** The gloss text keeps the log self-contained — a future RL scheduler
can see *which* distractor fooled the player even if options are regenerated
differently later. Auto-suspension prevents definition-less words from being
re-served and re-skipped forever. Building the session against the protocol
from day one is what makes phase 4 a drop-in.

## 012 — Binary SM-2 adaptation as the default scheduler (2026-07)

**Decision:** SM2Scheduler adapts classic SM-2 to PreLexy's binary outcomes:
a correct answer advances the interval ladder (1 day, 6 days, then
interval × ease) and raises ease by 0.1; a miss resets repetitions and
schedules the word for tomorrow, leaving ease unchanged (as original SM-2
does for sub-3 quality grades). Ease floor 1.3. Status becomes "known" at
the third consecutive success, but due dates alone drive what gets served.
Rows written before spacing existed (due_at NULL, status "learning") count
as immediately due. The swap from SimpleScheduler touched only the one line
in `play` that names the scheduler — the modularity requirement holds.
**Why:** SM-2's 0–5 quality grades don't fit a four-option MCQ; the binary
mapping keeps the algorithm's behaviour (growing intervals, ease
personalisation per word) without inventing fake grades. Anything cleverer
(FSRS, RL personalisation) plugs into the same seam later, trained on the
review log.

## 013 — Distractors: similarity band over all of WordNet; rarity removed (2026-07)

**Decision:** Distractor candidates are sampled from all single-word WordNet
lemmas of the target's POS and selected purely by embedding similarity inside
a (floor, ceiling) band; rarity no longer participates. Fallback when
similarity is unavailable for a pair: random same-POS candidates. Supersedes
010 (ceiling-only, store-pool, rarity-matched).
**Why:** The first real playtest showed the store-pool + rarity approach
collapses: ultra-rare literary words tie at zipf 0, so the "closest in
rarity" neighbors were always the same alphabetically-first words — which
were also the session's own words, making questions solvable by elimination.
The decisive argument against rarity: the player never sees the distractor
word, only its definition, so the hidden word's rarity contributes nothing
to how tempting its gloss is. Domain-plausibility comes from embedding
closeness — the original design intent, now viable because the WordNet-wide
pool is large enough for a similarity floor. (Owner ruling, 2026-07-06.)

## 014 — Config file; new-word ratio trumps the review backlog (2026-07)

**Decision:** A TOML config file at `$XDG_CONFIG_HOME/prelexy/config.toml`
(auto-created with commented defaults) holds `session_length` and
`new_ratio`; CLI flags override it per session. In session composition,
`new_ratio` reserves slots for new words even when a review backlog exists;
when either pool runs short the other fills the gap. New-word ordering
shuffles rarity ties per session (seedable rng) instead of falling back to
alphabetical order.
**Why:** The playtest showed a matured backlog can fill an entire session
with the exact same words — technically correct scheduling, terrible
manners. The owner wants these knobs tweakable between sessions without
editing code; stdlib `tomllib` keeps it dependency-free. Tie shuffling fixes
the "every fresh database serves 'accurse' first" determinism that zipf-0
ties created.

## 015 — Pronunciation-on-demand via the OS speech engine (2026-07)

**Decision:** Word pronunciation joins the scope (the ROADMAP audio
exclusion now covers only audio *beyond* pronunciation). `p` at the answer
prompt speaks the current word; `prelexy say <word>` works outside
sessions. Implementation: the operating system's own engine — macOS `say`,
Windows SAPI via PowerShell, Linux `espeak-ng`/`espeak` — through
subprocess, no new Python dependencies, graceful install hint when absent.
**Why:** "I don't even know how to pronounce that" was a real playtest
friction, and googling a word mid-quiz reveals its definition. OS engines
are free and offline, matching the project constraints; quality is
good enough for single words. Future upgrade: cached human recordings from
Wiktionary.

## 016 — Minimal channel-based debug facility (2026-07)

**Decision:** One tiny module (`prelexy/debug.py`): `log(channel, message)`
prints dimmed to stderr only when enabled via `prelexy --debug` or
`PRELEXY_DEBUG=1`. Channels are bare strings per subsystem; no logging
framework, no levels, no registration.
**Why:** Playtest debugging (distractor quality) needed visibility into
selection internals, and more subsystems will need the same as the game
grows (owner request: keep it expandable). Stderr keeps game output and
pipes clean; the no-ceremony design means adding diagnostics anywhere is a
one-liner, which is what makes it likely to actually happen.

## 017 — Distractor similarity measured between definitions, not words (2026-07)

**Decision:** The band applies to `text_similarity(correct_gloss,
candidate_gloss)` — averaged content-token vectors of the definition
texts — instead of word-vector similarity of the hidden words. Glosses that
name the target word are excluded. Band bounds moved to provisional
0.45/0.85 pending calibration with `--debug` scores from real play.
**Why:** Owner's vector check confirmed 5 of 6 rare targets have no lexeme
vector in `en_core_web_md`, so word-level scoring silently degraded to the
random fallback for almost every question — the band never applied. Gloss
text is ordinary prose (near-total vector coverage), and it is what the
player actually reads: definition confusability IS the question's
difficulty. This also supersedes the word-level near-synonym ceiling —
near-synonyms have near-identical definitions.

## 018 — Distractors sampled from the hardest-available pool (2026-07)

**Decision:** The full candidate scan is scored and sorted; distractors are
sampled at random from the 10 highest-scoring candidates (in-band ones
preferred, most-similar-available when the floor leaves fewer than three).
Replaces first-three-in-band selection.
**Why:** Debug scores from real play showed first-found selection settling
at the weak end of the band (scans stopping after 5–15 candidates at
scores ~0.45–0.6), keeping questions too easy. Owner ruling: keep options
random between sessions but make them as difficult as available; the
top-10 pool does both, and it makes the floor a soft preference rather
than a cliff.

## 019 — Config: absolute word quotas + the distractor band (2026-07)

**Decision:** The config file now holds `new_words` (default 7) and
`seen_words` (default 3) — absolute per-session quotas replacing
`session_length` + `new_ratio` — plus `similarity_floor` and
`similarity_ceiling`. CLI flags `--new`/`--seen` override per session;
retired keys in existing config files are ignored. `config.DEFAULTS` is the
single source for the built-in band values (mcq reads its constants from
it). Supersedes the knob set in 014 (the trumps-backlog and refill
semantics stay).
**Why:** Owner ruling: two absolute counts are more direct than a total
plus a ratio, and the band belongs in config because tuning it is an
ongoing playtest activity — with `--debug` providing the scores to tune by.

## 020 — Claude Code guardrails: CLAUDE.md + Approved-only backlog (2026-07)

**Decision:** Working rules for AI sessions live in `CLAUDE.md` (branch
discipline, scope rules, rulings-are-law, free/offline constraints, seam
protection, conventions). `docs/BACKLOG.md` holds the work queue in three
sections — autonomous sessions implement **Approved items only**; new ideas
go to Proposed as text; Deferred items are owner-parked and untouchable.
`.claude/session-setup.sh` makes fresh sandboxes test-capable; the
`.claude/settings.json` permission rules (allow the test/run/commit loop,
deny any push to main and force pushes) are applied by the owner directly,
since an agent should not write its own permission grants.
**Why:** The owner wants sessions running unattended without drifting off
topic or off rules. Rule drift, scope drift, and capability-gap drift each
get a mechanism; the Approved-only rule mirrors how owner and agent already
work (agent proposes, owner rules).

## 021 — Rolling context capture (2026-07)

**Decision:** Context relevant to future sessions or a different agent is
written into the repo as it surfaces, in the same unit of work — chat is
not storage. Prefer the existing file whose purpose fits (routing table in
CLAUDE.md); create a new file only when nothing fits, with a clear purpose
statement at the top.
**Why:** Owner ruling. A conversation's context window is ephemeral and
agent-specific; the repo is the only memory that transfers. The one-time
capture of 2026-07-06 (journal, verification ledger, field notes) closed a
~15% context gap that would otherwise silently reopen with every new
session.

## 022 — Band calibration verdict: keep 0.45/0.85, add a synonym guard (2026-07)

**Decision:** The 2026-07-06 playtest data confirms the band values
(in-band counts 31–341 per 500 scanned, pool always filled, sampled scores
0.53–0.85, two genuine misses in ten). The 'gleefulness'-for-'joyousness'
problem is not a band problem: they are WordNet *cousins* whose glosses
are worded differently, so no similarity threshold separates them fairly.
Instead, pool candidates now pass a tight relation guard
(`definitions.synonym_conflict`): excluded when they share a lemma with
any synset of the target (sagacious/sapient, joy/delight) or are a direct
hypernym/hyponym (dog/puppy). Cousin pairs remain a documented residual.
**Why:** A shared-ancestor check that would catch cousins also excludes
fair hard distractors across entire semantic fields (all emotions, all
colors). The tight guard removes real unfairness with near-zero false
positives; band movement was evaluated against the data and rejected —
lowering the ceiling below 0.716 would discard the genuinely good
distractors observed between 0.72 and 0.85.

## 023 — v2 glosses via the Open Multilingual Wordnet; lemma fallback (2026-07)

**Decision:** Non-English words are glossed through OMW (`nltk`,
`synsets(word, lang='nld')`): the synsets are language-independent, so
`.definition()` is already the English gloss the learner needs. The same
`lang` parameter powers the distractor pool (`all_lemma_names`) and the
synonym guard (`lemma_names(lang)`). Because L2 items keep their surface
form ("liep") while dictionaries key on lemmas ("lopen"), `ensure_sense`
falls back to the item's lemma when the surface form has no entry. Gloss
similarity always uses the *English* vectors regardless of session
language, since options are strong-language text. The membership noise
gate for non-English uses wordfreq (zipf > 0) — OMW is too thin to gate on.
**Why:** Sandbox spike (2026-07-06): OMW Dutch coverage is 6/10 on a
common-word sample — solid nouns/verbs (37k/5.6k lemmas), thin adjectives
(1.1k; "mooi", "gezellig" missing). Free, offline, zero new dependencies,
and reuses the entire existing machinery. The gaps are the documented
residual: a kaikki.org Wiktionary importer supplements real ingested items
(next item), and words with no gloss anywhere auto-suspend as designed.

## 024 — v3 rulings: whole-corpus default, cross-corpus pools, line-after (2026-07)

**Decision (owner rulings on the v3 design spike):** (1) Ingestion
defaults to the ENTIRE documentation corpus (whole Python stdlib); an
optional module filter narrows scope — filtering is the option, not the
default. (2) The distractor pool spans all ingested code languages by
default (Python + Java together maximizes difficulty); restricting to one
language is the user's choice. (3) The signature/source line is shown
only AFTER answering, exactly like natural-language context sentences.
(4) The registry `kind` split (natural | code) is approved. Python is the
test corpus, as English is for v1 and Dutch for v2.
**Why:** The owner's use case is "import everything and start
memorizing" — a big pool is precisely what makes distractors hard, and
scarce distractors were the concern with per-module imports. Showing the
source line up front would give answers away (same reasoning as ruling
011's context-after-answer).

## 025 — Adopt the template's Python toolchain; conda stays for the owner (2026-08)

**Decision:** PreLexy declares its dependencies in `pyproject.toml` with a
committed `uv.lock`, and adopts the template's ruff and mypy configuration —
including `strict = true`, which the whole project now passes. CI runs the
template's `.github/workflows/ci.yml`; the old `tests.yml` is retired.
`environment.yml` stays as the owner's conda environment and is kept in step
by hand. Two deliberate divergences from the rendered template: the package
stays at `prelexy/` rather than moving to `src/`, and `requires-python` stays
`>=3.11` rather than the template's `>=3.12`.
**Why:** The template's CI is the gate machinery the project wants, and it
runs `uv sync --locked` plus ruff/mypy — none of which existed here, which is
why the adoption in 024 declined those files. Declining them permanently was
not viable: copier treats a declined file as deleted and never restores it, so
the project would have kept diverging from every future template release.
Strict mypy was chosen over a laxer scope (owner ruling, 2026-08-14) precisely
so `pyproject.toml` needs no per-module escapes to maintain. Moving 17 modules
into `src/` and bumping the runtime are real changes to the project rather than
consequences of adopting a template, so both were left alone.
**Residual:** none in the workflow. The suite needs the WordNet/OMW corpora on
disk — prelexy fetches them lazily, but `tests/conftest.py` blocks outbound
sockets, so a lazy fetch inside a test fails. That requirement is met by a root
`conftest.py`, which ensures the corpora once at startup before any test's
monkeypatch is active. The root path is deliberate: the template ships
`tests/conftest.py` but no root `conftest.py`, so the file is project-owned and
survives every template update untouched — where the same step written into
`ci.yml` would be overwritten by each update and would break the byte-for-byte
`template-sync` check. `ci.yml` is therefore kept byte-identical to the
template's own render.

## 026 — MIT license for publication (2026-10)

**Decision:** PreLexy is licensed MIT (`LICENSE`, `Copyright (c) 2026
GrimsVerk`; `license = "MIT"` in `pyproject.toml`) in preparation for making
the repository public (owner ruling, relayed by the Chief of Staff,
2026-10-29).
**Why:** AGENTS.md leaves the project unlicensed until the owner assesses it
"at the point it actually matters — publication". Publication is that point,
and MIT is the owner's default for fully open-source repos.
**Residual:** the "Licensing" paragraph in AGENTS.md (template-owned, and a
gate-intent file) still describes the project as intentionally unlicensed. It
is not edited here: AGENTS.md changes go on their own PR, ideally via a
template option so `template-sync` stays byte-identical.


## 027 — Template v2: plain working rules, CI on main only (2026-10)

**Decision:** PreLexy moves to grimsverk-template v2 (v1.0.1). Supersedes the
process parts of 020, 021 and 025: working rules live in `AGENTS.md` (one
screen; `CLAUDE.md` only points to it); work in flight lives in
`next-steps.md` rather than a per-session journal entry; agents work on a
branch, run the checks locally, and open and merge their own PR. The summer
gates (`plan`, `template-sync`, `test-the-tests`, LLM `review`, auto-merge,
CODEOWNERS) and `GLOSSARY.md` are gone, and `ci.yml` is one `check` job on push
to `main`. "Approved" in `docs/BACKLOG.md` stays the owner-approved queue;
Proposed ideas still need the owner's OK and Deferred items stay untouched.
Unchanged product rulings: free and offline-first, the seams, no new
dependencies without asking, MIT (026), the root package layout and
`requires-python >=3.11` (025), the root `conftest.py` corpus bootstrap (025).
**Why:** The template's own postmortem: the unattended pipeline kept no product
code, long contexts degraded, and CI was slow from volume (every push and PR,
an LLM review as the slowest check). File-based state is what survived, so v2
keeps that and drops the rest. Resolves 026's residual: `AGENTS.md` now says
MIT.

## 028 — Supported Python is 3.11-3.13 (2026-10)

**Decision:** `requires-python = ">=3.11,<3.14"`. CI runs 3.13; 3.11 is the
floor because `environment.yml` (the owner's conda env) pins it. The `<3.14`
cap is where spaCy publishes wheels today; lift it only after spaCy ships 3.14
wheels and the suite passes there. Refines 025/027 (floor unchanged).
**Why:** An open upper bound let `pip install` pick a Python on which spaCy
fails to build, which is a confusing first-run failure.

## 029 — Dutch from podcasts first; visual browser games (2026-12)

**Decision (owner):** The focus is learning a new language from real media, Dutch first, with the Tweakers podcast as the source. The interface is a visual game in the browser, published as a claude.ai artifact, not a terminal program. The terminal version is kept, unchanged, on the `legacy` branch.
**Why:** Beginners learn the most common words, and those have the best word vectors, so good wrong options come easily. For rare English words the opposite holds. Supersedes 001's order of priorities and the terminal-only line in the old vision.

## 030 — Python compiles content, the browser holds the engine (2026-12)

**Decision:** Python turns an episode into a static pack; scheduling and player memory run in the page. Replaces 004, 005 and 006's SQLite store. The answer log stays append-only (one document per sitting).
**Why:** An artifact has no server of ours, so the learner model must live where the game runs.

## 031 — Learning rules from the research (2026-12)

**Decision:** FSRS at 90% retention replaces SM-2 (012). Due reviews come first and new words fill the time left (replaces 014, 019). Schedule the lemma and show the form heard (replaces 002 for language learning). Useful words first, not rarest first (replaces 009's ranking). Recall before options, easy options first, hard ones later; a word is "strong" only after recognition by ear and recall without options.
**Why:** `docs/research/learning.md`; a fixed 7 new + 3 seen creates more reviews than it can serve within weeks.

## 032 — Options from vectors between Dutch words, plus a judged clash list (2026-12)

**Decision:** Wrong options are ranked by cosine between the Dutch words (fastText), under a ceiling, and never taken from a list of pairs judged interchangeable. Replaces 017 and 018.
**Why:** Common words are all in the vector table, so the detour through definitions (017) is no longer needed. Vectors cannot tell a synonym from a neighbour (*eigenlijk*, *inderdaad*), so that needs a judgment.

## 033 — Podcast text and audio never enter the repo (2026-12)

**Decision:** Transcripts, clips and packs stay in `data/local/` and in private artifacts. Code, research and self-written content are public.
**Why:** They belong to their makers.
