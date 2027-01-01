# Launch and seat tools

Two small, dependency-free Python 3 tools for the launch checklist and Founder seat rules.

| Tool | Purpose |
|---|---|
| `launch_checklist_verify.py` | Launch-checklist verifier (Decision 12, checklist gate 8). Checks that `docs/tech/checklist.yaml` is a well-formed DAG: unique gate ids, all required fields, known prerequisites, no cycle. With a progress file, it accepts a gate as passed only when the gate records evidence and every prerequisite has passed, and it reports whether signing, public anchoring, the pilot, merge, and ratification may proceed. Deadlines are loose planning targets, so a missed target is reported for the public record and never blocks a gate. |
| `seat_inactivity_check.py` | Seat inactivity check (Decision 16). Reads a seat roster and reports which seats have gone at least `inactivity_days` (confirmed 90, read from `docs/tech/genesis-params.sample.yaml`) without recorded participation and may be vacated through `seat.vacate` with inactivity evidence. Inactivity never affects funds (Invariant 16). |

## Usage

```
python3 tools/launch_checklist_verify.py
python3 tools/launch_checklist_verify.py --progress progress.json
python3 tools/launch_checklist_verify.py --self-test

python3 tools/seat_inactivity_check.py --roster seats.json --as-of YYYY-MM-DD
python3 tools/seat_inactivity_check.py --self-test
```

Each tool documents its input file format in its module docstring.

## Open governance item

The Founder sunset rule is not evaluated by either tool. The direction is recorded in
`docs/tech/DECISIONS-1-16.md`, but the exact `founder.sunset` event fields and remedy path are not yet
confirmed and remain for the Founders to decide.
