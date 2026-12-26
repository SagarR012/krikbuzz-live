
import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import Navbar from "./components/Navbar";
import MatchCard from "./components/MatchCard";
import MatchDetails from "./pages/MatchDetails";

import {
  getMatches,
  connectMatchSocket,
} from "./services/api";

function Home() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("Home");
  const [connectedCount, setConnectedCount] = useState(0);

  useEffect(() => {
    const sockets = new Map();
    const connected = new Set();

    let disposed = false;
    let fetching = false;

    function connectSocket(matchId) {
      if (disposed || sockets.has(matchId)) return;

      const socket = connectMatchSocket(matchId);
      sockets.set(matchId, socket);

      socket.onopen = () => {
        if (disposed) return;

        connected.add(matchId);
        setConnectedCount(connected.size);

        console.log(`WebSocket connected: Match ${matchId}`);
        fetchMatches();
      };

      socket.onmessage = (event) => {
        if (disposed) return;

        console.log("Live update:", event.data);
        fetchMatches();
      };

      socket.onerror = (error) => {
        console.error("WebSocket error:", error);
      };

      socket.onclose = () => {
        if (sockets.get(matchId) === socket) {
          sockets.delete(matchId);
          connected.delete(matchId);
        }

        if (!disposed) {
          setConnectedCount(connected.size);
        }
      };
    }

    async function fetchMatches() {
      if (disposed || fetching) return;

      fetching = true;

      try {
        const data = await getMatches();

        if (disposed) return;

        setMatches(data);
        setError("");

        const activeIds = new Set(
          data
            .filter((match) =>
              ["live", "upcoming"].includes(
                (match.status || "").toLowerCase()
              )
            )
            .map((match) => match.id)
        );

        activeIds.forEach((id) => {
          connectSocket(id);
        });

        sockets.forEach((socket, id) => {
          if (!activeIds.has(id)) {
            sockets.delete(id);
            connected.delete(id);
            socket.close();
          }
        });

        setConnectedCount(connected.size);

      } catch (err) {
        console.error(err);

        if (!disposed) {
          setError("Unable to fetch matches from backend.");
        }
      } finally {
        fetching = false;

        if (!disposed) {
          setLoading(false);
        }
      }
    }

    fetchMatches();

    const interval = setInterval(fetchMatches, 5000);

    return () => {
      disposed = true;
      clearInterval(interval);

      sockets.forEach((socket) => socket.close());
      sockets.clear();
      connected.clear();
    };
  }, []);

  const filteredMatches = matches.filter((match) => {
    const status = (match.status || "").toLowerCase();

    if (activeTab === "Live Scores") {
      return status === "live";
    }

    if (activeTab === "Upcoming") {
      return status === "upcoming";
    }

    if (activeTab === "Results") {
      return status === "completed";
    }

    return true;
  });

  const headings = {
    Home: "Cricket Matches",
    "Live Scores": "Live Cricket Matches",
    Upcoming: "Upcoming Matches",
    Results: "Match Results",
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">

      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      <main className="max-w-7xl mx-auto px-6 py-10">

        <h1 className="text-4xl font-bold">
          Welcome to Krikbuzz Live
        </h1>

        <p className="text-gray-400 mt-3">
          Real-time cricket scores, live commentary
          and match updates.
        </p>

        <div className="flex items-center gap-2 mt-4">
          <span
            className={`w-3 h-3 rounded-full ${
              connectedCount > 0
                ? "bg-green-500 animate-pulse"
                : "bg-gray-500"
            }`}
          />

          <span className="text-sm text-gray-400">
            {connectedCount > 0
              ? "Live updates connected"
              : "Waiting for active matches"}
          </span>
        </div>

        <h2 className="text-2xl font-semibold mt-10 mb-6">
          {headings[activeTab]}
        </h2>

        {loading && (
          <p className="text-gray-400">
            Loading matches...
          </p>
        )}

        {error && (
          <p className="text-red-400">{error}</p>
        )}

        {!loading && !error && filteredMatches.length === 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center">
            <p className="text-gray-400">
              No matches available.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

          {filteredMatches.map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}

        </div>

      </main>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>

        <Route path="/" element={<Home />} />

        <Route
          path="/matches/:matchId"
          element={<MatchDetails />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
