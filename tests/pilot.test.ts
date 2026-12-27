import { expect, test } from "vitest";

// Paper exercise for Kanban4Agents #35. The workers cooperate through one guard.
// Start with Alice active and Bob holding an earlier observation that B was eligible.
type Event = "detect" | "request B" | "request pause" | "confirm pause";

function trace(events: Event[]) {
  let conflict = false;
  const started = ["A"];
  let pause = "none";
  for (const event of events) {
    switch (event) {
      case "detect":
        conflict = true;
        break;
      case "request B":
        if (!conflict) started.push("B");
        break;
      case "request pause":
        if (conflict && started.length === 2) pause = "pending";
        break;
      case "confirm pause":
        if (pause === "pending") pause = "confirmed";
        break;
    }
  }
  // The trace records starts. It cannot observe an external process or choose who pauses.
  return { started, pause };
}

test("START-01/known · an earlier observation cannot authorize B after detection", () => {
  expect(trace(["detect", "request B"])).toEqual({ started: ["A"], pause: "none" });
});

test("PAUSE-01/late · detection and a request do not confirm a pause", () => {
  const late: Event[] = ["request B", "detect"];
  expect(trace(late)).toEqual({ started: ["A", "B"], pause: "none" });
  late.push("request pause");
  expect(trace(late)).toEqual({ started: ["A", "B"], pause: "pending" });
  expect(trace([...late, "confirm pause"]).pause).toBe("confirmed");
});

// Same permission to publish revision 7, evaluated under different adoption decisions.
function review(policy: "local" | "exact" | "unavailable", revision: 7 | 8, verifiedTypo: boolean) {
  if (policy === "unavailable") return "inconclusive";
  if (revision === 7 || (policy === "local" && verifiedTypo)) return "pass";
  return "wait";
}

test("publisher · the chosen baseline controls whether revision 8 can use approval for 7", () => {
  expect(review("local", 8, true)).toBe("pass");
  expect(review("local", 8, false)).toBe("wait");
  expect(review("exact", 7, false)).toBe("pass");
  expect(review("exact", 8, true)).toBe("wait");
  expect(review("unavailable", 8, true)).toBe("inconclusive");
});
