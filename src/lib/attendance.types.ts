export type MeetingType = "Culto de Domingo" | "Célula de Sábado" | "Outro dia";

export type CellMeeting = {
  id: string;
  date: string;
  meeting_type?: MeetingType | string | null;
  start_time?: string | null;
  end_time?: string | null;
  topic: string | null;
  location: string | null;
  leader_id: string | null;
  notes: string | null;
  created_at: string;
};

export type CellAttendance = {
  id: string;
  meeting_id: string;
  member_id: string | null;
  present: boolean;
  is_visitor: boolean;
  visitor_name: string | null;
  created_at: string;
};

export type AttendanceSummary = {
  totalPresent: number;
  totalAbsent: number;
  totalVisitors: number;
};

export type MeetingWithAttendance = CellMeeting & {
  attendance: CellAttendance[];
};
