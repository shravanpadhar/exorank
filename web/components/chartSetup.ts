import {
  Chart,
  Legend,
  LinearScale,
  LineElement,
  LogarithmicScale,
  PointElement,
  ScatterController,
  Tooltip,
} from "chart.js";
import { COLORS } from "@/lib/theme";

Chart.register(LinearScale, LogarithmicScale, PointElement, LineElement, ScatterController, Tooltip, Legend);
Chart.defaults.color = COLORS.muted;
Chart.defaults.borderColor = COLORS.border;

export const axisTitle = (text: string) => ({ display: true, text, color: COLORS.text });
