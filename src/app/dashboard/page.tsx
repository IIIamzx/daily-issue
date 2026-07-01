"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { apiUrl } from "@/lib/api";
import { cn, getToday, formatDate, formatDateTime } from "@/lib/utils";
import type { WorkspaceStats, Issue } from "@/lib/types";
import { STATUS_LABELS, STATUS_COLORS, PRIORITY_LABELS, PRIORITY_COLORS } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  Users,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Clock,
  PlayCircle,
  Inbox,
  BarChart3,
  AlertOctagon,
  TrendingUp,
} from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { zhCN } from "date-fns/locale";

export default function DashboardPage() {
  const { currentUser, users } = useAuth();
  const today = getToday();

  const [stats, setStats] = useState<WorkspaceStats | null>(null);
  const [allIssues, setAllIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [statsRes, issuesRes] = await Promise.all([
        fetch(apiUrl(`/api/workspaces/stats?workspaceId=ws-default&date=${today}`)),
        fetch(apiUrl(`/api/issues?workspaceId=ws-default`)),
      ]);
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }
      if (issuesRes.ok) {
        const issuesData = await issuesRes.json();
        setAllIssues(issuesData);
      }
    } catch (err) {
      console.error("Failed to fetch dashboard data:", err);
    }
  }, [today]);

  useEffect(() => {
    if (currentUser) {
      setLoading(true);
      fetchData().finally(() => setLoading(false));
    }
  }, [currentUser, fetchData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  // Derived data
  const sortedMemberLoad = [...(stats?.memberLoad || [])].sort(
    (a, b) => (b.inProgressCount + b.todoCount) - (a.inProgressCount + a.todoCount)
  );

  const maxLoad = Math.max(
    ...sortedMemberLoad.map((m) => m.inProgressCount + m.todoCount),
    1
  );

  // Risk issues: high priority + in_progress
  const riskIssues = allIssues.filter(
    (i) =>
      (i.priority === "high" || i.priority === "urgent") &&
      i.status === "in_progress"
  );

  // Overdue issues: dueDate < today and not done
  const overdueIssues = allIssues.filter((i) => {
    if (i.status === "done" || !i.dueDate) return false;
    return i.dueDate < today;
  });

  // Date display
  const dateDisplay = format(new Date(), "yyyy年M月d日 EEEE", { locale: zhCN });

  if (loading || !currentUser) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        <span className="ml-2 text-sm text-muted-foreground">加载中...</span>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col -mx-6 -my-6" style={{ background: "#f8fafc" }}>
      {/* Header */}
      <div className="px-6 py-4 border-b border-border bg-background shrink-0">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            团队总览
          </h1>
          <span className="text-sm text-muted-foreground">{dateDisplay}</span>
          <div className="flex-1" />
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
            className="gap-1.5"
          >
            <Loader2 className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            刷新
          </Button>
        </div>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1">
        <div className="p-6 space-y-6">
          {/* Stat Cards */}
          <div className="grid grid-cols-4 gap-4">
            {/* Today Completed */}
            <div className="bg-white rounded-lg border border-border/60 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <div className="h-8 w-8 rounded-lg bg-green-100 flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                </div>
                <span className="text-xs text-muted-foreground">今日完成</span>
              </div>
              <div className="text-3xl font-bold text-foreground">
                {stats?.completedToday ?? 0}
              </div>
            </div>

            {/* In Progress */}
            <div className="bg-white rounded-lg border border-border/60 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <div className="h-8 w-8 rounded-lg bg-blue-100 flex items-center justify-center">
                  <PlayCircle className="h-4 w-4 text-blue-600" />
                </div>
                <span className="text-xs text-muted-foreground">进行中</span>
              </div>
              <div className="text-3xl font-bold text-foreground">
                {stats?.inProgressCount ?? 0}
              </div>
            </div>

            {/* Blocked */}
            <div className="bg-white rounded-lg border border-border/60 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <div className="h-8 w-8 rounded-lg bg-amber-100 flex items-center justify-center">
                  <AlertOctagon className="h-4 w-4 text-amber-600" />
                </div>
                <span className="text-xs text-muted-foreground">阻塞项</span>
                {(stats?.blockedCount ?? 0) > 0 && (
                  <Badge className="bg-red-100 text-red-700 text-[10px] px-1.5 py-0 h-4">
                    !
                  </Badge>
                )}
              </div>
              <div className="text-3xl font-bold text-foreground">
                {stats?.blockedCount ?? 0}
              </div>
            </div>

            {/* Todo */}
            <div className="bg-white rounded-lg border border-border/60 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <div className="h-8 w-8 rounded-lg bg-gray-100 flex items-center justify-center">
                  <Inbox className="h-4 w-4 text-gray-600" />
                </div>
                <span className="text-xs text-muted-foreground">待处理</span>
              </div>
              <div className="text-3xl font-bold text-foreground">
                {stats?.todoCount ?? 0}
              </div>
            </div>
          </div>

          {/* Member Load Section */}
          <div className="bg-white rounded-lg border border-border/60 p-6 shadow-sm">
            <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
              成员负载
            </h2>
            {sortedMemberLoad.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-muted-foreground">
                <Users className="h-8 w-8 mb-2 opacity-30" />
                <p className="text-sm">暂无成员数据</p>
              </div>
            ) : (
              <div className="space-y-3">
                {sortedMemberLoad.map((member) => {
                  const total = member.inProgressCount + member.todoCount;
                  const progressWidth = maxLoad > 0 ? (total / maxLoad) * 100 : 0;
                  const inProgressWidth =
                    maxLoad > 0 ? (member.inProgressCount / maxLoad) * 100 : 0;

                  return (
                    <div key={member.userId} className="flex items-center gap-4">
                      <div className="flex items-center gap-2 w-32 shrink-0">
                        <Avatar className="h-7 w-7">
                          <AvatarFallback className="text-[9px] bg-primary/10 text-primary">
                            {member.avatar || member.userName.slice(0, 1)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium text-foreground truncate">
                          {member.userName}
                        </span>
                      </div>

                      {/* Stats */}
                      <div className="flex items-center gap-3 w-40 shrink-0 text-xs">
                        <span className="flex items-center gap-1 text-blue-600">
                          <PlayCircle className="h-3 w-3" />
                          {member.inProgressCount}
                        </span>
                        <span className="flex items-center gap-1 text-gray-500">
                          <Inbox className="h-3 w-3" />
                          {member.todoCount}
                        </span>
                        <span className="text-muted-foreground">
                          共 {total} 项
                        </span>
                      </div>

                      {/* Visual bar */}
                      <div className="flex-1 h-6 bg-muted/50 rounded-full overflow-hidden relative">
                        <div
                          className="h-full bg-blue-400/60 rounded-full transition-all duration-500"
                          style={{ width: `${inProgressWidth}%` }}
                        />
                        <div
                          className="absolute top-0 h-full bg-gray-300/60 rounded-r-full transition-all duration-500"
                          style={{
                            left: `${inProgressWidth}%`,
                            width: `${progressWidth - inProgressWidth}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Blocked Issues Section */}
          {stats && stats.blockedIssues && stats.blockedIssues.length > 0 && (
            <div className="bg-white rounded-lg border border-amber-200/60 p-6 shadow-sm">
              <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
                <AlertOctagon className="h-4 w-4 text-amber-500" />
                阻塞事项
                <Badge className="bg-amber-100 text-amber-700 text-xs">
                  {stats.blockedIssues.length}
                </Badge>
              </h2>
              <div className="space-y-3">
                {stats.blockedIssues.map((issue) => {
                  const blockedDays = issue.updatedAt
                    ? differenceInDays(new Date(), new Date(issue.updatedAt))
                    : 0;

                  return (
                    <div
                      key={issue.id}
                      className="flex items-start gap-3 p-3 rounded-lg bg-amber-50/50 border border-amber-100"
                    >
                      <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          {issue.title}
                        </p>
                        {issue.blockedReason && (
                          <p className="text-xs text-amber-700 mt-1">
                            原因：{issue.blockedReason}
                          </p>
                        )}
                        <div className="flex items-center gap-3 mt-2 flex-wrap">
                          {issue.assignee && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Avatar className="h-3.5 w-3.5">
                                <AvatarFallback className="text-[6px] bg-primary/10 text-primary">
                                  {issue.assignee.avatar || issue.assignee.name.slice(0, 1)}
                                </AvatarFallback>
                              </Avatar>
                              {issue.assignee.name}
                            </span>
                          )}
                          {blockedDays > 0 && (
                            <span className="text-xs text-red-600 font-medium">
                              已阻塞 {blockedDays} 天
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Risk Summary */}
          {(riskIssues.length > 0 || overdueIssues.length > 0) && (
            <div className="bg-white rounded-lg border border-red-200/60 p-6 shadow-sm">
              <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-red-500" />
                风险预警
              </h2>
              <div className="space-y-4">
                {/* High priority in progress */}
                {riskIssues.length > 0 && (
                  <div>
                    <h3 className="text-xs font-medium text-orange-700 mb-2 flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      高优先级进行中（可能无法按时完成）
                    </h3>
                    <div className="space-y-2">
                      {riskIssues.map((issue) => (
                        <div
                          key={issue.id}
                          className="flex items-center gap-3 p-2.5 rounded-lg bg-orange-50/50 border border-orange-100"
                        >
                          <Badge
                            className={cn(
                              "text-[10px] px-1.5 py-0 h-5 font-medium",
                              PRIORITY_COLORS[issue.priority as keyof typeof PRIORITY_COLORS]
                            )}
                          >
                            {PRIORITY_LABELS[issue.priority as keyof typeof PRIORITY_LABELS]}
                          </Badge>
                          <span className="text-sm text-foreground flex-1 truncate">
                            {issue.title}
                          </span>
                          {issue.assignee && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                              <Avatar className="h-3.5 w-3.5">
                                <AvatarFallback className="text-[6px] bg-primary/10 text-primary">
                                  {issue.assignee.avatar || issue.assignee.name.slice(0, 1)}
                                </AvatarFallback>
                              </Avatar>
                              {issue.assignee.name}
                            </span>
                          )}
                          {issue.dueDate && (
                            <span className="text-xs text-muted-foreground shrink-0">
                              截止 {formatDate(issue.dueDate)}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Overdue */}
                {overdueIssues.length > 0 && (
                  <div>
                    <h3 className="text-xs font-medium text-red-700 mb-2 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      已逾期
                    </h3>
                    <div className="space-y-2">
                      {overdueIssues.map((issue) => {
                        const overdueDays = issue.dueDate
                          ? differenceInDays(new Date(), new Date(issue.dueDate))
                          : 0;
                        return (
                          <div
                            key={issue.id}
                            className="flex items-center gap-3 p-2.5 rounded-lg bg-red-50/50 border border-red-100"
                          >
                            <Badge
                              className={cn(
                                "text-[10px] px-1.5 py-0 h-5 font-medium",
                                STATUS_COLORS[issue.status]
                              )}
                            >
                              {STATUS_LABELS[issue.status]}
                            </Badge>
                            <span className="text-sm text-foreground flex-1 truncate">
                              {issue.title}
                            </span>
                            {issue.assignee && (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                                <Avatar className="h-3.5 w-3.5">
                                  <AvatarFallback className="text-[6px] bg-primary/10 text-primary">
                                    {issue.assignee.avatar || issue.assignee.name.slice(0, 1)}
                                  </AvatarFallback>
                                </Avatar>
                                {issue.assignee.name}
                              </span>
                            )}
                            <span className="text-xs text-red-600 font-medium shrink-0">
                              逾期 {overdueDays} 天
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Empty state when no data */}
          {!stats && (
            <div className="flex flex-col items-center py-16 text-muted-foreground">
              <Users className="h-10 w-10 mb-3 opacity-30" />
              <p className="text-sm">暂无团队数据</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
