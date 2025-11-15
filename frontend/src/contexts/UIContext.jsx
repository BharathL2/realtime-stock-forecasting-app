import React, { createContext, useCallback, useMemo, useState } from "react";

const initialState = {
  open: false,
  title: "",
  body: null,
  actions: [],
  size: "md",
};

export const UIContext = createContext({
  ...initialState,
  openDialog: () => undefined,
  closeDialog: () => undefined,
});

export function UIProvider({ children }) {
  const [state, setState] = useState(initialState);

  const openDialog = useCallback(({ title, body, actions, size } = {}) => {
    setState({
      open: true,
      title: title ?? "",
      body: body ?? null,
      actions: Array.isArray(actions) ? actions : [],
      size: size || "md",
    });
  }, []);

  const closeDialog = useCallback(() => {
    setState(initialState);
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      openDialog,
      closeDialog,
    }),
    [state, openDialog, closeDialog]
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}
