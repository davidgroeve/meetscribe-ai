
export interface Meeting {
  id: string;
  title: string;
  date: number;
  duration: string;
  transcript: string[];
  summary: string;
  actions: string[];
  blockers: string[];
  ideas: string[];
  screenshots: string[]; // Base64 strings
}

export interface CalendarEvent {
  id: string;
  summary: string;
  start: string; // ISO string
  end: string;   // ISO string
  description?: string;
  location?: string;
  hangoutLink?: string;
}

export interface User {
  name: string;
  email: string;
  picture: string;
}

export type AppView = 'dashboard' | 'recorder' | 'details' | 'calendar';
