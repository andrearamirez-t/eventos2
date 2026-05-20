export interface Company {
  id: number;
  name: string;
  logo_url: string | null;
  primary_color: string;
  description: string | null;
}

export interface Event {
  id: number;
  company_id: number;
  name: string;
  description: string;
  date?: string;
  location?: string;
  floor_plan_data: string | null; // URL or SVG string
}

export interface TriviaQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
}

export interface TriviaConfig {
  questions: TriviaQuestion[];
}

export interface Station {
  id: string;
  event_id: number;
  name: string;
  description: string;
  focus: string;
  color: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  shape_type?: 'rect' | 'circle' | 'poly';
  points?: number[];
  trivia_config?: TriviaConfig;
}

export interface User {
  id: number;
  company_id: number | null;
  email: string;
  name: string;
  role: 'user' | 'admin' | 'super_admin';
}
