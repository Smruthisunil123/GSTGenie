import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

import invoiceRoutes from "./routes/invoice.routes.js";
import agentRoutes from "./routes/agent.routes.js";
import reminderRoutes from "./reminder/reminder.routes.js";
import "./reminder/reminder.cron.js";

const app = express();

app.use(cors());
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

app.use("/api/invoices", invoiceRoutes);
app.use("/api/agent", agentRoutes);
app.use("/api/reminder", reminderRoutes);

export default app;
