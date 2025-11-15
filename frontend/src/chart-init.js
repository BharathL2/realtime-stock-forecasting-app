import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  TimeScale,
  Tooltip,
  Legend,
  LineElement,
  PointElement,
  Filler,
} from "chart.js";
import {
  CandlestickController,
  OhlcController,
  CandlestickElement,
  OhlcElement,
} from "./vendor/chartjs-chart-financial.esm.js";
import "chartjs-adapter-date-fns";

ChartJS.register(
  CategoryScale,
  LinearScale,
  TimeScale,
  Tooltip,
  Legend,
  LineElement,
  PointElement,
  Filler,
  CandlestickController,
  OhlcController,
  CandlestickElement,
  OhlcElement
);
