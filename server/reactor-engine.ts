import crypto from "crypto";

export const REACTOR_CONFIG = {
  globalRTPTarget: 0.96,
  stages: [
    { baseP: 0.55, multiplier: 1.72 },
    { baseP: 0.40, multiplier: 2.20 },
    { baseP: 0.28, multiplier: 3.00 },
    { baseP: 0.22, multiplier: 3.80 },
    { baseP: 0.17, multiplier: 4.80 },
    { baseP: 0.13, multiplier: 6.20 },
    { baseP: 0.10, multiplier: 8.00 },
    { baseP: 0.08, multiplier: 10.00 },
  ],
  visualPadding: 0.18,
  stakeFactor: 0.15,
  stakeCap: 1000,
  maxBet: 500,
  minBet: 1,
  maxRoundsPerMinute: 30,
  nearMissThresholdDeg: 8,
};

export interface ReactorRound {
  id: string;
  bet: number;
  stage: number;
  cumulativeMultiplier: number;
  state: "active" | "won" | "lost" | "cashed_out";
  createdAt: number;
  lastSafeZoneStart: number;
  lastSafeAngleDisplay: number;
  taps: Array<{
    stage: number;
    outcome: "win" | "loss";
    payout: number;
    timestamp: number;
  }>;
}

function angularDistance(a: number, b: number): number {
  let diff = ((a - b) % 360 + 540) % 360 - 180;
  return Math.abs(diff);
}

const rounds = new Map<string, ReactorRound>();

setInterval(() => {
  const cutoff = Date.now() - 10 * 60 * 1000;
  for (const [id, round] of Array.from(rounds.entries())) {
    if (round.createdAt < cutoff) {
      rounds.delete(id);
    }
  }
}, 60_000);

const rateLimitMap = new Map<string, { count: number; windowStart: number }>();

export function checkRateLimit(sessionId: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(sessionId);
  if (!entry || now - entry.windowStart > 60_000) {
    rateLimitMap.set(sessionId, { count: 1, windowStart: now });
    return true;
  }
  entry.count++;
  if (entry.count > REACTOR_CONFIG.maxRoundsPerMinute) {
    return false;
  }
  return true;
}

export function mapDisplayProps(
  stage: number,
  bet: number
): { safeAngleDisplay: number; spinSpeedDisplay: number; safeZoneStart: number } {
  const stageIdx = Math.min(stage, REACTOR_CONFIG.stages.length - 1);
  const { baseP } = REACTOR_CONFIG.stages[stageIdx];
  const effectiveP =
    baseP *
    (1 - REACTOR_CONFIG.stakeFactor * Math.min(1, bet / REACTOR_CONFIG.stakeCap));

  let safeAngleDisplay = effectiveP * 360 * (1 + REACTOR_CONFIG.visualPadding);
  safeAngleDisplay = Math.max(15, Math.min(120, safeAngleDisplay));

  let spinSpeedDisplay = 180 + stage * 30;
  spinSpeedDisplay = Math.min(400, spinSpeedDisplay);

  let safeZoneStart: number;
  if (Math.random() < 0.3) {
    safeZoneStart = 180 + Math.random() * 90;
  } else {
    safeZoneStart = Math.random() * 360;
  }

  return { safeAngleDisplay, spinSpeedDisplay, safeZoneStart };
}

export function startRound(bet: number): {
  roundId: string;
  displayedProps: { safeAngleDisplay: number; spinSpeedDisplay: number; safeZoneStart: number };
} {
  if (bet < REACTOR_CONFIG.minBet || bet > REACTOR_CONFIG.maxBet) {
    throw new Error(
      `Bet must be between ${REACTOR_CONFIG.minBet} and ${REACTOR_CONFIG.maxBet}`
    );
  }

  const roundId = crypto.randomUUID();
  const displayedProps = mapDisplayProps(0, bet);
  const round: ReactorRound = {
    id: roundId,
    bet,
    stage: 0,
    cumulativeMultiplier: 1,
    state: "active",
    createdAt: Date.now(),
    lastSafeZoneStart: displayedProps.safeZoneStart,
    lastSafeAngleDisplay: displayedProps.safeAngleDisplay,
    taps: [],
  };
  rounds.set(roundId, round);

  return { roundId, displayedProps };
}

export function handleTap(
  roundId: string,
  clientAngle?: number
): {
  outcome: "win" | "loss";
  payout: number;
  cumulativeMultiplier: number;
  stage: number;
  displayedProps?: { safeAngleDisplay: number; spinSpeedDisplay: number; safeZoneStart: number };
  nearMiss: boolean;
  animDirective: string;
} {
  const round = rounds.get(roundId);
  if (!round) {
    throw new Error("Round not found");
  }
  if (round.state !== "active") {
    throw new Error("Round is not active");
  }

  const stageIdx = Math.min(round.stage, REACTOR_CONFIG.stages.length - 1);
  const { baseP, multiplier } = REACTOR_CONFIG.stages[stageIdx];
  const effectiveP =
    baseP *
    (1 -
      REACTOR_CONFIG.stakeFactor *
        Math.min(1, round.bet / REACTOR_CONFIG.stakeCap));

  const win = Math.random() < effectiveP;

  if (win) {
    round.stage++;
    round.cumulativeMultiplier *= multiplier;
    const payout = round.bet * round.cumulativeMultiplier;
    round.taps.push({
      stage: round.stage,
      outcome: "win",
      payout,
      timestamp: Date.now(),
    });
    const displayedProps = mapDisplayProps(round.stage, round.bet);
    round.lastSafeZoneStart = displayedProps.safeZoneStart;
    round.lastSafeAngleDisplay = displayedProps.safeAngleDisplay;
    return {
      outcome: "win",
      payout,
      cumulativeMultiplier: round.cumulativeMultiplier,
      stage: round.stage,
      displayedProps,
      nearMiss: false,
      animDirective: "celebrateQuick",
    };
  }

  round.state = "lost";
  round.taps.push({
    stage: round.stage,
    outcome: "loss",
    payout: 0,
    timestamp: Date.now(),
  });

  let nearMiss = false;
  if (clientAngle !== undefined) {
    const szStart = round.lastSafeZoneStart;
    const szAngle = round.lastSafeAngleDisplay;
    const szEnd = (szStart + szAngle) % 360;
    const distToStart = angularDistance(clientAngle, szStart);
    const distToEnd = angularDistance(clientAngle, szEnd);
    if (Math.min(distToStart, distToEnd) < REACTOR_CONFIG.nearMissThresholdDeg) {
      nearMiss = true;
    }
  }

  return {
    outcome: "loss",
    payout: 0,
    cumulativeMultiplier: round.cumulativeMultiplier,
    stage: round.stage,
    nearMiss,
    animDirective: nearMiss ? "forceNearMiss" : "explode",
  };
}

export function cashOut(roundId: string): { payout: number; multiplier: number } {
  const round = rounds.get(roundId);
  if (!round) {
    throw new Error("Round not found");
  }
  if (round.state !== "active") {
    throw new Error("Round is not active");
  }
  if (round.stage === 0) {
    throw new Error("Must win at least one stage before cashing out");
  }

  const payout = round.bet * round.cumulativeMultiplier;
  round.state = "cashed_out";

  return { payout, multiplier: round.cumulativeMultiplier };
}
