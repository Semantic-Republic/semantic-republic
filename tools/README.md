# Launch and seat tools

Three small, dependency-free Python 3 tools for the launch checklist and Founder seat rules.

| Tool | Purpose |
|---|---|
| `launch_checklist_verify.py` | Launch-checklist verifier (Decision 12, checklist gate 8). Checks that `docs/tech/checklist.yaml` is a well-formed DAG: unique gate ids, all required fields, known prerequisites, no cycle. With a progress file, it accepts a gate as passed only when the gate records evidence and every prerequisite has passed, and it reports whether signing, public anchoring, the pilot, merge, and ratification may proceed. Deadlines are loose planning targets, so a missed target is reported for the public record and never blocks a gate. |
| `seat_inactivity_check.py` | Seat inactivity check (Decision 16). Reads a seat roster and reports which seats have gone at least `inactivity_days` (confirmed 90, read from `docs/tech/genesis-params.sample.yaml`) without recorded participation and may be vacated through `seat.vacate` with inactivity evidence. Inactivity never affects funds (Invariant 16). |
| `founder_sunset_check.py` | Founder sunset check (Decision 16). Reads Genesis Publication, Founder-held roles, Sunset Reviews and continuations, and computes each role's required state, including the twelve Founding Steward seats: successor designation by year three, four-year default, continuations of at most 12 months and at most two per role, one explanation for a missed checkpoint, automatic transfer after a missed 30-day grace period or an unexplained checkpoint, and the six-year hard stop. The interim supermajority retires at the later of the Sunset Review and the Civic Court's first seating. Sunset never affects Freeholder rights, votes or funds. |

## Usage

```
python3 tools/launch_checklist_verify.py
python3 tools/launch_checklist_verify.py --progress progress.json
python3 tools/launch_checklist_verify.py --self-test

python3 tools/seat_inactivity_check.py --roster seats.json --as-of YYYY-MM-DD
python3 tools/seat_inactivity_check.py --self-test

python3 tools/founder_sunset_check.py --input sunset.json --as-of YYYY-MM-DD
python3 tools/founder_sunset_check.py --self-test
```

Each tool documents its input file format in its module docstring.
