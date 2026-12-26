import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";

import {
  getMatch,
  getMatchBalls,
  connectMatchSocket,
} from "../services/api";

const MAX_OVERS = 5;
const MAX_BALLS = MAX_OVERS * 6;

// Convert cricket overs into completed balls
function oversToBalls(overs) {
  const value = Number(overs ?? 0);
  const completedOvers = Math.floor(value);
  const remainingBalls = Math.round(
    (value - completedOvers) * 10
  );

  return completedOvers * 6 + remainingBalls;
}

function formatOvers(overs) {
  return Number(overs ?? 0).toFixed(1);
}

export default function MatchDetails() {
  const { matchId } = useParams();

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let disposed = false;
    let fetching = false;

    setLoading(true);
    setConnected(false);
    setMatch(null);
    setBalls([]);
    setError("");

    async function fetchMatchData() {
      if (disposed || fetching) return;

      fetching = true;

      try {
        const [matchData, ballData] = await Promise.all([
          getMatch(matchId),
          getMatchBalls(matchId),
        ]);

        if (disposed) return;

        setMatch(matchData);
        setBalls(ballData);
        setError("");
      } catch (err) {
        console.error(err);

        if (!disposed) {
          setError("Unable to fetch match details.");
        }
      } finally {
        fetching = false;

        if (!disposed) {
          setLoading(false);
        }
      }
    }

    fetchMatchData();

    const socket = connectMatchSocket(matchId);

    socket.onopen = () => {
      if (disposed) return;

      setConnected(true);
      fetchMatchData();
    };

    socket.onmessage = () => {
      fetchMatchData();
    };

    socket.onerror = (err) => {
      console.error("WebSocket error:", err);
    };

    socket.onclose = () => {
      if (!disposed) {
        setConnected(false);
      }
    };

    // Backup polling
    const interval = setInterval(fetchMatchData, 5000);

    return () => {
      disposed = true;
      clearInterval(interval);
      socket.close();
    };
  }, [matchId]);

  function getBallLabel(ball) {
    if (ball.event === "wicket") return "W";
    return ball.runs ?? 0;
  }

  function getBallColor(ball) {
    if (ball.event === "wicket") return "bg-red-600";
    if (ball.runs === 6) return "bg-blue-600";
    if (ball.runs === 4) return "bg-green-600";

    return "bg-slate-700";
  }

  // Scoreboard calculations
  const currentInnings = match?.current_innings ?? 1;
  const isSecondInnings = currentInnings === 2;
  const isLive = match?.status === "live";
  const isCompleted = match?.status === "completed";

  const score = match?.score ?? 0;
  const wickets = match?.wickets ?? 0;
  const overs = match?.overs ?? 0;
  const target = match?.target ?? 0;

  const ballsCompleted = oversToBalls(overs);

  const ballsRemaining = Math.max(
    MAX_BALLS - ballsCompleted,
    0
  );

  const runsRequired = Math.max(
    target - score,
    0
  );

  // Current Run Rate
  const crr =
    ballsCompleted > 0
      ? ((score * 6) / ballsCompleted).toFixed(2)
      : "0.00";

  // Required Run Rate
  const rrr =
    isSecondInnings && target > 0 && ballsRemaining > 0
      ? ((runsRequired * 6) / ballsRemaining).toFixed(2)
      : "--";

  // First team scoreboard
  const team1Score = isSecondInnings
    ? match?.first_innings_score
    : score;

  const team1Wickets = isSecondInnings
    ? match?.first_innings_wickets
    : wickets;

  const team1Overs = isSecondInnings
    ? match?.first_innings_overs
    : overs;

  // Second team scoreboard
  const team2Score = isSecondInnings ? score : 0;
  const team2Wickets = isSecondInnings ? wickets : 0;
  const team2Overs = isSecondInnings ? overs : 0;

  // Recent deliveries from current innings
  const currentInningsBalls = balls.filter((ball) =>
    ball.commentary?.startsWith(
      `Innings ${currentInnings}:`
    )
  );

  const recentBalls = currentInningsBalls.slice(-6);
  const commentary = [...balls].reverse();

  // Match result
  function getMatchResult() {
    if (!match || !isCompleted) return "";

    if (match.winner === "Tie") {
      return "Match tied!";
    }

    if (match.first_innings_score == null) {
      return match.winner
        ? `${match.winner} won the match`
        : "Match completed";
    }

    if (match.winner === match.team2) {
      return `${match.team2} won by ${
        10 - wickets
      } wickets`;
    }

    if (match.winner === match.team1) {
      return `${match.team1} won by ${
        match.first_innings_score - score
      } runs`;
    }

    return "Match completed";
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <main className="max-w-5xl mx-auto px-6 py-8">

        <Link
          to="/"
          className="text-blue-400 hover:text-blue-300"
        >
          ← Back to Matches
        </Link>

        {loading && (
          <p className="mt-8 text-gray-400">
            Loading match details...
          </p>
        )}

        {error && (
          <p className="mt-8 text-red-400">
            {error}
          </p>
        )}

        {match && (
          <>
            {/* Match Header */}
            <div className="mt-6 bg-slate-900 border border-slate-800 rounded-xl p-6">

              <div className="flex justify-between items-center">

                <span
                  className={`font-bold uppercase ${
                    isLive
                      ? "text-red-400"
                      : isCompleted
                      ? "text-green-400"
                      : "text-gray-400"
                  }`}
                >
                  {match.status}
                </span>

                <span className="text-gray-400 text-sm">
                  Match #{match.id}
                </span>

              </div>

              <h1 className="text-3xl font-bold mt-4">
                {match.team1} vs {match.team2}
              </h1>

              <p className="text-sm text-gray-400 mt-2">
                {MAX_OVERS}-over match
              </p>

              <div className="flex items-center gap-2 mt-4">

                <span
                  className={`w-3 h-3 rounded-full ${
                    connected
                      ? "bg-green-500 animate-pulse"
                      : "bg-gray-500"
                  }`}
                />

                <span className="text-sm text-gray-400">
                  {connected
                    ? "Live updates connected"
                    : "Using periodic updates"}
                </span>

              </div>

              {/* Full Match Scoreboard */}
              <div className="mt-6 bg-slate-800 rounded-xl p-6">

                <div className="flex justify-between items-center mb-6">

                  <h2 className="text-xl font-bold">
                    Match Scoreboard
                  </h2>

                  <span className="text-blue-400 text-sm">
                    Innings {currentInnings}
                  </span>

                </div>

                {/* First Team */}
                <div className="flex justify-between items-center border-b border-slate-700 pb-5">

                  <div>

                    <p className="text-xl font-bold">
                      {match.team1}
                    </p>

                    <p className="text-sm text-gray-400 mt-1">
                      {isSecondInnings
                        ? "First innings completed"
                        : isLive
                        ? "🏏 Batting"
                        : "First innings"}
                    </p>

                  </div>

                  <div className="text-right">

                    <h2 className="text-3xl font-bold">
                      {team1Score == null ||
                      team1Wickets == null
                        ? "--"
                        : `${team1Score}/${team1Wickets}`}
                    </h2>

                    <p className="text-gray-400 text-sm mt-1">
                      {team1Overs == null
                        ? "--"
                        : `${formatOvers(team1Overs)} overs`}
                    </p>

                  </div>

                </div>

                {/* Second Team */}
                <div className="flex justify-between items-center pt-5">

                  <div>

                    <p className="text-xl font-bold">
                      {match.team2}
                    </p>

                    <p className="text-sm text-gray-400 mt-1">
                      {!isSecondInnings
                        ? "Yet to bat"
                        : isLive
                        ? "🏏 Batting"
                        : isCompleted
                        ? "Second innings completed"
                        : "Second innings"}
                    </p>

                  </div>

                  <div className="text-right">

                    <h2 className="text-3xl font-bold">
                      {isSecondInnings
                        ? `${team2Score}/${team2Wickets}`
                        : "--"}
                    </h2>

                    <p className="text-gray-400 text-sm mt-1">
                      {isSecondInnings
                        ? `${formatOvers(team2Overs)} overs`
                        : "--"}
                    </p>

                  </div>

                </div>

                {/* Match Statistics */}
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-6">

                  <div className="bg-slate-900 rounded-lg p-4 text-center">

                    <p className="text-sm text-gray-400">
                      CRR
                    </p>

                    <p className="text-2xl font-bold text-blue-400 mt-2">
                      {crr}
                    </p>

                  </div>

                  <div className="bg-slate-900 rounded-lg p-4 text-center">

                    <p className="text-sm text-gray-400">
                      Target
                    </p>

                    <p className="text-2xl font-bold text-yellow-400 mt-2">
                      {target > 0 ? target : "--"}
                    </p>

                  </div>

                  <div className="bg-slate-900 rounded-lg p-4 text-center">

                    <p className="text-sm text-gray-400">
                      RRR
                    </p>

                    <p className="text-2xl font-bold text-orange-400 mt-2">
                      {isCompleted ? "--" : rrr}
                    </p>

                  </div>

                </div>

                {/* Second Innings Chase Information */}
                {isSecondInnings && isLive && target > 0 && (

                  <div className="mt-6 bg-blue-950 border border-blue-800 rounded-lg p-4">

                    <p className="text-blue-200 text-center font-semibold">

                      {runsRequired === 0
                        ? `${match.team2} reached the target!`
                        : `${match.team2} needs ${runsRequired} runs from ${ballsRemaining} balls`}

                    </p>

                  </div>

                )}

                {/* Final Match Result */}
                {isCompleted && (

                  <div className="mt-6 bg-green-950 border border-green-800 rounded-lg p-4">

                    <p className="text-green-400 text-center font-bold text-lg">
                      🏆 {getMatchResult()}
                    </p>

                  </div>

                )}

              </div>

            </div>

            {/* Recent Deliveries */}
            <div className="mt-6 bg-slate-900 border border-slate-800 rounded-xl p-6">

              <h2 className="text-xl font-bold mb-4">
                Recent Deliveries
              </h2>

              {recentBalls.length === 0 && (
                <p className="text-gray-400">
                  No deliveries yet in this innings.
                </p>
              )}

              <div className="flex flex-wrap gap-3">

                {recentBalls.map((ball) => (

                  <div
                    key={ball.id}
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${getBallColor(ball)}`}
                  >
                    {getBallLabel(ball)}
                  </div>

                ))}

              </div>

            </div>

            {/* Ball-by-Ball Commentary */}
            <div className="mt-6 bg-slate-900 border border-slate-800 rounded-xl p-6">

              <div className="flex justify-between items-center mb-6">

                <h2 className="text-xl font-bold">
                  Ball-by-Ball Commentary
                </h2>

                <span className="text-sm text-gray-400">
                  {balls.length} deliveries
                </span>

              </div>

              {commentary.length === 0 && (
                <p className="text-gray-400">
                  Waiting for the first delivery...
                </p>
              )}

              <div className="space-y-4">

                {commentary.map((ball) => (

                  <div
                    key={ball.id}
                    className="flex items-start gap-4 border-b border-slate-800 pb-4"
                  >

                    <span className="text-gray-400 font-semibold w-12 shrink-0">
                      {ball.over_number}.{ball.ball_number}
                    </span>

                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center font-bold shrink-0 ${getBallColor(ball)}`}
                    >
                      {getBallLabel(ball)}
                    </div>

                    <div className="flex-1">

                      <p className="text-gray-200">
                        {ball.commentary}
                      </p>

                      <p className="text-xs text-gray-500 uppercase mt-1">
                        {ball.event}
                      </p>

                    </div>

                  </div>

                ))}

              </div>

            </div>

          </>
        )}

      </main>
    </div>
  );
}