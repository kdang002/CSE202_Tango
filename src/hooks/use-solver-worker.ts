"use client";

import { useCallback, useEffect, useRef } from "react";
import type { WorkerRequest, WorkerResponse } from "@/lib/tango/worker-protocol";

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;
type Payload = DistributiveOmit<WorkerRequest, "id">;
type Listener = (msg: WorkerResponse) => void;

function spawn(): Worker {
  return new Worker(new URL("../lib/tango/solver.worker.ts", import.meta.url), {
    type: "module",
  });
}

/**
 * One background worker for all solver work. `cancel` terminates and respawns
 * it, which is the only way to interrupt a synchronous search mid-run.
 */
export function useSolverWorker() {
  const workerRef = useRef<Worker | null>(null);
  const listeners = useRef(new Map<number, Listener>());
  const nextId = useRef(1);

  const attach = useCallback((worker: Worker) => {
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      listeners.current.get(event.data.id)?.(event.data);
    };
    worker.onerror = (event) => {
      const message = event.message || "Solver worker crashed";
      for (const [id, listener] of listeners.current) {
        listener({ id, type: "error", message });
      }
      listeners.current.clear();
    };
  }, []);

  useEffect(() => {
    const worker = spawn();
    attach(worker);
    workerRef.current = worker;
    const pending = listeners.current;
    return () => {
      worker.terminate();
      pending.clear();
    };
  }, [attach]);

  const send = useCallback((payload: Payload, listener: Listener): number => {
    const id = nextId.current++;
    listeners.current.set(id, listener);
    workerRef.current?.postMessage({ ...payload, id } as WorkerRequest);
    return id;
  }, []);

  const release = useCallback((id: number) => {
    listeners.current.delete(id);
  }, []);

  const cancel = useCallback(() => {
    workerRef.current?.terminate();
    listeners.current.clear();
    const worker = spawn();
    attach(worker);
    workerRef.current = worker;
  }, [attach]);

  return { send, release, cancel };
}
