import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";

import {
  getMatch,
  getMatchBalls,
  connectMatchSocket,
} from "../services/api";

import Predictions from "../components/Predictions";
import FanChat from "../components/FanChat";

const DEFAULT_MAX_OVERS = 5;
const API_BASE = "http://127.0.0.1:8000/api";

const MATCH_TABS = [
  "Summary",
  "Scorecard",
  "Partnerships",
  "Commentary",
  "Playing XI",
  "Predictions",
  "Fan Chat",
];

// =========================
// HELPER FUNCTIONS
// =========================

// =========================
// HELPER FUNCTIONS
// =========================

function oversToBalls(overs) {
  const value = Number(overs ?? 0);
  const completed = Math.floor(value);

  return completed * 6 +
    Math.round((value - completed) * 10);
}

function ballsToOvers(balls) {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

function formatOvers(overs) {
  return overs == null
    ? "--"
    : Number(overs).toFixed(1);
}

function formatRate(value) {
  if (value == null) return "--";

  const number = Number(value);

  return Number.isFinite(number)
    ? number.toFixed(2)
    : "--";
}

function getBallLabel(ball) {
  if (ball.event === "wicket") return "W";
  if (ball.event === "wide") return "Wd";
  if (ball.event === "no_ball") return "Nb";

  return ball.runs ?? 0;
}

function getBallColor(ball) {
  if (ball.event === "wicket")
    return "bg-red-600 text-white";

  if (ball.event === "wide" ||
      ball.event === "no_ball")
    return "bg-amber-600 text-white";

  if (Number(ball.runs) === 6)
    return "bg-blue-600 text-white";

  if (Number(ball.runs) === 4)
    return "bg-emerald-600 text-white";

  return "bg-slate-700 text-slate-200";
}

function getInnings(ball) {
  if (ball.innings != null) {
    return Number(ball.innings);
  }

  const parsed = String(ball.commentary ?? "").match(
    /^Innings\s+(\d+):/i
  );

  return parsed ? Number(parsed[1]) : 1;
}

function isLegalBall(ball) {
  return !["wide", "no_ball"].includes(ball.event);
}

function getTotalRuns(ball) {
  return Number(
    ball.total_runs ??
    ball.runs ??
    0
  );
}

function getExtras(ball) {
  if (ball.extras != null)
    return Number(ball.extras);

  if (ball.extra_runs != null)
    return Number(ball.extra_runs);

  if (["wide", "no_ball", "bye", "leg_bye"]
      .includes(ball.event)) {
    return getTotalRuns(ball);
  }

  return 0;
}

function getBatRuns(ball) {
  if (ball.batsman_runs != null)
    return Number(ball.batsman_runs);

  if (ball.batter_runs != null)
    return Number(ball.batter_runs);

  return Math.max(
    getTotalRuns(ball) - getExtras(ball),
    0
  );
}

function getBatterName(ball) {
  const commentary = String(ball.commentary ?? "");

  const parsed = commentary.match(
    /^Innings\s+\d+:\s*(.*?)\s+to\s+(.*?):/i
  );

  return (
    parsed?.[2]?.trim() ||
    ball.batsman?.name ||
    ball.batter?.name ||
    ball.batsman_name ||
    ball.batter_name ||
    null
  );
}

function getBowlerName(ball) {
  const commentary = String(ball.commentary ?? "");

  const parsed = commentary.match(
    /^Innings\s+\d+:\s*(.*?)\s+to\s+(.*?):/i
  );

  return (
    parsed?.[1]?.trim() ||
    ball.bowler?.name ||
    ball.bowler_name ||
    null
  );
}

// =========================
// BUILD INNINGS SCORECARD
// =========================


// =========================
// WICKET DISMISSAL DETAILS
// =========================

function getDismissalType(ball) {
  const type = String(
    ball.dismissal_type ??
    ball.wicket_type ??
    ""
  ).toLowerCase().replace(/[_-]/g, " ").trim();

  if (type) return type;

  const text = String(
    ball.commentary ?? ""
  ).toLowerCase();

  if (/\brun[ -]out\b/.test(text))
    return "run out";

  if (text.includes("retired hurt"))
    return "retired hurt";

  if (text.includes("retired out"))
    return "retired out";

  if (text.includes("obstructing the field"))
    return "obstructing the field";

  if (text.includes("timed out"))
    return "timed out";

  if (text.includes("stumped"))
    return "stumped";

  if (text.includes("caught"))
    return "caught";

  if (
    text.includes("lbw") ||
    text.includes("leg before wicket")
  ) return "lbw";

  if (text.includes("bowled"))
    return "bowled";

  return "";
}

function getDismissalDetails(ball) {
  if (ball.event !== "wicket") return "";

  if (
    typeof ball.dismissal === "string" &&
    ball.dismissal.trim()
  ) {
    return ball.dismissal.trim();
  }

  const text = String(ball.commentary ?? "");
  const type = getDismissalType(ball);

  const bowler = getBowlerName(ball);

  let fielder =
    ball.fielder?.name ??
    ball.fielder_name ??
    (
      typeof ball.fielder === "string"
        ? ball.fielder
        : null
    );

  if (/caught and bowled/i.test(text)) {
    return bowler
      ? `c & b ${bowler}`
      : "Caught and bowled";
  }

  switch (type) {
    case "caught": {
      fielder = fielder ??
        text.match(
          /caught by (.*?),\s*bowled by/i
        )?.[1]?.trim();

      return fielder && bowler
        ? `c ${fielder} b ${bowler}`
        : bowler
          ? `caught b ${bowler}`
          : "Caught";
    }

    case "bowled":
      return bowler
        ? `b ${bowler}`
        : "Bowled";

    case "lbw":
      return bowler
        ? `lbw b ${bowler}`
        : "LBW";

    case "run out": {
      fielder = fielder ??
        text.match(
          /Brilliant fielding by (.*?)\./i
        )?.[1]?.trim();

      return fielder
        ? `run out (${fielder})`
        : "Run out";
    }

    case "stumped": {
      fielder = fielder ??
        text.match(
          /Stumped!\s*(.*?)\s+removes the bails/i
        )?.[1]?.trim();

      return fielder && bowler
        ? `st ${fielder} b ${bowler}`
        : bowler
          ? `stumped b ${bowler}`
          : "Stumped";
    }

    default:
      return type || "Out";
  }
}

function buildScorecard(deliveries, players) {
  const batting = {};
  const bowling = {};
  const fallOfWickets = [];

  let total = 0;
  let wickets = 0;
  let extras = 0;
  let legalBalls = 0;
  let missingBatter = false;
  let missingBowler = false;

  const extraDetails = {
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
  };

  deliveries.forEach((ball) => {
    const runs = getTotalRuns(ball);
    const batRuns = getBatRuns(ball);
    const extra = getExtras(ball);
    const legal = isLegalBall(ball);

    const batterName = getBatterName(ball, players);
    const bowlerName = getBowlerName(ball, players);

    total += runs;
    extras += extra;

    if (legal) legalBalls += 1;

    if (ball.event === "wide")
      extraDetails.wides += extra;

    if (ball.event === "no_ball")
      extraDetails.noBalls += extra;

    if (ball.event === "bye")
      extraDetails.byes += extra;

    if (ball.event === "leg_bye")
      extraDetails.legByes += extra;

    // Batting statistics

    if (batterName) {
      if (!batting[batterName]) {
        batting[batterName] = {
          name: batterName,
          runs: 0,
          balls_faced: 0,
          fours: 0,
          sixes: 0,
          dismissed: false,
        };
      }

      const batter = batting[batterName];

      batter.runs += batRuns;

      if (ball.event !== "wide")
        batter.balls_faced += 1;

      if (batRuns === 4) batter.fours += 1;
      if (batRuns === 6) batter.sixes += 1;

      if (ball.event === "wicket") {
        const dismissedId =
          ball.dismissed_player_id ??
          ball.wicket_player_id;

        const dismissedPlayer = players.find(
          (p) => Number(p.id) === Number(dismissedId)
        );

        const dismissedName =
          dismissedPlayer?.name ??
          ball.dismissed_player_name ??
          batterName;

        if (!batting[dismissedName]) {
          batting[dismissedName] = {
            name: dismissedName,
            runs: 0,
            balls_faced: 0,
            fours: 0,
            sixes: 0,
            dismissed: true,
          };
        }

        batting[dismissedName].dismissed = true;

        batting[dismissedName].dismissal =
          getDismissalDetails(ball);

        batting[dismissedName].dismissal_type =
          getDismissalType(ball);
      }
    } else {
      missingBatter = true;
    }

    // Bowling statistics

    if (bowlerName) {
      if (!bowling[bowlerName]) {
        bowling[bowlerName] = {
          name: bowlerName,
          balls: 0,
          runs_conceded: 0,
          wickets: 0,
          maidens: 0,
          wides: 0,
          no_balls: 0,
          overData: {},
        };
      }

      const bowler = bowling[bowlerName];

      const conceded =
        ["bye", "leg_bye"].includes(ball.event)
          ? 0
          : runs;

      bowler.runs_conceded += conceded;

      if (legal) bowler.balls += 1;

      if (ball.event === "wide")
        bowler.wides += extra;

      if (ball.event === "no_ball")
        bowler.no_balls += extra;

      const dismissal = getDismissalType(ball);

      if (
        ball.event === "wicket" &&
        !["run out", "retired hurt", "retired out",
          "obstructing the field", "timed out"]
          .includes(dismissal)
      ) {
        bowler.wickets += 1;
      }

      if (ball.over_number != null) {
        const over = ball.over_number;

        if (!bowler.overData[over]) {
          bowler.overData[over] = {
            balls: 0,
            runs: 0,
          };
        }

        if (legal)
          bowler.overData[over].balls += 1;

        bowler.overData[over].runs += conceded;
      }
    } else {
      missingBowler = true;
    }

    // Fall of wickets

    if (ball.event === "wicket") {
      wickets += 1;

      const dismissedId =
        ball.dismissed_player_id ??
        ball.wicket_player_id;

      const dismissedPlayer = players.find(
        (p) => Number(p.id) === Number(dismissedId)
      );

      fallOfWickets.push({
        score: total,
        wicket: wickets,
        name:
          dismissedPlayer?.name ??
          ball.dismissed_player_name ??
          batterName ??
          "Batter",
        over: ballsToOvers(legalBalls),
        dismissal: getDismissalDetails(ball),
        dismissal_type: getDismissalType(ball),
      });
    }
  });

  const battingRows = Object.values(batting).map(
    (player) => ({
      ...player,
      strike_rate:
        player.balls_faced > 0
          ? (player.runs / player.balls_faced) * 100
          : 0,
    })
  );

  const bowlingRows = Object.values(bowling).map(
    (player) => ({
      ...player,

      overs: ballsToOvers(player.balls),

      maidens: Object.values(player.overData)
        .filter(
          (over) =>
            over.balls === 6 && over.runs === 0
        ).length,

      economy:
        player.balls > 0
          ? (player.runs_conceded * 6) / player.balls
          : 0,
    })
  );

  return {
    batting: battingRows,
    bowling: bowlingRows,
    fallOfWickets,
    total,
    wickets,
    extras,
    extraDetails,
    overs: ballsToOvers(legalBalls),
    missingBatter,
    missingBowler,
  };
}

// =========================
// BUILD PARTNERSHIPS
// =========================

function buildPartnerships(deliveries, players) {
  const partnerships = [];

  let wicket = 1;

  let current = {
    wicket,
    runs: 0,
    balls: 0,
    batters: {},
    completed: false,
  };

  deliveries.forEach((ball) => {
    const name = getBatterName(ball, players);

    current.runs += getTotalRuns(ball);

    if (isLegalBall(ball))
      current.balls += 1;

    if (name) {
      if (!current.batters[name]) {
        current.batters[name] = {
          name,
          runs: 0,
          balls: 0,
        };
      }

      current.batters[name].runs += getBatRuns(ball);

      if (ball.event !== "wide")
        current.batters[name].balls += 1;
    }

    if (ball.event === "wicket") {
      partnerships.push({
        ...current,
        completed: true,
      });

      wicket += 1;

      current = {
        wicket,
        runs: 0,
        balls: 0,
        batters: {},
        completed: false,
      };
    }
  });

  if (
    current.balls > 0 ||
    current.runs > 0 ||
    Object.keys(current.batters).length > 0
  ) {
    partnerships.push(current);
  }

  return partnerships;
}

// =========================
// COMMON COMPONENTS
// =========================

function Section({ title, subtitle, children }) {
  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">

      <div className="p-5 border-b border-slate-800">
        <h2 className="text-lg font-bold">
          {title}
        </h2>

        {subtitle && (
          <p className="text-xs text-slate-400 mt-1">
            {subtitle}
          </p>
        )}
      </div>

      {children}

    </section>
  );
}

