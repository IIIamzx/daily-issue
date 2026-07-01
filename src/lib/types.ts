export type IssueStatus = "todo" | "in_progress" | "blocked" | "done";
export type IssuePriority = "low" | "medium" | "high" | "urgent";
export type UserRole = "admin" | "manager" | "member";
export type ReportStatus = "draft" | "confirmed";
export type ReportOwnerType = "personal" | "team";
export type AiProtocol = "openai" | "anthropic";

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  role: UserRole;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
}

export interface Issue {
  id: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  creatorId: string;
  assigneeId: string | null;
  plannedDate: string | null;
  dueDate: string | null;
  blockedReason: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  creator?: User;
  assignee?: User | null;
  tags?: { tag: Tag }[];
  _count?: { comments: number; updates: number };
}

export interface IssueActivity {
  id: string;
  action: string;
  detail: string | null;
  createdAt: string;
  user: User;
}

export interface DailyReport {
  id: string;
  ownerType: ReportOwnerType;
  ownerUserId: string | null;
  reportDate: string;
  aiDraft: string | null;
  finalContent: string | null;
  status: ReportStatus;
  generatedByAi: boolean;
  createdAt: string;
  updatedAt: string;
  ownerUser?: User;
  issueLinks?: { issueId: string }[];
}

export interface AiProvider {
  id: string;
  name: string;
  protocol: AiProtocol;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
  isDefault: boolean;
  enabled: boolean;
}

export interface WorkspaceStats {
  totalIssues: number;
  todoCount: number;
  inProgressCount: number;
  blockedCount: number;
  doneCount: number;
  completedToday: number;
  blockedIssues: Issue[];
  memberLoad: Array<{
    userId: string;
    userName: string;
    avatar: string | null;
    inProgressCount: number;
    todoCount: number;
  }>;
}

export const STATUS_LABELS: Record<IssueStatus, string> = {
  todo: "待处理",
  in_progress: "进行中",
  blocked: "阻塞",
  done: "已完成",
};

export const PRIORITY_LABELS: Record<IssuePriority, string> = {
  low: "低",
  medium: "中",
  high: "高",
  urgent: "紧急",
};

export const STATUS_COLORS: Record<IssueStatus, string> = {
  todo: "bg-gray-100 text-gray-700",
  in_progress: "bg-blue-100 text-blue-700",
  blocked: "bg-amber-100 text-amber-700",
  done: "bg-green-100 text-green-700",
};

export const PRIORITY_COLORS: Record<IssuePriority, string> = {
  low: "bg-slate-100 text-slate-600",
  medium: "bg-blue-50 text-blue-600",
  high: "bg-orange-50 text-orange-600",
  urgent: "bg-red-50 text-red-600",
};
