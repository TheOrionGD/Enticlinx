export interface TimelineItem {
  title: string;
  timestamp: string;
  status: "completed" | "approved" | "pending" | "rejected";
}

