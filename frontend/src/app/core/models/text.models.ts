/** Text generation domain models — mirror `backend/Models/GenerateText*`. */

export interface GenerateTextRequest {
  brief: string;
}

export interface GenerateTextResponse {
  generatedText: string;
}
