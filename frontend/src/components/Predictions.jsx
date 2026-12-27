
import { useEffect, useState } from "react";

import {
  predictWinner,
  predictNextBall,
  getMyPredictions,
} from "../services/api";
import AuthPanel from "./AuthPanel";
import Leaderboard from "./Leaderboard";

const OUTCOMES = [
  { value: "dot", label: "Dot Ball", icon: "0", points: 10 },
  { value: "single", label: "Single", icon: "1", points: 10 },
  { value: "double", label: "Double", icon: "2", points: 15 },
  { value: "triple", label: "Triple", icon: "3", points: 20 },
  { value: "four", label: "Four", icon: "4", points: 20 },
  { value: "six", label: "Six", icon: "6", points: 25 },
  { value: "wicket", label: "Wicket", icon: "W", points: 30 },
];

function getError(error) {
  const detail = error.response?.data?.detail;

  if (error.response?.status === 401) {
    return "Please log in to participate in predictions.";
  }

  return typeof detail === "string"
    ? detail
    : "Unable to process prediction. Please try again.";
}

export default function Predictions({ match, balls = [] }) {
  const [data, setData] = useState(null);
  const [selectedWinner, setSelectedWinner] = useState("");
  const [selectedBall, setSelectedBall] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");

  const matchId = Number(match.id);
  const isLive = match.status === "live";

  const nextDelivery = balls.length + 1;

  const winnerOpen =
    match.status === "upcoming" ||
    (isLive && Number(match.current_innings ?? 1) === 1);

  async function refreshPredictions() {
    try {
      const result = await getMyPredictions();
      setData(result);
      setLoadError("");
    } catch (err) {
      setLoadError(getError(err));
    }
  }

  useEffect(() => {
    let active = true;
    let fetching = false;

    async function load() {
      if (fetching) return;

      fetching = true;

      try {
        const result = await getMyPredictions();

        if (active) {
          setData(result);
          setLoadError("");
        }
      } catch (err) {
        if (active) setLoadError(getError(err));
      } finally {
        fetching = false;
      }
    }

    load();

    const timer = setInterval(load, 2000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [matchId]);

  useEffect(() => {
    setSelectedBall("");
  }, [nextDelivery]);

  const winnerPredictions = (
    data?.winner_predictions ??
    data?.match_predictions ??
    data?.predictions ??
    []
  ).filter((item) => Number(item.match_id) === matchId);

  const ballPredictions = (
    data?.ball_predictions ?? []
  ).filter((item) => Number(item.match_id) === matchId);

  const existingWinner = winnerPredictions[0];

  const existingBall = ballPredictions.find(
    (item) => Number(item.delivery_number) === nextDelivery
  );

  async function submitWinner() {
    if (!selectedWinner || busy || !winnerOpen) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await predictWinner(matchId, selectedWinner);

      setMessage("Winner prediction submitted successfully!");
      setSelectedWinner("");

      await refreshPredictions();
    } catch (err) {
      setError(getError(err));
    } finally {
      setBusy(false);
    }
  }

  async function submitBall() {
    if (!selectedBall || busy || !isLive) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const result = await predictNextBall(
        matchId,
        selectedBall
      );

      setMessage(
        result?.delivery_number
          ? `Prediction submitted for delivery ${result.delivery_number}!`
          : "Ball prediction submitted successfully!"
      );

      setSelectedBall("");

      await refreshPredictions();
    } catch (err) {
      setError(getError(err));
    } finally {
      setBusy(false);
    }
  }

  const panel =
    "bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6";

  const submitClass =
    "w-full mt-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold disabled:opacity-40 disabled:cursor-not-allowed";

    return (
     <div className="space-y-6">

       <AuthPanel />
       <Leaderboard />

      {/* HEADER AND POINTS */}

      <section className={panel}>
        <div className="flex justify-between items-center gap-4">
          <div>
            <h2 className="text-xl font-bold">
              Fan Predictions
            </h2>

            <p className="text-sm text-slate-400 mt-2">
              Predict cricket outcomes and earn points.
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs text-slate-400">
              YOUR POINTS
            </p>

            <p className="text-3xl font-black text-emerald-400">
              {data?.total_points ?? "--"}
            </p>
          </div>
        </div>
      </section>

      {loadError && (
        <div className="p-4 rounded-xl bg-amber-500/10 text-amber-300">
          {loadError}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 text-red-400">
          {error}
        </div>
      )}

      {message && (
        <div className="p-4 rounded-xl bg-emerald-500/10 text-emerald-400">
          {message}
        </div>
      )}

      {/* WINNER PREDICTION */}

      <section className={panel}>
        <h2 className="text-lg font-bold">
          Predict Match Winner
        </h2>

        <p className="text-sm text-emerald-400 mt-2">
          Correct prediction: +50 points
        </p>

        <div className="grid grid-cols-2 gap-4 mt-5">
          {[match.team1, match.team2].map((team) => (
            <button
              key={team}
              disabled={
                !data || !winnerOpen ||
                !!existingWinner || busy
              }
              onClick={() => setSelectedWinner(team)}
              className={`p-6 rounded-xl border font-bold transition ${
                selectedWinner === team ||
                existingWinner?.predicted_winner === team
                  ? "bg-emerald-500/10 border-emerald-500 text-emerald-400"
                  : "bg-slate-950 border-slate-700 text-slate-300"
              }`}
            >
              <div className="text-2xl mb-2">
                {team.slice(0, 3).toUpperCase()}
              </div>

              {team}
            </button>
          ))}
        </div>

        {existingWinner ? (
          <p className="mt-4 text-emerald-400 text-sm">
            Your prediction: {existingWinner.predicted_winner}
            {" · "}
            Points: {existingWinner.points ?? 0}
          </p>
        ) : !winnerOpen ? (
          <p className="mt-4 text-slate-400 text-sm">
            Winner predictions are closed.
          </p>
        ) : (
          <button
            disabled={!data || !selectedWinner || busy}
            onClick={submitWinner}
            className={submitClass}
          >
            {busy ? "Submitting..." : "Submit Winner Prediction"}
          </button>
        )}
      </section>

      {/* NEXT BALL PREDICTION */}

      <section className={panel}>
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-bold">
            Predict Next Ball
          </h2>

          <span className={`text-xs font-bold ${
            isLive ? "text-red-400" : "text-slate-500"
          }`}>
            {isLive ? "● LIVE" : "CLOSED"}
          </span>
        </div>

        <p className="text-sm text-slate-400 mt-2">
          {isLive
            ? `Upcoming delivery: #${nextDelivery}`
            : "Ball predictions are available during live matches."}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          {OUTCOMES.map((outcome) => (
            <button
              key={outcome.value}
              disabled={
                !data || !isLive ||
                !!existingBall || busy
              }
              onClick={() => setSelectedBall(outcome.value)}
              className={`p-4 rounded-xl border transition ${
                selectedBall === outcome.value ||
                existingBall?.predicted_outcome === outcome.value
                  ? "bg-emerald-500/10 border-emerald-500"
                  : "bg-slate-950 border-slate-800"
              }`}
            >
              <div className={`text-3xl font-black ${
                outcome.value === "wicket"
                  ? "text-red-400"
                  : outcome.value === "six"
                    ? "text-blue-400"
                    : "text-emerald-400"
              }`}>
                {outcome.icon}
              </div>

              <p className="text-sm font-semibold mt-2">
                {outcome.label}
              </p>

              <p className="text-xs text-emerald-400 mt-1">
                +{outcome.points} points
              </p>
            </button>
          ))}
        </div>

        {existingBall ? (
          <div className="mt-5 p-4 bg-slate-950 rounded-xl text-center text-amber-400">
            Prediction submitted: {existingBall.predicted_outcome}
            <p className="text-xs mt-2">
              Waiting for the delivery result...
            </p>
          </div>
        ) : (
          <button
            disabled={
              !data || !selectedBall || busy || !isLive
            }
            onClick={submitBall}
            className={submitClass}
          >
            {busy ? "Submitting..." : "Submit Ball Prediction"}
          </button>
        )}
      </section>

      {/* PREDICTION HISTORY */}

      <section className={panel}>
        <h2 className="text-lg font-bold mb-5">
          My Ball Predictions
        </h2>

        {ballPredictions.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">
            No ball predictions submitted yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-slate-400 bg-slate-950">
                <tr>
                  <th className="p-3 text-left">Delivery</th>
                  <th className="p-3 text-left">Prediction</th>
                  <th className="p-3 text-left">Actual</th>
                  <th className="p-3 text-left">Status</th>
                  <th className="p-3 text-right">Points</th>
                </tr>
              </thead>

              <tbody>
                {[...ballPredictions]
                  .sort((a, b) =>
                    b.delivery_number - a.delivery_number
                  )
                  .map((item) => (
                    <tr
                      key={item.id}
                      className="border-t border-slate-800"
                    >
                      <td className="p-3">
                        #{item.delivery_number}
                      </td>

                      <td className="p-3 capitalize">
                        {item.predicted_outcome}
                      </td>

                      <td className="p-3 capitalize">
                        {item.actual_outcome ?? "--"}
                      </td>

                      <td className={`p-3 capitalize ${
                        item.status === "correct"
                          ? "text-emerald-400"
                          : item.status === "incorrect"
                            ? "text-red-400"
                            : "text-amber-400"
                      }`}>
                        {item.status}
                      </td>

                      <td className="p-3 text-right font-bold text-emerald-400">
                        +{item.points ?? 0}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

    </div>
  );
}
