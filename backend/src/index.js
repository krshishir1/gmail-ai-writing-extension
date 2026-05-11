import express from "express";
import cors from "cors";
import "dotenv/config";
import aiRoutes from "./routes/ai.routes.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
    res.send("Activate Fellow Backend running");
});

// Health check
app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "activate-fellow-backend" });
});

// AI Routes
app.use("/api/ai", aiRoutes);

const server = app.listen(PORT, () => {
    console.log(`Activate Fellow Backend running on http://localhost:${PORT}`);
});

