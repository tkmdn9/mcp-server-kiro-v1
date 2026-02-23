import { useState, useCallback } from 'react';
import { useAppStore } from '../store';
import { APIError } from '../api';

export interface UseAPIState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export interface UseAPIReturn<T, Args extends any[]> {
  data: T | null;
  loading: boolean;
  error: string | null;
  execute: (...args: Args) => Promise<T | null>;
  reset: () => void;
}

/**
 * Hook for managing API calls with loading and error states
 */
export function useAPI<T, Args extends any[] = []>(
  apiFunction: (...args: Args) => Promise<T>
): UseAPIReturn<T, Args> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { setError: setGlobalError } = useAppStore();

  const execute = useCallback(
    async (...args: Args): Promise<T | null> => {
      setLoading(true);
      setError(null);
      setGlobalError(null);

      try {
        const result = await apiFunction(...args);
        setData(result);
        return result;
      } catch (err) {
        const errorMessage = err instanceof APIError 
          ? err.message 
          : err instanceof Error 
          ? err.message 
          : 'An unknown error occurred';
        
        setError(errorMessage);
        setGlobalError(errorMessage);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [apiFunction, setGlobalError]
  );

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setLoading(false);
  }, []);

  return {
    data,
    loading,
    error,
    execute,
    reset,
  };
}

/**
 * Hook for managing API calls that update global store state
 */
export function useAPIWithStore<T, Args extends any[] = []>(
  apiFunction: (...args: Args) => Promise<T>,
  onSuccess?: (data: T) => void
): UseAPIReturn<T, Args> {
  const { setLoading: setGlobalLoading, setError: setGlobalError } = useAppStore();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback(
    async (...args: Args): Promise<T | null> => {
      setGlobalLoading(true);
      setError(null);
      setGlobalError(null);

      try {
        const result = await apiFunction(...args);
        setData(result);
        
        if (onSuccess) {
          onSuccess(result);
        }
        
        return result;
      } catch (err) {
        const errorMessage = err instanceof APIError 
          ? err.message 
          : err instanceof Error 
          ? err.message 
          : 'An unknown error occurred';
        
        setError(errorMessage);
        setGlobalError(errorMessage);
        return null;
      } finally {
        setGlobalLoading(false);
      }
    },
    [apiFunction, onSuccess, setGlobalLoading, setGlobalError]
  );

  const reset = useCallback(() => {
    setData(null);
    setError(null);
  }, []);

  return {
    data,
    loading: false, // Global loading state is managed by store
    error,
    execute,
    reset,
  };
}
