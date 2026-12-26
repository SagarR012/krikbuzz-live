
import axios from "axios";

const api = axios.create({
  baseURL: "http://127.0.0.1:8000",
});

// Get all matches
export const getMatches = async () => {
  const response = await api.get("/api/matches");
  return response.data;
};

// Get live matches
export const getLiveMatches = async () => {
  const response = await api.get("/api/matches/live");
  return response.data;
};

// Get specific match details
export const getMatch = async (matchId) => {
  const response = await api.get(
    `/api/matches/${matchId}`
  );
  return response.data;
};

// Get ball-by-ball commentary
export const getMatchBalls = async (matchId) => {
  const response = await api.get(
    `/api/matches/${matchId}/balls`
  );
  return response.data;
};

// Connect to match WebSocket
export const connectMatchSocket = (matchId) => {
  return new WebSocket(
    `ws://127.0.0.1:8000/ws/matches/${matchId}`
  );
};

export default api;
