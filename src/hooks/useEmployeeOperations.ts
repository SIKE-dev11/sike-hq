import { useCallback, useState } from 'react';
import {
  operationsClient,
  type AcceptanceCriterion,
  type AvailabilityState,
  type CanonicalTaskState,
  type OperationsReport,
  type StructuredBlockReason,
  type TaskDeliverable,
} from '../services/employees/operationsClient';

/**
 * Real UI state layer hook for Module 1 (AI Employee Operations System).
 * Strictly backed by /api/operations — never simulates success when requests fail
 * or backend dependencies are missing.
 */
export function useEmployeeOperations() {
  const [report, setReport] = useState<OperationsReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await operationsClient.getReport();
      setReport(next);
      return next;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load operations report.';
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateAvailability = useCallback(
    async (employeeCode: string, availability: AvailabilityState, note?: string) => {
      setError(null);
      try {
        const res = await operationsClient.setAvailability(employeeCode, availability, note);
        await refreshReport();
        return res.employee;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to update employee availability.';
        setError(msg);
        throw err;
      }
    },
    [refreshReport]
  );

  const submitTask = useCallback(
    async (input: Parameters<typeof operationsClient.intakeTask>[0]) => {
      setError(null);
      try {
        const res = await operationsClient.intakeTask(input);
        await refreshReport();
        return res;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Task intake rejected.';
        setError(msg);
        throw err;
      }
    },
    [refreshReport]
  );

  const transitionTask = useCallback(
    async (input: {
      employeeCode: string;
      taskId: string;
      status: CanonicalTaskState;
      reason?: string;
      blockReason?: StructuredBlockReason;
      deliverable?: TaskDeliverable;
      acceptanceCriteria?: AcceptanceCriterion[];
    }) => {
      setError(null);
      try {
        const res = await operationsClient.transitionTaskStatus(input);
        await refreshReport();
        return res;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Task transition rejected.';
        setError(msg);
        throw err;
      }
    },
    [refreshReport]
  );

  const runExecutionHook = useCallback(
    async (employeeCode: string, taskId: string) => {
      setError(null);
      try {
        const res = await operationsClient.executeTask(employeeCode, taskId);
        await refreshReport();
        return res;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Execution check failed.';
        setError(msg);
        throw err;
      }
    },
    [refreshReport]
  );

  return {
    report,
    loading,
    error,
    refreshReport,
    updateAvailability,
    submitTask,
    transitionTask,
    runExecutionHook,
  };
}
