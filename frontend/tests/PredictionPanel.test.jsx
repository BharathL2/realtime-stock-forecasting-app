import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "../src/api/api";
import PredictionPanel from "../src/components/PredictionPanel";

jest.mock("../src/api/api");

describe("PredictionPanel", () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  test("shows prediction result after API resolves", async () => {
    api.postPredict.mockResolvedValue({
      current_price: 101.23,
      predicted_price: 103.55,
      confidence: 0.82,
    });

    render(<PredictionPanel symbol="AAPL" />);

    fireEvent.click(screen.getByText("Predict"));

    await waitFor(() =>
      expect(screen.getByText("103.55")).toBeInTheDocument()
    );
  });

  test("renders backend unavailable on failure", async () => {
    api.postPredict.mockRejectedValue(new Error("Network down"));

    render(<PredictionPanel symbol="MSFT" autoRun />);

    await waitFor(() =>
      expect(screen.getByText(/backend unavailable/i)).toBeInTheDocument()
    );
  });
});
