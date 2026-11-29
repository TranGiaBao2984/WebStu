"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import { Dialog } from "./dialog";
import { Button } from "./button";
import { Input } from "./input";
import { vi } from "@/i18n/vi";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "default" | "destructive";
}

export interface PromptOptions {
  title: string;
  description?: string;
  defaultValue?: string;
  placeholder?: string;
  confirmText?: string;
  cancelText?: string;
}

interface ConfirmContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  prompt: (options: PromptOptions) => Promise<string | null>;
}

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

type ActiveDialogState =
  | {
      mode: "confirm";
      options: ConfirmOptions;
      resolve: (value: boolean) => void;
    }
  | {
      mode: "prompt";
      options: PromptOptions;
      resolve: (value: string | null) => void;
    };

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ActiveDialogState | null>(null);
  const [inputValue, setInputValue] = useState("");
  const stateRef = useRef<ActiveDialogState | null>(null);

  const updateState = useCallback((nextState: ActiveDialogState | null) => {
    stateRef.current = nextState;
    setState(nextState);
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) => {
      return new Promise<boolean>((resolve) => {
        updateState({ mode: "confirm", options, resolve });
      });
    },
    [updateState]
  );

  const prompt = useCallback(
    (options: PromptOptions) => {
      return new Promise<string | null>((resolve) => {
        setInputValue(options.defaultValue ?? "");
        updateState({ mode: "prompt", options, resolve });
      });
    },
    [updateState]
  );

  const handleClose = useCallback(() => {
    const current = stateRef.current;
    if (!current) return;
    updateState(null);
    if (current.mode === "confirm") {
      current.resolve(false);
    } else {
      current.resolve(null);
    }
  }, [updateState]);

  const handleConfirm = useCallback(() => {
    const current = stateRef.current;
    if (!current) return;
    updateState(null);
    if (current.mode === "confirm") {
      current.resolve(true);
    } else {
      current.resolve(inputValue);
    }
  }, [inputValue, updateState]);

  return (
    <ConfirmContext.Provider value={{ confirm, prompt }}>
      {children}

      {state && (
        <Dialog
          open={Boolean(state)}
          onOpenChange={(open) => {
            if (!open) handleClose();
          }}
          title={state.options.title}
          description={state.options.description}
        >
          {state.mode === "prompt" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleConfirm();
              }}
              className="space-y-4"
            >
              <Input
                autoFocus
                value={inputValue}
                placeholder={state.options.placeholder}
                onChange={(e) => setInputValue(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={handleClose}>
                  {state.options.cancelText ?? vi.common.cancel}
                </Button>
                <Button type="submit">
                  {state.options.confirmText ?? vi.ui.confirm}
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={handleClose}>
                {state.options.cancelText ?? vi.common.cancel}
              </Button>
              <Button
                type="button"
                variant={
                  state.options.variant === "destructive"
                    ? "destructive"
                    : "default"
                }
                onClick={handleConfirm}
              >
                {state.options.confirmText ?? vi.ui.confirm}
              </Button>
            </div>
          )}
        </Dialog>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmContextValue {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error("useConfirm must be used within ConfirmProvider");
  }
  return ctx;
}