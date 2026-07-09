/**
 * DTOs for the "Best Strength" post preview (`POST /api/activate/best-strength`).
 *
 * These mirror the backend records (GPTW.Plus.Api.Models.BestStrength*). Property
 * names are camelCase to match ASP.NET Core's web JSON defaults.
 */

/** The company's strongest statement, sent for the AI to celebrate. */
export interface BestStrengthRequest {
  statementText: string;
  clientPct: number;
  benchmarkPct: number;
  delta: number;
  companyName: string;
}

/** The AI-written post copy, echoed with the statement + score it celebrates. */
export interface BestStrengthResult {
  postCopy: string;
  statementText: string;
  clientPct: number;
}

/** The prompt-card / preview-panel state machine. */
export interface BestStrengthState {
  status: 'idle' | 'loading' | 'done' | 'error';
  result: BestStrengthResult | null;
}
