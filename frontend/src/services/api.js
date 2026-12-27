import axios from "axios";

const api = axios.create({
  baseURL: "http://127.0.0.1:8000",
});

// AUTHENTICATION

api.interceptors.request.use((config) => {
  const token =
    localStorage.getItem("token") ||
    localStorage.getItem("access_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// MATCH APIs

export const getMatches = async () => {
  const response = await api.get("/api/matches");
  return response.data;
};

export const getLiveMatches = async () => {
  const response = await api.get("/api/matches/live");
  return response.data;
};

export const getMatch = async (matchId) => {
  const response = await api.get(
    `/api/matches/${matchId}`
  );
  return response.data;
};

export const getMatchBalls = async (matchId) => {
  const response = await api.get(
    `/api/matches/${matchId}/balls`
  );
  return response.data;
};

// WEBSOCKET

export const connectMatchSocket = (matchId) => {
  return new WebSocket(
    `ws://127.0.0.1:8000/ws/matches/${matchId}`
  );
};

// PREDICTION APIs

export const predictWinner = async (matchId, winner) => {
  const response = await api.post(
    "/api/predictions/winner",
    {
      match_id: Number(matchId),
      predicted_winner: winner,
    }
  );

  return response.data;
};

export const predictNextBall = async (matchId, outcome) => {
  const response = await api.post(
    "/api/predictions/next-ball",
    {
      match_id: Number(matchId),
      predicted_outcome: outcome,
    }
  );

  return response.data;
};

export const getMyPredictions = async () => {
  const response = await api.get(
    "/api/predictions/my"
  );

  return response.data;
};

export const getLeaderboard = async () => {
  const response = await api.get(
    "/api/predictions/leaderboard"
  );

  return response.data;
};
// AUTHENTICATION APIs

export const loginUser = async (email, password) => {
  const response = await api.post("/api/auth/login", {
    email,
    password,
  });

  const token =
    response.data.access_token || response.data.token;

  if (!token) {
    throw new Error("Login token not received");
  }

  localStorage.setItem("token", token);

  return response.data;
};

export const registerUser = async (username, email, password) => {
  const response = await api.post("/api/auth/register", {
    username,
    email,
    password,
  });

  return response.data;
};

export const getCurrentUser = async () => {
  const response = await api.get("/api/auth/me");
  return response.data;
};

export const logoutUser = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("access_token");
};

export default api;