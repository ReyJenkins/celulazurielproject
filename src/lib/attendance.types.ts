export type CellMeeting = {
  id: string;
  date: string;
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
