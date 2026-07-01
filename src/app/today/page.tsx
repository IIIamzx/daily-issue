"use client";

import { useAuth } from "@/lib/auth-context";
import { apiUrl } from "@/lib/api";
import { useState, useEffect, useCallback } from "react";
import { cn, getToday, formatDate } from "@/lib/utils";
import type { Issue, IssueStatus } from "@/lib/types";
import { STATUS_LABELS, STATUS_COLORS, PRIORITY_LABELS, PRIORITY_COLORS } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CalendarDays, CheckCircle2, AlertTriangle, Clock,
  Play, CheckCircle, AlertOctagon, ArrowRight, Plus, RefreshCw,
  Loader2, Inbox, Send, X
} from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { zhCN } from "date-fns/locale";

interface IssueUpdate {
  id: string;
  content: string;
  updateDate: string;
  createdAt: string;
  user: { id: string; name: string; avatar: string | null };
}

export default function TodayPage() {
  const { currentUser } = useAuth();
  const today = getToday();

  const [allIssues, setAllIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Quick update state
  const [updateIssueId, setUpdateIssueId] = useState<string>("");
  const [updateContent, setUpdateContent] = useState<string>("");
  const [submittingUpdate, setSubmittingUpdate] = useState(false);

  // Blocked dialog state
  const [blockedDialogOpen, setBlockedDialogOpen] = useState(false);
  const [blockedIssueId, setBlockedIssueId] = useState<string>("");
  const [blockedReason, setBlockedReason] = useState<string>("");
  const [submittingBlocked, setSubmittingBlocked] = useState(false);

  // Status change loading
  const [changingStatus, setChangingStatus] = useState<string | null>(null);

  // Today's updates (fetched separately)
  const [todayUpdates, setTodayUpdates] = useState<Map<string, IssueUpdate[]>>(new Map());

  const fetchIssues = useCallback(async () => {
    if (!currentUser) return;
    try {
      const res = await fetch(
        apiUrl(`/api/issues?workspaceId=ws-default&assigneeId=${currentUser.id}`)
      );
      if (res.ok) {
        const data = await res.json();
        setAllIssues(data);
      }
    } catch (err) {
      console.error("Failed to fetch issues:", err);
    }
  }, [currentUser]);

  const fetchTodayUpdates = useCallback(async () => {
    if (!currentUser) return;
    // Fetch all issues for the user and then get updates for each
    try {
      const res = await fetch(
        apiUrl(`/api/issues?workspaceId=ws-default&assigneeId=${currentUser.id}`)
      );
      if (!res.ok) return;
      const issues: Issue[] = await res.json();

      const updatesMap = new Map<string, IssueUpdate[]>();

      // Fetch updates for issues that have them
      await Promise.all(
        issues
          .filter((issue) => (issue._count?.updates || 0) > 0)
          .map(async (issue) => {
            try {
              const detailRes = await fetch(apiUrl(`/api/issues/${issue.id}`));
              if (detailRes.ok) {
                const detail = await detailRes.json();
                const todayIssueUpdates = (detail.updates || []).filter(
                  (u: IssueUpdate) => u.updateDate === today
                );
                if (todayIssueUpdates.length > 0) {
                  updatesMap.set(issue.id, todayIssueUpdates);
                }
              }
            } catch {
              // skip this issue's updates on error
            }
          })
      );

      setTodayUpdates(updatesMap);
    } catch (err) {
      console.error("Failed to fetch today updates:", err);
    }
  }, [currentUser, today]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchIssues(), fetchTodayUpdates()]);
    setRefreshing(false);
  }, [fetchIssues, fetchTodayUpdates]);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchIssues(), fetchTodayUpdates()]);
      setLoading(false);
    };
    if (currentUser) {
      init();
    }
  }, [currentUser, fetchIssues, fetchTodayUpdates]);

  // --- Derived data ---
  // 今日计划：所有未完成的指派任务（不限制plannedDate，避免未设日期的任务不可见）
  const todayPlanned = allIssues.filter(
    (i) => i.assigneeId === currentUser?.id && i.status !== "done"
  );

  const completedToday = allIssues.filter((i) => {
    if (i.status !== "done" || !i.completedAt) return false;
    const completedDate = new Date(i.completedAt).toISOString().split("T")[0];
    return completedDate === today && i.assigneeId === currentUser?.id;
  });

  const blockedIssues = allIssues.filter(
    (i) => i.status === "blocked" && i.assigneeId === currentUser?.id
  );

  // Issues with updates today (for Tab 2)
  const issuesWithUpdatesToday = allIssues.filter(
    (i) => todayUpdates.has(i.id) && i.assigneeId === currentUser?.id
  );

  // Active issues (not done) for the update dropdown
  const activeIssues = allIssues.filter(
    (i) => i.status !== "done" && i.assigneeId === currentUser?.id
  );

  // --- Handlers ---
  const handleStatusChange = async (
    issueId: string,
    newStatus: IssueStatus,
    extraData?: Record<string, string>
  ) => {
    setChangingStatus(issueId);
    try {
      const body: Record<string, string> = { status: newStatus };
      if (extraData) {
        Object.assign(body, extraData);
      }
      const res = await fetch(apiUrl(`/api/issues/${issueId}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        await refresh();
      } else {
        const err = await res.json();
        console.error("Status change failed:", err);
      }
    } catch (err) {
      console.error("Status change failed:", err);
    } finally {
      setChangingStatus(null);
    }
  };

  const handleStartClick = (issueId: string) => {
    handleStatusChange(issueId, "in_progress");
  };

  const handleCompleteClick = (issueId: string) => {
    handleStatusChange(issueId, "done");
  };

  const handleBlockClick = (issueId: string) => {
    setBlockedIssueId(issueId);
    setBlockedReason("");
    setBlockedDialogOpen(true);
  };

  const handleBlockConfirm = async () => {
    // Allow transition even without a reason - reason is optional
    setSubmittingBlocked(true);
    const extraData: Record<string, string> = {};
    if (blockedReason.trim()) {
      extraData.blockedReason = blockedReason.trim();
    }
    await handleStatusChange(blockedIssueId, "blocked", Object.keys(extraData).length > 0 ? extraData : undefined);
    setSubmittingBlocked(false);
    setBlockedDialogOpen(false);
    setBlockedReason("");
    setBlockedIssueId("");
  };

  const handleUnblockClick = (issueId: string) => {
    handleStatusChange(issueId, "in_progress");
  };

  const handleSubmitUpdate = async () => {
    if (!updateIssueId || !updateContent.trim()) return;
    setSubmittingUpdate(true);
    try {
      const res = await fetch(apiUrl(`/api/issues/${updateIssueId}/updates`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser!.id,
          content: updateContent.trim(),
          updateDate: today,
        }),
      });
      if (res.ok) {
        setUpdateContent("");
        setUpdateIssueId("");
        await refresh();
      }
    } catch (err) {
      console.error("Failed to submit update:", err);
    } finally {
      setSubmittingUpdate(false);
    }
  };

  // --- Date display ---
  const todayDisplay = format(new Date(), "yyyy年M月d日 EEEE", { locale: zhCN });

  // --- Render helpers ---
  const renderPriorityBadge = (priority: string) => (
    <Badge
      className={cn(
        "text-[10px] px-1.5 py-0 h-5 font-medium",
        PRIORITY_COLORS[priority as keyof typeof PRIORITY_COLORS]
      )}
    >
      {PRIORITY_LABELS[priority as keyof typeof PRIORITY_LABELS]}
    </Badge>
  );

  const renderStatusBadge = (status: IssueStatus) => (
    <Badge
      className={cn(
        "text-[10px] px-1.5 py-0 h-5 font-medium",
        STATUS_COLORS[status]
      )}
    >
      {STATUS_LABELS[status]}
    </Badge>
  );

  const renderTags = (tags?: { tag: { id: string; name: string; color: string } }[]) => {
    if (!tags || tags.length === 0) return null;
    return (
      <div className="flex gap-1 flex-wrap">
        {tags.map((t) => (
          <span
            key={t.tag.id}
            className="inline-flex items-center text-[10px] px-1.5 py-0 rounded"
            style={{
              backgroundColor: t.tag.color + "18",
              color: t.tag.color,
            }}
          >
            {t.tag.name}
          </span>
        ))}
      </div>
    );
  };

  const renderEmptyState = (icon: React.ReactNode, message: string) => (
    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
      <div className="mb-3 opacity-40">{icon}</div>
      <p className="text-sm">{message}</p>
    </div>
  );

  // --- Loading ---
  if (loading || !currentUser) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        <span className="ml-2 text-sm text-muted-foreground">加载中...</span>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col" style={{ background: "#f8fafc" }}>
      <ScrollArea className="flex-1">
        <div className="p-6 space-y-6">
          {/* Header Section */}
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                <CalendarDays className="h-6 w-6 text-primary" />
                {todayDisplay}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {currentUser.name}，今天也要加油！
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={refresh}
              disabled={refreshing}
              className="gap-1.5"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
              刷新
            </Button>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white rounded-lg border border-border/60 p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-1">
                <CalendarDays className="h-4 w-4 text-blue-500" />
                <span className="text-xs text-muted-foreground">我的任务</span>
              </div>
              <div className="text-2xl font-bold text-foreground">
                {todayPlanned.length}
              </div>
            </div>
            <div className="bg-white rounded-lg border border-border/60 p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <span className="text-xs text-muted-foreground">已完成</span>
              </div>
              <div className="text-2xl font-bold text-foreground">
                {completedToday.length}
              </div>
            </div>
            <div className="bg-white rounded-lg border border-border/60 p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-1">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <span className="text-xs text-muted-foreground">阻塞中</span>
              </div>
              <div className="text-2xl font-bold text-foreground">
                {blockedIssues.length}
              </div>
            </div>
          </div>

          {/* Main Tabbed Content */}
          <Tabs defaultValue="planned" className="w-full">
            <TabsList className="w-full justify-start bg-white border border-border/60 rounded-lg h-10 p-1">
              <TabsTrigger value="planned" className="gap-1.5 text-xs">
                <CalendarDays className="h-3.5 w-3.5" />
                我的任务
                {todayPlanned.length > 0 && (
                  <span className="ml-0.5 bg-blue-100 text-blue-700 text-[10px] rounded-full px-1.5 py-0 font-medium">
                    {todayPlanned.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="updates" className="gap-1.5 text-xs">
                <Clock className="h-3.5 w-3.5" />
                今日更新
                {issuesWithUpdatesToday.length > 0 && (
                  <span className="ml-0.5 bg-slate-100 text-slate-700 text-[10px] rounded-full px-1.5 py-0 font-medium">
                    {issuesWithUpdatesToday.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="completed" className="gap-1.5 text-xs">
                <CheckCircle2 className="h-3.5 w-3.5" />
                已完成
                {completedToday.length > 0 && (
                  <span className="ml-0.5 bg-green-100 text-green-700 text-[10px] rounded-full px-1.5 py-0 font-medium">
                    {completedToday.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="blocked" className="gap-1.5 text-xs">
                <AlertTriangle className="h-3.5 w-3.5" />
                阻塞项
                {blockedIssues.length > 0 && (
                  <span className="ml-0.5 bg-amber-100 text-amber-700 text-[10px] rounded-full px-1.5 py-0 font-medium">
                    {blockedIssues.length}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: 今日计划 */}
            <TabsContent value="planned">
              <div className="space-y-3 mt-3">
                {todayPlanned.length === 0 ? (
                  renderEmptyState(
                    <Inbox className="h-10 w-10" />,
                    "暂无进行中的任务，去 Issue 看板看看吧 🎉"
                  )
                ) : (
                  todayPlanned.map((issue) => (
                    <div
                      key={issue.id}
                      className="bg-white rounded-lg border border-border/60 p-4 shadow-sm hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5">
                            {renderPriorityBadge(issue.priority)}
                            <a
                              href="/issues"
                              className="text-sm font-medium text-foreground hover:text-primary transition-colors truncate"
                            >
                              {issue.title}
                            </a>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {renderStatusBadge(issue.status)}
                            {renderTags(issue.tags)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {issue.status === "todo" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs gap-1 px-2"
                              disabled={changingStatus === issue.id}
                              onClick={() => handleStartClick(issue.id)}
                            >
                              {changingStatus === issue.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Play className="h-3 w-3" />
                              )}
                              开始
                            </Button>
                          )}
                          {(issue.status === "todo" || issue.status === "in_progress") && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs gap-1 px-2 text-green-600 hover:text-green-700 hover:bg-green-50 border-green-200"
                                disabled={changingStatus === issue.id}
                                onClick={() => handleCompleteClick(issue.id)}
                              >
                                {changingStatus === issue.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <CheckCircle className="h-3 w-3" />
                                )}
                                完成
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs gap-1 px-2 text-amber-600 hover:text-amber-700 hover:bg-amber-50 border-amber-200"
                                disabled={changingStatus === issue.id}
                                onClick={() => handleBlockClick(issue.id)}
                              >
                                <AlertOctagon className="h-3 w-3" />
                                阻塞
                              </Button>
                            </>
                          )}
                          {issue.status === "blocked" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs gap-1 px-2"
                              disabled={changingStatus === issue.id}
                              onClick={() => handleUnblockClick(issue.id)}
                            >
                              {changingStatus === issue.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <ArrowRight className="h-3 w-3" />
                              )}
                              解除阻塞
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>

            {/* Tab 2: 今日更新 */}
            <TabsContent value="updates">
              <div className="space-y-4 mt-3">
                {/* Quick update form */}
                <div className="bg-white rounded-lg border border-border/60 p-4 shadow-sm">
                  <h3 className="text-sm font-medium text-foreground mb-3">快速更新进展</h3>
                  <div className="space-y-3">
                    <Select value={updateIssueId} onValueChange={setUpdateIssueId}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="选择要更新的 Issue" />
                      </SelectTrigger>
                      <SelectContent>
                        {activeIssues.length === 0 ? (
                          <SelectItem value="_none" disabled>
                            暂无可更新的 Issue
                          </SelectItem>
                        ) : (
                          activeIssues.map((issue) => (
                            <SelectItem key={issue.id} value={issue.id}>
                              <span className="flex items-center gap-2">
                                {renderPriorityBadge(issue.priority)}
                                <span className="truncate max-w-[300px]">
                                  {issue.title}
                                </span>
                              </span>
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <Textarea
                      placeholder="今天在这个 Issue 上做了什么？"
                      value={updateContent}
                      onChange={(e) => setUpdateContent(e.target.value)}
                      rows={3}
                      className="resize-none"
                    />
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        className="gap-1.5"
                        disabled={!updateIssueId || !updateContent.trim() || submittingUpdate}
                        onClick={handleSubmitUpdate}
                      >
                        {submittingUpdate ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        提交更新
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Today's updates list */}
                {issuesWithUpdatesToday.length === 0 ? (
                  renderEmptyState(
                    <Clock className="h-10 w-10" />,
                    "今天还没有更新记录，写点什么吧 ✍️"
                  )
                ) : (
                  <div className="space-y-3">
                    {issuesWithUpdatesToday.map((issue) => {
                      const updates = todayUpdates.get(issue.id) || [];
                      return (
                        <div
                          key={issue.id}
                          className="bg-white rounded-lg border border-border/60 p-4 shadow-sm"
                        >
                          <div className="flex items-center gap-2 mb-3">
                            {renderPriorityBadge(issue.priority)}
                            <a
                              href="/issues"
                              className="text-sm font-medium text-foreground hover:text-primary transition-colors"
                            >
                              {issue.title}
                            </a>
                            {renderStatusBadge(issue.status)}
                          </div>
                          <div className="space-y-2 pl-3 border-l-2 border-border">
                            {updates.map((update) => (
                              <div key={update.id} className="relative pl-3">
                                <div className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full bg-primary/20 border-2 border-primary" />
                                <p className="text-sm text-foreground">
                                  {update.content}
                                </p>
                                <p className="text-[10px] text-muted-foreground mt-0.5">
                                  {update.user.name} · {format(new Date(update.createdAt), "HH:mm", { locale: zhCN })}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* Tab 3: 已完成 */}
            <TabsContent value="completed">
              <div className="space-y-3 mt-3">
                {completedToday.length === 0 ? (
                  renderEmptyState(
                    <CheckCircle2 className="h-10 w-10" />,
                    "今天还没有完成的任务，继续加油 💪"
                  )
                ) : (
                  completedToday.map((issue) => (
                    <div
                      key={issue.id}
                      className="bg-white rounded-lg border border-border/60 p-4 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5">
                            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                            <a
                              href="/issues"
                              className="text-sm font-medium text-foreground hover:text-primary transition-colors truncate"
                            >
                              {issue.title}
                            </a>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {renderStatusBadge(issue.status)}
                            {renderTags(issue.tags)}
                            {issue.completedAt && (
                              <span className="text-[10px] text-muted-foreground">
                                完成于 {format(new Date(issue.completedAt), "HH:mm", { locale: zhCN })}
                              </span>
                            )}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs gap-1 px-2 text-muted-foreground hover:text-foreground"
                          onClick={() => handleStartClick(issue.id)}
                          disabled={changingStatus === issue.id}
                        >
                          {changingStatus === issue.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <ArrowRight className="h-3 w-3" />
                          )}
                          重新开始
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>

            {/* Tab 4: 阻塞项 */}
            <TabsContent value="blocked">
              <div className="space-y-3 mt-3">
                {blockedIssues.length === 0 ? (
                  renderEmptyState(
                    <AlertTriangle className="h-10 w-10" />,
                    "没有阻塞的任务，一切顺利 🎊"
                  )
                ) : (
                  blockedIssues.map((issue) => {
                    const blockedDays = issue.updatedAt
                      ? differenceInDays(new Date(), new Date(issue.updatedAt))
                      : 0;
                    return (
                      <div
                        key={issue.id}
                        className="bg-white rounded-lg border border-amber-200/60 p-4 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1.5">
                              <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                              <a
                                href="/issues"
                                className="text-sm font-medium text-foreground hover:text-primary transition-colors truncate"
                              >
                                {issue.title}
                              </a>
                            </div>
                            {issue.blockedReason && (
                              <div className="mb-2 p-2 rounded-md bg-amber-50 border border-amber-100">
                                <p className="text-xs text-amber-800">
                                  <span className="font-medium">阻塞原因：</span>
                                  {issue.blockedReason}
                                </p>
                              </div>
                            )}
                            <div className="flex items-center gap-2 flex-wrap">
                              {renderStatusBadge(issue.status)}
                              {renderPriorityBadge(issue.priority)}
                              {renderTags(issue.tags)}
                              {blockedDays > 0 && (
                                <span className="text-[10px] text-amber-600 font-medium">
                                  已阻塞 {blockedDays} 天
                                </span>
                              )}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs gap-1 px-2 shrink-0"
                            disabled={changingStatus === issue.id}
                            onClick={() => handleUnblockClick(issue.id)}
                          >
                            {changingStatus === issue.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <ArrowRight className="h-3 w-3" />
                            )}
                            解除阻塞
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </ScrollArea>

      {/* Blocked Reason Dialog */}
      <Dialog open={blockedDialogOpen} onOpenChange={setBlockedDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>标记为阻塞</DialogTitle>
            <DialogDescription>
              请说明阻塞原因，以便团队成员了解情况。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-2">
              <Label htmlFor="blocked-reason" className="text-sm">
                阻塞原因
              </Label>
              <Textarea
                id="blocked-reason"
                placeholder="描述阻塞原因..."
                value={blockedReason}
                onChange={(e) => setBlockedReason(e.target.value)}
                rows={3}
                className="resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBlockedDialogOpen(false)}
            >
              取消
            </Button>
            <Button
              size="sm"
              onClick={handleBlockConfirm}
              disabled={submittingBlocked}
            >
              {submittingBlocked ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
              ) : (
                <AlertOctagon className="h-3.5 w-3.5 mr-1.5" />
              )}
              确认阻塞
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
