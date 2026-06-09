export const environment = {
  production: true,
  /**
   * Base origin of the GPTW+ backend API.
   * The backend binds http://localhost:5000 in both launch profiles.
   * Returned image `publicUrl`s are normalized to this origin (see media.util.ts).
   */
  apiBaseUrl: 'http://localhost:5000',
};
