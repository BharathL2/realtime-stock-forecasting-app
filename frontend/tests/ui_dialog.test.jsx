import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { UIProvider } from "../src/contexts/UIContext";
import useUI from "../src/hooks/useUI";
import ActionDialog from "../src/components/ActionDialog";

function Harness() {
  const ui = useUI();

  return (
    <>
      <button
        type="button"
        onClick={() =>
          ui.openDialog({
            title: "Dialog Title",
            body: "Body copy",
          })
        }
      >
        Launch dialog
      </button>
      <ActionDialog
        open={ui.open}
        title={ui.title}
        body={ui.body}
        actions={ui.actions}
        onClose={ui.closeDialog}
      />
    </>
  );
}

test("opens dialog with provided title", () => {
  render(
    <UIProvider>
      <Harness />
    </UIProvider>
  );

  fireEvent.click(screen.getByText("Launch dialog"));

  expect(screen.getByRole("dialog", { name: "Dialog Title" })).toBeInTheDocument();
  expect(screen.getByText("Body copy")).toBeInTheDocument();
});