function EmptyState({ text }) {
  return (
    <div className="p-8 text-center text-sm text-slate-400">
      {text}
    </div>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 sm:p-4 text-center">

      <p className="text-xs uppercase tracking-wider text-slate-400">
        {label}
      </p>

      <p className={`text-xl sm:text-2xl font-bold mt-2 ${color}`}>
        {value}
      </p>

    </div>
  );
}

function TeamScore({
  team,
  score,
  wickets,
  overs,
  description,
  batting,
  color,
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-5">

      <div className="flex items-center gap-4 min-w-0">

        <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${color}`}>
          {team?.slice(0, 3).toUpperCase()}
        </div>

        <div className="min-w-0">

          <h3 className="text-lg sm:text-xl font-bold">
            {team}
          </h3>

          <p className={`text-xs mt-1 ${
            batting
              ? "text-emerald-400"
              : "text-slate-400"
          }`}>
            {batting && "â— "}
            {description}
          </p>

        </div>

      </div>

      <div className="text-right shrink-0">

        <h2 className="text-2xl sm:text-4xl font-black tabular-nums">
          {score == null || wickets == null
            ? "--"
            : `${score}/${wickets}`}
        </h2>

        <p className="text-sm text-slate-400 mt-1">
          {overs == null
            ? "--"
            : `${formatOvers(overs)} overs`}
        </p>

      </div>

    </div>
  );
}

// =========================
// BATTING TABLE
// =========================

function BattingTable({
  players,
  title = "Batting",
  subtitle,
  live = false,
}) {
  const rows = players.filter(Boolean);

  return (
    <Section title={title} subtitle={subtitle}>

      {rows.length === 0 ? (

        <EmptyState text="Batting statistics not available yet." />

      ) : (

        <div className="overflow-x-auto">

          <table className="w-full text-sm text-slate-300">

            <thead className="bg-slate-950/60 text-xs text-slate-400">

              <tr>
                <th className="px-4 py-3 text-left">Batter</th>
                <th className="px-3 py-3 text-right">R</th>
                <th className="px-3 py-3 text-right">B</th>
                <th className="px-3 py-3 text-right">4s</th>
                <th className="px-3 py-3 text-right">6s</th>
                <th className="px-4 py-3 text-right">SR</th>
              </tr>

            </thead>

            <tbody>

              {rows.map((player, index) => (

                <tr
                  key={player.id ?? `${player.name}-${index}`}
                  className="border-t border-slate-800 hover:bg-slate-800/40"
                >

                  <td className="px-4 py-4 whitespace-nowrap">

                    <div className={`font-semibold ${
                      live && player.striker
                        ? "text-emerald-400"
                        : "text-slate-200"
                    }`}>

                      {player.name || "Unknown player"}

                      {live && player.striker && " *"}

                    </div>

                    <div className="text-xs text-slate-500 mt-1">

                      {live
                        ? player.striker
                          ? "On strike"
                          : "Non-striker"
                        : player.dismissed
                          ? player.dismissal || "Out"
                          : "Not out"}

                    </div>

                  </td>

                  <td className="px-3 py-4 text-right font-bold text-white">
                    {player.runs ?? 0}
                  </td>

                  <td className="px-3 py-4 text-right">
                    {player.balls_faced ?? 0}
                  </td>

                  <td className="px-3 py-4 text-right">
                    {player.fours ?? 0}
                  </td>

                  <td className="px-3 py-4 text-right">
                    {player.sixes ?? 0}
                  </td>

                  <td className="px-4 py-4 text-right text-emerald-400">
                    {formatRate(player.strike_rate)}
                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

      )}

    </Section>
  );
}

// =========================
// BOWLING TABLE
// =========================

function BowlingTable({
  players,
  title = "Bowling",
  subtitle,
}) {
  const rows = players.filter(Boolean);

  return (
    <Section title={title} subtitle={subtitle}>

      {rows.length === 0 ? (

        <EmptyState text="Bowling statistics not available yet." />

      ) : (

        <div className="overflow-x-auto">

          <table className="w-full text-sm text-slate-300">

            <thead className="bg-slate-950/60 text-xs text-slate-400">

              <tr>
                <th className="px-4 py-3 text-left">Bowler</th>
                <th className="px-3 py-3 text-right">O</th>
                <th className="px-3 py-3 text-right">M</th>
                <th className="px-3 py-3 text-right">R</th>
                <th className="px-3 py-3 text-right">W</th>
                <th className="px-4 py-3 text-right">ECO</th>
              </tr>

            </thead>

            <tbody>

              {rows.map((player, index) => (

                <tr
                  key={player.id ?? `${player.name}-${index}`}
                  className="border-t border-slate-800 hover:bg-slate-800/40"
                >

                  <td className="px-4 py-4 whitespace-nowrap">

                    <div className="font-semibold text-blue-400">
                      {player.name || "Unknown bowler"}
                    </div>

                    <div className="text-xs text-slate-500 mt-1">
                      Wd: {player.wides ?? 0}
                      {" Â· "}
                      Nb: {player.no_balls ?? 0}
                    </div>

                  </td>

                  <td className="px-3 py-4 text-right">
                    {formatOvers(player.overs)}
                  </td>

                  <td className="px-3 py-4 text-right">
                    {player.maidens ?? 0}
                  </td>

                  <td className="px-3 py-4 text-right">
                    {player.runs_conceded ?? 0}
                  </td>

                  <td className="px-3 py-4 text-right font-bold text-emerald-400">
                    {player.wickets ?? 0}
                  </td>

                  <td className="px-4 py-4 text-right text-blue-400">
                    {formatRate(player.economy)}
                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

      )}

    </Section>
  );
}

// =========================
// SCORECARD TAB
// =========================

function Scorecard({
  match,
  balls,
  players,
  assignments,
}) {
  const [selectedInnings, setSelectedInnings] =
    useState(1);

  const inningsBalls = balls.filter(
    (ball) => getInnings(ball) === selectedInnings
  );

  const data = buildScorecard(
    inningsBalls,
    players
  );

  const battingTeam =
    selectedInnings === 1
      ? match.team1
      : match.team2;

  const bowlingTeam =
    selectedInnings === 1
      ? match.team2
      : match.team1;

  const currentInnings =
    Number(match.current_innings ?? 1);

  const total =
    selectedInnings === currentInnings
      ? match.score ?? data.total
      : selectedInnings === 1
        ? match.first_innings_score ?? data.total
        : data.total;

  const wickets =
    selectedInnings === currentInnings
      ? match.wickets ?? data.wickets
      : selectedInnings === 1
        ? match.first_innings_wickets ?? data.wickets
        : data.wickets;

  const overs =
    selectedInnings === currentInnings
      ? match.overs ?? data.overs
      : selectedInnings === 1
        ? match.first_innings_overs ?? data.overs
        : data.overs;

  const didNotBat = assignments
    .filter(
      (p) => p.team === battingTeam && p.is_playing
    )
    .map((p) => {
      const player = players.find(
        (item) =>
          Number(item.id) === Number(p.player_id)
      );

      return player?.name ?? player?.player_name;
    })
    .filter(Boolean)
    .filter(
      (name) =>
        !data.batting.some((p) => p.name === name)
    );

  return (
    <div className="space-y-5">

      <div className="grid grid-cols-2 gap-3">

        {[1, 2].map((innings) => (

          <button
            key={innings}
            onClick={() => setSelectedInnings(innings)}
            className={`p-4 rounded-xl border font-semibold transition ${
              selectedInnings === innings
                ? "bg-emerald-500/10 border-emerald-500 text-emerald-400"
                : "bg-slate-900 border-slate-800 text-slate-400"
            }`}
          >

            {innings === 1
              ? match.team1
              : match.team2}

            <div className="text-xs mt-1 opacity-70">
              Innings {innings}
            </div>

          </button>

        ))}

      </div>

      {inningsBalls.length === 0 ? (

        <Section title={`${battingTeam} innings`}>
          <EmptyState text="No innings delivery data available." />
        </Section>

      ) : (

        <>

          {(data.missingBatter || data.missingBowler) && (
            <div className="p-3 rounded-xl bg-amber-500/10 text-amber-300 text-xs">
              Some deliveries do not contain player
              information. Individual statistics may
              be incomplete.
            </div>
          )}

          <BattingTable
            title={`${battingTeam} Batting`}
            subtitle={`Innings ${selectedInnings}`}
            players={data.batting}
          />

          <section className="bg-slate-900 border border-slate-800 rounded-2xl divide-y divide-slate-800">

            {!data.missingBatter &&
              didNotBat.length > 0 && (

              <div className="p-4 text-sm">

                <span className="font-semibold">
                  {selectedInnings === currentInnings &&
                  match.status !== "completed"
                    ? "Yet to bat: "
                    : "Did not bat: "}
                </span>

                <span className="text-slate-400">
                  {didNotBat.join(", ")}
                </span>

              </div>

            )}

            <div className="p-4 flex justify-between gap-4 text-sm">

              <span>Extras</span>

              <span className="text-slate-300">

                {data.extras}

                <span className="text-xs text-slate-500 ml-2">
                  ({data.extraDetails.wides}wd,
                  {" "}{data.extraDetails.noBalls}nb,
                  {" "}{data.extraDetails.byes}b,
                  {" "}{data.extraDetails.legByes}lb)
                </span>

              </span>

            </div>

            <div className="p-4 flex justify-between font-bold">

              <span>TOTAL</span>

              <span className="text-emerald-400">
                {total}/{wickets}
                {" "}({formatOvers(overs)} ov)
              </span>

            </div>

          </section>

          <Section title="Fall of Wickets">

            {data.fallOfWickets.length === 0 ? (

              <EmptyState text="No wickets fallen." />

            ) : (

              <div className="p-5 flex flex-wrap gap-3">

                {data.fallOfWickets.map((wicket) => (

                  <div
                    key={wicket.wicket}
                    className="bg-slate-950 border border-slate-800 rounded-lg p-3"
                  >

                    <div className="font-bold text-red-400">
                      {wicket.score}/{wicket.wicket}
                    </div>

                    <div className="text-xs text-slate-300 mt-1">
                      {wicket.name}
                    </div>

                    <div className="text-xs text-slate-400 mt-1">
                      {wicket.dismissal || "Out"}
                    </div>

                    <div className="text-xs text-slate-500 mt-1">
                      {wicket.over} overs
                    </div>

                  </div>

                ))}

              </div>

            )}

          </Section>

          <BowlingTable
            title={`${bowlingTeam} Bowling`}
            players={data.bowling}
          />

        </>

      )}

    </div>
  );
}

// =========================
// PARTNERSHIPS TAB
// =========================

function Partnerships({
  match,
  balls,
  players,
}) {
  const [selectedInnings, setSelectedInnings] =
    useState(Number(match.current_innings ?? 1));

  const inningsBalls = balls.filter(
    (ball) => getInnings(ball) === selectedInnings
  );

  const partnerships = buildPartnerships(
    inningsBalls,
    players
  );

  const team =
    selectedInnings === 1
      ? match.team1
      : match.team2;

  return (
    <div className="space-y-5">

      <div className="grid grid-cols-2 gap-3">

        {[1, 2].map((innings) => (

          <button
            key={innings}
            onClick={() => setSelectedInnings(innings)}
            className={`p-4 rounded-xl border font-semibold ${
              selectedInnings === innings
                ? "bg-emerald-500/10 border-emerald-500 text-emerald-400"
                : "bg-slate-900 border-slate-800 text-slate-400"
            }`}
          >
            {innings === 1
              ? match.team1
              : match.team2}
          </button>

        ))}

      </div>

      <Section
        title="Batting Partnerships"
        subtitle={team}
      >

        {partnerships.length === 0 ? (

          <EmptyState text="No partnership data available yet." />

        ) : (

          <div className="p-5 space-y-5">

            {partnerships.map((partnership) => {

              const batters = Object.values(
                partnership.batters
              );

              const first = batters[0];
              const second = batters[1];

              const firstPercent =
                partnership.runs > 0
                  ? (Number(first?.runs ?? 0) /
                      partnership.runs) * 100
                  : 0;

              const secondPercent =
                partnership.runs > 0
                  ? (Number(second?.runs ?? 0) /
                      partnership.runs) * 100
                  : 0;

              const active =
                !partnership.completed &&
                match.status === "live" &&
                selectedInnings ===
                  Number(match.current_innings);

              return (

                <div
                  key={partnership.wicket}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-5"
                >

                  <div className="flex justify-between items-center">

                    <span className="text-xs text-slate-400 uppercase">
                      Wicket {partnership.wicket}
                    </span>

                    <span className={`text-xs ${
                      active
                        ? "text-emerald-400"
                        : "text-slate-500"
                    }`}>
                      {active
                        ? "â— Current"
                        : partnership.completed
                          ? "Completed"
                          : "Unbroken"}
                    </span>

                  </div>

                  <div className="text-center my-4">

                    <span className="text-3xl font-black text-emerald-400">
                      {partnership.runs}
                    </span>

                    <span className="text-slate-400 ml-2">
                      ({partnership.balls} balls)
                    </span>

                  </div>

                  <div className="flex justify-between gap-3 text-sm">

                    <div>
                      <p className="font-semibold">
                        {first?.name ?? "Batter unavailable"}
                      </p>

                      <p className="text-emerald-400 mt-1">
                        {first
                          ? `${first.runs} (${first.balls})`
                          : "--"}
                      </p>
                    </div>

                    <div className="text-right">

                      <p className="font-semibold">
                        {second?.name ?? "Partner unavailable"}
                      </p>

                      <p className="text-blue-400 mt-1">
                        {second
                          ? `${second.runs} (${second.balls})`
                          : "--"}
                      </p>

                    </div>

                  </div>

                  <div className="flex h-3 rounded-full overflow-hidden bg-slate-800 mt-4">

                    <div
                      className="bg-emerald-500"
                      style={{
                        width: `${firstPercent}%`,
                      }}
                    />

                    <div
                      className="bg-blue-500"
                      style={{
                        width: `${secondPercent}%`,
                      }}
                    />

                  </div>

                  {batters.length > 2 && (
                    <p className="text-xs text-amber-400 mt-3">
                      Additional batter changes recorded.
                    </p>
                  )}

                </div>

              );
            })}

          </div>

        )}

      </Section>

    </div>
  );
}

// =========================
// COMMENTARY TAB
// =========================

function Commentary({ balls }) {
  const [filter, setFilter] = useState("All");

  const commentary = [...balls]
    .reverse()
    .filter((ball) => {

      if (filter === "Wickets")
        return ball.event === "wicket";

      if (filter === "Boundaries")
        return [4, 6].includes(getBatRuns(ball));

      if (filter === "Innings 1")
        return getInnings(ball) === 1;

      if (filter === "Innings 2")
        return getInnings(ball) === 2;

      return true;
    });

  return (
    <Section
      title="Ball-by-Ball Commentary"
      subtitle={`${balls.length} deliveries recorded`}
    >

      <div className="flex flex-wrap gap-2 p-4 border-b border-slate-800">

        {[
          "All",
          "Wickets",
          "Boundaries",
          "Innings 1",
          "Innings 2",
        ].map((item) => (

          <button
            key={item}
            onClick={() => setFilter(item)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold ${
              filter === item
                ? "bg-emerald-600 text-white"
                : "bg-slate-800 text-slate-300"
            }`}
          >
            {item}
          </button>

        ))}

      </div>

      {commentary.length === 0 && (
        <EmptyState text="No deliveries available for this filter." />
      )}

      <div className="divide-y divide-slate-800">

        {commentary.map((ball, index) => (

          <div
            key={ball.id ?? index}
            className="flex items-start gap-3 sm:gap-5 p-4 sm:p-5 hover:bg-slate-800/40"
          >

            <div className="w-12 shrink-0 pt-1">

              <p className="text-sm font-bold text-slate-300">
                {ball.over_number}.{ball.ball_number}
              </p>

              <p className="text-xs text-slate-500 mt-1">
                Inn {getInnings(ball) ?? "--"}
              </p>

            </div>

            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold shrink-0 ${getBallColor(ball)}`}>
              {getBallLabel(ball)}
            </div>

            <div className="flex-1 min-w-0">

              <p className={`text-sm sm:text-base leading-relaxed ${
                ball.event === "wicket"
                  ? "text-red-400 font-semibold"
                  : Number(ball.runs) === 6
                    ? "text-blue-400 font-semibold"
                    : Number(ball.runs) === 4
                      ? "text-emerald-400 font-semibold"
                      : "text-slate-200"
              }`}>

                {ball.commentary ||
                  `${ball.event ?? "Delivery"} - ${ball.runs ?? 0} runs`}

              </p>

              <p className="text-xs text-slate-500 uppercase tracking-wider mt-2">
                {ball.event}
              </p>

            </div>

          </div>

        ))}

      </div>

    </Section>
  );
}

// =========================
// PLAYING XI TAB
// =========================

function PlayingXI({
  match,
  assignments,
  players,
  lineupError,
}) {
  return (
    <div className="space-y-4">

      {lineupError && (

        <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl text-sm text-amber-300">
          {lineupError}
        </div>

      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

        {[match.team1, match.team2].map((team) => {

          const lineup = assignments
            .filter(
              (p) =>
                p.team === team &&
                p.is_playing
            )
            .sort(
              (a, b) =>
                a.batting_order - b.batting_order
            );

          return (

            <Section
              key={team}
              title={team}
              subtitle={`${lineup.length} / 11 Players`}
            >

              {lineup.length === 0 && (
                <EmptyState text="No players assigned." />
              )}

              <div className="divide-y divide-slate-800">

                {lineup.map((assignment) => {

                  const player = players.find(
                    (p) =>
                      Number(p.id) ===
                      Number(assignment.player_id)
                  );

                  const name =
                    player?.name ??
                    player?.player_name ??
                    `Player ${assignment.player_id}`;

                  const initials = name
                    .split(" ")
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase();

                  return (

                    <div
                      key={assignment.id}
                      className="flex items-center gap-3 p-4 hover:bg-slate-800/40"
                    >

                      <span className="text-xs text-slate-500 w-5">
                        {assignment.batting_order}
                      </span>

                      <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-emerald-400 font-bold shrink-0">
                        {initials}
                      </div>

                      <div className="flex-1 min-w-0">

                        <div className="flex items-center gap-2 flex-wrap">

                          <span className="font-semibold text-sm">
                            {name}
                          </span>

                          {assignment.is_captain && (
                            <span className="text-xs text-amber-400">
                              (C)
                            </span>
                          )}

                          {assignment.is_wicketkeeper && (
                            <span className="text-xs text-blue-400">
                              (WK)
                            </span>
                          )}

                        </div>

                        <p className="text-xs text-slate-500 mt-1">
                          {player?.role ?? "Playing XI"}
                        </p>

                      </div>

                    </div>

                  );
                })}

              </div>

            </Section>

          );
        })}

      </div>

    </div>
  );
}

// =========================
// MAIN MATCH DETAILS
// =========================

export default function MatchDetails() {

  const { matchId } = useParams();

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [players, setPlayers] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lineupError, setLineupError] = useState("");
  const [connected, setConnected] = useState(false);

  const [activeTab, setActiveTab] =
    useState("Summary");

  // =========================
  // FETCH PLAYER LINEUPS
  // =========================

  useEffect(() => {

    let disposed = false;

    setPlayers([]);
    setAssignments([]);
    setLineupError("");

    async function fetchLineups() {

      try {

        const [playerResponse, lineupResponse] =
          await Promise.all([

            fetch(`${API_BASE}/players`),

            fetch(
              `${API_BASE}/matches/${matchId}/players`
            ),

          ]);

        if (!playerResponse.ok ||
            !lineupResponse.ok) {
          throw new Error("Unable to load players");
        }

        const [playerData, lineupData] =
          await Promise.all([
            playerResponse.json(),
            lineupResponse.json(),
          ]);

        if (disposed) return;

        setPlayers(
          Array.isArray(playerData)
            ? playerData
            : []
        );

        setAssignments(
          Array.isArray(lineupData)
            ? lineupData
            : []
        );

        setLineupError("");

      } catch (err) {

        console.error("Lineup error:", err);

        if (!disposed) {
          setLineupError(
            "Unable to load player lineups. Check the player APIs."
          );
        }

      }
    }

    fetchLineups();

    return () => {
      disposed = true;
    };

  }, [matchId]);

// =========================
// LIVE MATCH UPDATES
// =========================

useEffect(() => {

  let disposed = false;
  let fetching = false;
  let pendingRefresh = false;

  let socket = null;
  let reconnectTimer = null;
  let reconnectDelay = 1000;

  setLoading(true);
  setConnected(false);
  setMatch(null);
  setBalls([]);
  setError("");
  setActiveTab("Summary");

  // Fetch latest score and recover missed balls
  async function fetchMatchData() {

    if (disposed) return;

    if (fetching) {
      pendingRefresh = true;
      return;
    }

    fetching = true;

    try {

      const [matchData, ballData] =
        await Promise.all([
          getMatch(matchId),
          getMatchBalls(matchId),
        ]);

      if (disposed) return;

      setMatch(matchData);

      setBalls(
        Array.isArray(ballData)
          ? [...ballData].sort(
              (a, b) =>
                Number(a.id ?? 0) -
                Number(b.id ?? 0)
            )
          : []
      );

      setError("");

    } catch (err) {

      console.error("Match fetch error:", err);

      if (!disposed) {
        setError("Unable to fetch match details.");
      }

    } finally {

      fetching = false;

      if (!disposed) {

        setLoading(false);

        if (pendingRefresh) {
          pendingRefresh = false;
          fetchMatchData();
        }

      }

    }

  }

  // Schedule automatic reconnection
  function scheduleReconnect() {

    if (disposed || reconnectTimer !== null) return;

    reconnectTimer = setTimeout(() => {

      reconnectTimer = null;
      connectSocket();

    }, reconnectDelay);

    reconnectDelay = Math.min(
      reconnectDelay * 2,
      15000
    );

  }

  // Connect WebSocket
  function connectSocket() {

    if (disposed) return;

    if (
      socket &&
      (
        socket.readyState === WebSocket.OPEN ||
        socket.readyState === WebSocket.CONNECTING
      )
    ) {
      return;
    }

    try {

      socket = connectMatchSocket(matchId);

      socket.onopen = () => {

        if (disposed) return;

        console.log("WebSocket connected");

        setConnected(true);

        reconnectDelay = 1000;

        // Recover missed deliveries
        fetchMatchData();

      };

      socket.onmessage = () => {

        if (!disposed) {
          fetchMatchData();
        }

      };

      socket.onerror = (err) => {

        console.error("WebSocket error:", err);

        if (!disposed) {

          setConnected(false);
          socket.close();

        }

      };

      socket.onclose = () => {

        if (disposed) return;

        console.log("WebSocket disconnected");

        setConnected(false);

        scheduleReconnect();

      };

    } catch (err) {

      console.error("Connection failed:", err);

      setConnected(false);

      scheduleReconnect();

    }

  }

  // Initial data loading
  fetchMatchData();

  // Start WebSocket
  connectSocket();

  // Fallback polling when disconnected
  const interval = setInterval(() => {

    if (
      !disposed &&
      socket?.readyState !== WebSocket.OPEN
    ) {
      fetchMatchData();
    }

  }, 5000);

  // Cleanup
  return () => {

    disposed = true;

    clearInterval(interval);
    clearTimeout(reconnectTimer);

    if (socket) {

      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;

      socket.close();

    }

  };

}, [matchId]);

  // =========================
  // MATCH CALCULATIONS
  // =========================

  const currentInnings =
    Number(match?.current_innings ?? 1);

  const isSecondInnings =
    currentInnings === 2;

  const isLive =
    match?.status === "live";

  const isCompleted =
    match?.status === "completed";

  const maxOvers = Math.max(
    1,
    Number(match?.max_overs) ||
      DEFAULT_MAX_OVERS
  );

  const maxBalls = maxOvers * 6;

  const score = Number(match?.score ?? 0);

  const wickets =
    Number(match?.wickets ?? 0);

  const overs =
    Number(match?.overs ?? 0);

  const target =
    Number(match?.target ?? 0);

  const ballsCompleted =
    oversToBalls(overs);

  const ballsRemaining = Math.max(
    Number(
      match?.balls_remaining ??
      maxBalls - ballsCompleted
    ),
    0
  );

  const runsRequired = Math.max(
    Number(
      match?.runs_required ??
      target - score
    ),
    0
  );

  const progress = Math.min(
    100,
    Math.max(
      0,
      (ballsCompleted / maxBalls) * 100
    )
  );

  const crr = formatRate(
    match?.crr ??
    (
      ballsCompleted > 0
        ? (score * 6) / ballsCompleted
        : 0
    )
  );

  const rrr =
    isSecondInnings &&
    target > 0 &&
    ballsRemaining > 0 &&
    !isCompleted
      ? formatRate(
          match?.rrr ??
          (runsRequired * 6) / ballsRemaining
        )
      : "--";

  const striker =
    match?.striker_stats ?? null;

  const nonStriker =
    match?.non_striker_stats ?? null;

  const bowler =
    match?.bowler_stats ?? null;

  const battingTeam =
    match?.batting_team ??
    (
      isSecondInnings
        ? match?.team2
        : match?.team1
    );

  const bowlingTeam =
    match?.bowling_team ??
    (
      battingTeam === match?.team1
        ? match?.team2
        : match?.team1
    );

  const team1Score =
    isSecondInnings
      ? match?.first_innings_score
      : score;

  const team1Wickets =
    isSecondInnings
      ? match?.first_innings_wickets
      : wickets;

  const team1Overs =
    isSecondInnings
      ? match?.first_innings_overs
      : overs;

  const currentInningsBalls = balls.filter(
    (ball) =>
      getInnings(ball) === currentInnings
  );

  const recentBalls =
    currentInningsBalls.slice(-6);

  const currentPartnerships =
    buildPartnerships(
      currentInningsBalls,
      players
    );

  const lastPartnership =
    currentPartnerships[
      currentPartnerships.length - 1
    ];

  const currentPartnership =
    lastPartnership &&
    !lastPartnership.completed
      ? lastPartnership
      : null;

  const liveBatters = [

    striker
      ? { ...striker, striker: true }
      : null,

    nonStriker
      ? { ...nonStriker, striker: false }
      : null,

  ].filter(Boolean);

  // =========================
  // MATCH RESULT
  // =========================

  function getMatchResult() {

    if (!match || !isCompleted)
      return "";

    if (match.result)
      return match.result;

    if (match.winner === "Tie")
      return "Match tied!";

    if (match.first_innings_score == null) {

      return match.winner
        ? `${match.winner} won the match`
        : "Match completed";

    }

    if (match.winner === match.team2) {

      return `${match.team2} won by ${
        Math.max(10 - wickets, 0)
      } wickets`;

    }

    if (match.winner === match.team1) {

      return `${match.team1} won by ${
        match.first_innings_score - score
      } runs`;

    }

    return "Match completed";

  }

  // =========================
  // FRONTEND UI
  // =========================

  return (

    <div className="min-h-screen bg-slate-950 text-white">

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">

        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-400 hover:text-emerald-400"
        >
          â† Back to Matches
        </Link>

        {loading && (

          <div className="flex flex-col items-center justify-center py-24">

            <div className="w-10 h-10 border-4 border-slate-700 border-t-emerald-400 rounded-full animate-spin" />

            <p className="text-slate-400 mt-4">
              Loading match details...
            </p>

          </div>

        )}

        {error && (

          <div className="mt-6 bg-red-950/50 border border-red-900 rounded-xl p-4 text-red-400">
            {error}
          </div>

        )}

        {match && (

          <>

            {/* MATCH HEADER */}

            <section className="mt-6 bg-gradient-to-br from-slate-900 to-slate-800 border border-slate-700/60 rounded-2xl p-5 sm:p-8 shadow-xl">

              <div className="flex items-center justify-between gap-3 flex-wrap">

                <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                  isLive
                    ? "bg-red-500/10 text-red-400"
                    : isCompleted
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-slate-700 text-slate-300"
                }`}>

                  <span className={`w-2 h-2 rounded-full ${
                    isLive
                      ? "bg-red-500 animate-pulse"
                      : isCompleted
                        ? "bg-emerald-500"
                        : "bg-slate-400"
                  }`} />

                  {match.status}

                </div>

                <span className="text-sm text-slate-400">
                  Match #{match.id}
                </span>

              </div>

              <h1 className="text-2xl sm:text-4xl font-black mt-5">

                {match.team1}

                <span className="text-slate-500 mx-3">
                  vs
                </span>

                {match.team2}

              </h1>

              <p className="text-sm text-slate-400 mt-3">
                {maxOvers}-over match Â· Innings {currentInnings}
              </p>

              {/* CONNECTION STATUS */}

              <div className="flex items-center gap-2 mt-4">

                <span className={`w-2 h-2 rounded-full ${
                  connected
                    ? "bg-emerald-400 animate-pulse"
                    : "bg-amber-400"
                }`} />

                <span className="text-xs text-slate-400">

                  {connected
                    ? "Live updates connected"
                    : "Using periodic updates"}

                </span>

              </div>

              {/* MATCH SCOREBOARD */}

              <div className="mt-7 bg-slate-950/50 border border-slate-700/50 rounded-2xl p-4 sm:p-6">

                <div className="flex justify-between items-center">

                  <h2 className="font-bold text-lg">
                    Match Scoreboard
                  </h2>

                  <span className="text-xs font-semibold text-emerald-400">
                    INNINGS {currentInnings}
                  </span>

                </div>

                <TeamScore
                  team={match.team1}
                  score={team1Score}
                  wickets={team1Wickets}
                  overs={team1Overs}
                  batting={!isSecondInnings && isLive}
                  description={
                    isSecondInnings || isCompleted
                      ? "First innings completed"
                      : isLive
                        ? "Batting"
                        : "First innings"
                  }
                  color="bg-red-600/20 text-red-400"
                />

                <div className="border-t border-slate-700/60" />

                <TeamScore
                  team={match.team2}
                  score={isSecondInnings ? score : null}
                  wickets={isSecondInnings ? wickets : null}
                  overs={isSecondInnings ? overs : null}
                  batting={isSecondInnings && isLive}
                  description={
                    !isSecondInnings
                      ? "Yet to bat"
                      : isLive
                        ? "Batting"
                        : isCompleted
                          ? "Second innings completed"
                          : "Second innings"
                  }
                  color="bg-amber-500/20 text-amber-400"
                />

                {/* INNINGS PROGRESS */}

                <div className="mt-4">

                  <div className="flex justify-between text-xs text-slate-400 mb-2">

                    <span>Innings progress</span>

                    <span>
                      {ballsCompleted}/{maxBalls} balls
                    </span>

                  </div>

                  <div className="h-2 bg-slate-800 rounded-full overflow-hidden">

                    <div
                      className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 rounded-full transition-all duration-500"
                      style={{
                        width: `${progress}%`,
                      }}
                    />

                  </div>

                </div>

                {/* RUN RATES */}

                <div className="grid grid-cols-3 gap-2 sm:gap-4 mt-6">

                  <StatCard
                    label="CRR"
                    value={crr}
                    color="text-emerald-400"
                  />

                  <StatCard
                    label="Target"
                    value={target > 0 ? target : "--"}
                    color="text-amber-400"
                  />

                  <StatCard
                    label="RRR"
                    value={rrr}
                    color="text-blue-400"
                  />

                </div>

                {/* CHASE INFORMATION */}

                {isSecondInnings &&
                  isLive &&
                  target > 0 && (

                  <div className="mt-6 bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">

                    <p className="text-center text-emerald-300 font-semibold">

                      {runsRequired === 0
                        ? `${battingTeam} reached the target!`
                        : `${battingTeam} needs ${runsRequired} runs from ${ballsRemaining} balls`}

                    </p>

                  </div>

                )}

                {/* MATCH RESULT */}

                {isCompleted && (

                  <div className="mt-6 bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-5 text-center">

                    <div className="text-3xl mb-2">
                      ðŸ†
                    </div>

                    <p className="text-xs text-emerald-400 uppercase tracking-widest mb-2">
                      Match Result
                    </p>

                    <h2 className="text-xl font-bold text-emerald-300">
                      {getMatchResult()}
                    </h2>

                  </div>

                )}

              </div>

            </section>

            {/* =========================
                MATCH NAVIGATION TABS
            ========================= */}

            <nav className="sticky top-0 z-20 mt-6 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">

              <div
                role="tablist"
                aria-label="Match details"
                className="flex overflow-x-auto"
              >

                {MATCH_TABS.map((tab) => (

                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab}
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 min-w-max px-5 sm:px-8 py-4 text-sm sm:text-base font-semibold whitespace-nowrap border-b-2 transition-all ${
                      activeTab === tab
                        ? "border-emerald-400 text-emerald-400 bg-emerald-500/5"
                        : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/50"
                    }`}
                  >
                    {tab}
                  </button>

                ))}

              </div>

            </nav>

            {/* =========================
                SUMMARY TAB
            ========================= */}

            <div className="mt-6">

              {activeTab === "Summary" && (

                <div className="space-y-6">

                  {isLive && (

                    <>

                      <BattingTable
                        title="Current Batters"
                        subtitle={battingTeam}
                        players={liveBatters}
                        live={true}
                      />

                      <BowlingTable
                        title="Current Bowler"
                        subtitle={bowlingTeam}
                        players={bowler ? [bowler] : []}
                      />

                      {currentPartnership && (

                        <Section title="Current Partnership">

                          <div className="p-5">

                            <div className="text-center">

                              <span className="text-3xl font-black text-emerald-400">
                                {currentPartnership.runs}
                              </span>

                              <span className="text-slate-400 ml-2">
                                ({currentPartnership.balls} balls)
                              </span>

                            </div>

                            <div className="flex justify-between gap-3 mt-4 text-sm">

                              <span className="text-emerald-400">
                                {striker?.name ?? "--"}
                              </span>

                              <span className="text-blue-400">
                                {nonStriker?.name ?? "--"}
                              </span>

                            </div>

                            <button
                              onClick={() =>
                                setActiveTab("Partnerships")
                              }
                              className="w-full mt-5 py-2 rounded-lg bg-slate-800 text-sm text-slate-300 hover:text-emerald-400"
                            >
                              View all partnerships â†’
                            </button>

                          </div>

                        </Section>

                      )}

                    </>

                  )}

                  {/* RECENT DELIVERIES */}

                  <Section
                    title="Recent Deliveries"
                    subtitle="Last 6 deliveries"
                  >

                    <div className="p-5">

                      {recentBalls.length === 0 && (

                        <p className="text-sm text-slate-400">
                          No deliveries yet.
                        </p>

                      )}

                      <div className="flex flex-wrap gap-3">

                        {recentBalls.map((ball, index) => (

                          <div
                            key={ball.id ?? index}
                            className={`w-11 h-11 rounded-full flex items-center justify-center font-bold shadow-md ${getBallColor(ball)}`}
                          >
                            {getBallLabel(ball)}
                          </div>

                        ))}

                      </div>

                      <div className="flex flex-wrap gap-4 mt-5 text-xs text-slate-400">

                        <span className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          Four
                        </span>

                        <span className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-blue-500" />
                          Six
                        </span>

                        <span className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-red-500" />
                          Wicket
                        </span>

                        <span className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-amber-500" />
                          Extra
                        </span>

                      </div>

                    </div>

                  </Section>

                  {/* LATEST COMMENTARY */}

                  <Section title="Latest Commentary">

                    {balls.length === 0 ? (

                      <EmptyState text="Waiting for the first delivery..." />

                    ) : (

                      <div className="divide-y divide-slate-800">

                        {[...balls]
                          .reverse()
                          .slice(0, 3)
                          .map((ball, index) => (

                            <div
                              key={ball.id ?? index}
                              className="flex items-center gap-4 p-4"
                            >

                              <span className="text-xs text-slate-400">
                                {ball.over_number}.{ball.ball_number}
                              </span>

                              <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold shrink-0 ${getBallColor(ball)}`}>
                                {getBallLabel(ball)}
                              </div>

                              <p className="text-sm text-slate-300">
                                {ball.commentary}
                              </p>

                            </div>

                          ))}

                      </div>

                    )}

                    <button
                      onClick={() =>
                        setActiveTab("Commentary")
                      }
                      className="w-full p-4 text-sm font-semibold text-emerald-400 border-t border-slate-800 hover:bg-slate-800"
                    >
                      View full commentary â†’
                    </button>

                  </Section>

                  {isCompleted && (

                    <button
                      onClick={() =>
                        setActiveTab("Scorecard")
                      }
                      className="w-full py-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold"
                    >
                      View Full Match Scorecard
                    </button>

                  )}

                </div>

              )}

              {/* SCORECARD TAB */}

              {activeTab === "Scorecard" && (

                <Scorecard
                  match={match}
                  balls={balls}
                  players={players}
                  assignments={assignments}
                />

              )}

              {/* PARTNERSHIPS TAB */}

              {activeTab === "Partnerships" && (

                <Partnerships
                  match={match}
                  balls={balls}
                  players={players}
                />

              )}

              {/* COMMENTARY TAB */}

              {activeTab === "Commentary" && (

                <Commentary balls={balls} />

              )}

              {/* PLAYING XI TAB */}

            {activeTab === "Playing XI" && (
            <PlayingXI
            match={match}
            assignments={assignments}
            players={players}
            lineupError={lineupError}
            />
            )}

            {/* LIVE FAN CHAT TAB */}

{activeTab === "Fan Chat" && (
  <FanChat key={match.id} matchId={match.id} />
)}

{/* FAN PREDICTIONS TAB */}

            {activeTab === "Predictions" && (
              <Predictions
              key={match.id}
              match={match}
              balls={balls}
              />
          )}

            </div>

            {/* FOOTER */}

            <footer className="text-center text-xs text-slate-600 py-8">
              Krikbuzz Live Â· Real-time cricket updates
            </footer>

          </>

        )}

      </main>

    </div>

  );
} 

