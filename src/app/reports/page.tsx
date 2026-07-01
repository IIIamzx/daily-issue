"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { apiUrl } from "@/lib/api";
import { cn, getToday, formatDate, maskApiKey } from "@/lib/utils";
import type { DailyReport, Issue } from "@/lib/types";
import { STATUS_LABELS, STATUS_COLORS, PRIORITY_LABELS, PRIORITY_COLORS } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  FileText,
  Loader2,
  Sparkles,
  Save,
  CheckCircle2,
  RotateCw,
  Edit3,
  AlertTriangle,
  Users,
  CalendarDays,
  Inbox,
} from "lucide-react";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";

// --- Report Data Preview ---
interface ReportDataPreview {
  completed: Issue[];
  inProgress: Issue[];
  blocked: Issue[];
  updates: Array<{ issue: Issue; content: string; updateDate: string }>;
}

// --- Team Report Item ---
interface TeamReportItem {
  report: DailyReport | null;
  user: { id: string; name: string; avatar: string | null };
}

// --- Report Content Renderer ---
function ReportContent({ content }: { content: string }) {
  const sections = content.split(/\n(?=##\s)/);
  return (
    <div className="prose prose-sm max-w-none">
      {sections.map((section, idx) => {
        const lines = section.trim().split("\n");
        const header = lines[0];
        const body = lines.slice(1).join("\n");

        if (header.startsWith("## ")) {
          const title = header.replace("## ", "").trim();
          return (
            <div key={idx} className="mb-4">
              <h3 className="text-sm font-semibold text-foreground mb-1.5 flex items-center gap-1.5">
                <span className="w-1 h-4 bg-primary rounded-full inline-block" />
                {title}
              </h3>
              <div className="pl-3 text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                {body.trim() || "无"}
              </div>
            </div>
          );
        }

        return (
          <div key={idx} className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed mb-2">
            {section.trim()}
          </div>
        );
      })}
    </div>
  );
}

// --- Main Page ---
export default function ReportsPage() {
  const { currentUser, users } = useAuth();
  const [selectedDate, setSelectedDate] = useState(getToday());
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [activeTab, setActiveTab] = useState("personal");

  // Personal report state
  const [personalReport, setPersonalReport] = useState<DailyReport | null>(null);
  const [reportData, setReportData] = useState<ReportDataPreview | null>(null);
  const [editContent, setEditContent] = useState("");
  const [loadingReport, setLoadingReport] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [noAiProvider, setNoAiProvider] = useState(false);

  // Team reports state
  const [teamReports, setTeamReports] = useState<TeamReportItem[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(true);
  const [generatingTeam, setGeneratingTeam] = useState(false);

  // Error state
  const [error, setError] = useState<string | null>(null);

  // Set default selected user
  useEffect(() => {
    if (currentUser && !selectedUserId) {
      setSelectedUserId(currentUser.id);
    }
  }, [currentUser, selectedUserId]);

  // Fetch personal report
  const fetchPersonalReport = useCallback(async () => {
    if (!selectedUserId || !selectedDate) return;
    setLoadingReport(true);
    setError(null);
    try {
      const res = await fetch(
        apiUrl(`/api/reports?userId=${selectedUserId}&date=${selectedDate}`)
      );
      if (res.ok) {
        const data = await res.json();
        setPersonalReport(data);
        setEditContent(data.finalContent || data.aiDraft || "");
      } else if (res.status === 404) {
        setPersonalReport(null);
        setEditContent("");
        // Fetch preview data
        try {
          const dataRes = await fetch(
            apiUrl(`/api/reports/data?userId=${selectedUserId}&date=${selectedDate}&workspaceId=ws-default`)
          );
          if (dataRes.ok) {
            const data = await dataRes.json();
            setReportData(data);
          }
        } catch {
          setReportData(null);
        }
        // Check if AI provider exists
        try {
          const aiRes = await fetch(apiUrl("/api/ai-providers"));
          if (aiRes.ok) {
            const providers = await aiRes.json();
            setNoAiProvider(!providers || providers.length === 0);
          }
        } catch {
          setNoAiProvider(true);
        }
      }
    } catch (err) {
      console.error("Failed to fetch report:", err);
      setError("加载日报失败");
    } finally {
      setLoadingReport(false);
    }
  }, [selectedUserId, selectedDate]);

  // Fetch team reports
  const fetchTeamReports = useCallback(async () => {
    if (!selectedDate) return;
    setLoadingTeam(true);
    try {
      // Get all team reports for the date
      const res = await fetch(apiUrl(`/api/reports?date=${selectedDate}`));
      if (res.ok) {
        const reports: DailyReport[] = await res.json();
        // Map to team report items
        const items: TeamReportItem[] = users.map((user) => {
          const report = reports.find(
            (r) => r.ownerUserId === user.id && r.ownerType === "personal"
          ) || null;
          return { report, user };
        });
        setTeamReports(items);
      }
    } catch (err) {
      console.error("Failed to fetch team reports:", err);
    } finally {
      setLoadingTeam(false);
    }
  }, [selectedDate, users]);

  useEffect(() => {
    if (currentUser) {
      fetchPersonalReport();
    }
  }, [currentUser, fetchPersonalReport]);

  useEffect(() => {
    if (activeTab === "team" && currentUser) {
      fetchTeamReports();
    }
  }, [activeTab, currentUser, fetchTeamReports]);

  // Generate AI draft
  const handleGenerate = async () => {
    if (!selectedUserId || !selectedDate) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch(apiUrl("/api/reports/generate"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: selectedUserId,
          date: selectedDate,
          workspaceId: "ws-default",
        }),
      });
      if (res.ok) {
        const report = await res.json();
        setPersonalReport(report);
        setEditContent(report.aiDraft || "");
      } else {
        const err = await res.json();
        setError(err.error || "生成失败");
      }
    } catch (err) {
      setError("生成日报失败，请检查网络连接");
    } finally {
      setGenerating(false);
    }
  };

  // Save draft
  const handleSaveDraft = async () => {
    if (!personalReport || !currentUser) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(apiUrl("/api/reports"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: "ws-default",
          ownerType: "personal",
          ownerUserId: selectedUserId,
          reportDate: selectedDate,
          aiDraft: personalReport.aiDraft,
          finalContent: editContent,
          status: "draft",
          generatedByAi: personalReport.generatedByAi,
          issueIds: personalReport.issueLinks?.map((l) => l.issueId) || [],
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setPersonalReport(updated);
      } else {
        const err = await res.json();
        setError(err.error || "保存失败");
      }
    } catch {
      setError("保存失败");
    } finally {
      setSaving(false);
    }
  };

  // Confirm report
  const handleConfirm = async () => {
    if (!personalReport) return;
    setConfirming(true);
    setError(null);
    try {
      const res = await fetch(apiUrl(`/api/reports/${personalReport.id}/confirm`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ finalContent: editContent }),
      });
      if (res.ok) {
        const updated = await res.json();
        setPersonalReport(updated);
      } else {
        const err = await res.json();
        setError(err.error || "确认失败");
      }
    } catch {
      setError("确认失败");
    } finally {
      setConfirming(false);
    }
  };

  // Re-edit confirmed report
  const handleReEdit = async () => {
    if (!personalReport || !currentUser) return;
    setSaving(true);
    try {
      const res = await fetch(apiUrl("/api/reports"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: "ws-default",
          ownerType: "personal",
          ownerUserId: selectedUserId,
          reportDate: selectedDate,
          aiDraft: personalReport.aiDraft,
          finalContent: personalReport.finalContent,
          status: "draft",
          generatedByAi: personalReport.generatedByAi,
          issueIds: personalReport.issueLinks?.map((l) => l.issueId) || [],
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setPersonalReport(updated);
        setEditContent(updated.finalContent || updated.aiDraft || "");
      }
    } catch {
      setError("操作失败");
    } finally {
      setSaving(false);
    }
  };

  // Generate team report
  const handleGenerateTeamReport = async () => {
    setGeneratingTeam(true);
    try {
      // Generate reports for all users who don't have one
      const promises = users.map(async (user) => {
        const existingReport = teamReports.find(
          (t) => t.user.id === user.id && t.report !== null
        );
        if (!existingReport) {
          try {
            await fetch(apiUrl("/api/reports/generate"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                userId: user.id,
                date: selectedDate,
                workspaceId: "ws-default",
              }),
            });
          } catch {
            // Skip individual failures
          }
        }
      });
      await Promise.all(promises);
      await fetchTeamReports();
    } catch {
      setError("生成团队日报失败");
    } finally {
      setGeneratingTeam(false);
    }
  };

  // Date display
  const dateDisplay = selectedDate
    ? format(new Date(selectedDate + "T00:00:00"), "yyyy年M月d日", { locale: zhCN })
    : "";

  // Is current user admin/manager
  const isAdminOrManager =
    currentUser?.role === "admin" || currentUser?.role === "manager";

  // Loading
  if (!currentUser) {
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
            <FileText className="h-5 w-5 text-primary" />
            日报
          </h1>
          <div className="flex-1" />
          {/* Date picker */}
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-muted-foreground shrink-0" />
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-40 h-8 text-xs leading-none"
            />
          </div>
          {/* User selector (for admin/manager) */}
          {isAdminOrManager && (
            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
              <SelectTrigger className="w-36 h-8 text-xs">
                <SelectValue placeholder="选择成员" />
              </SelectTrigger>
              <SelectContent>
                {users.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    <span className="flex items-center gap-1.5">
                      <Avatar className="h-4 w-4">
                        <AvatarFallback className="text-[7px] bg-primary/10 text-primary">
                          {u.avatar || u.name.slice(0, 1)}
                        </AvatarFallback>
                      </Avatar>
                      {u.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex-1 overflow-hidden">
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="h-full flex flex-col"
        >
          <div className="px-6 pt-4 bg-background">
            <TabsList className="bg-white border border-border/60 rounded-lg h-10 p-1">
              <TabsTrigger value="personal" className="gap-1.5 text-xs">
                <FileText className="h-3.5 w-3.5" />
                个人日报
              </TabsTrigger>
              <TabsTrigger value="team" className="gap-1.5 text-xs">
                <Users className="h-3.5 w-3.5" />
                团队日报
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Tab 1: Personal Report */}
          <TabsContent value="personal" className="flex-1 overflow-auto mt-0">
            <ScrollArea className="h-full">
              <div className="p-6 space-y-4">
                {loadingReport ? (
                  <div className="flex items-center justify-center py-20">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-sm text-muted-foreground">加载中...</span>
                  </div>
                ) : !personalReport ? (
                  /* No report - show generate option */
                  <div className="space-y-6">
                    <div className="bg-white rounded-lg border border-border/60 p-6 shadow-sm">
                      <div className="flex flex-col items-center text-center py-6">
                        <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                          <FileText className="h-6 w-6 text-primary" />
                        </div>
                        <h3 className="text-lg font-semibold text-foreground mb-1">
                          {dateDisplay} 的日报尚未生成
                        </h3>
                        <p className="text-sm text-muted-foreground mb-6">
                          点击下方按钮，AI 将根据今日工作数据自动生成日报草稿
                        </p>

                        {noAiProvider && (
                          <div className="mb-4 p-3 rounded-md bg-amber-50 border border-amber-200 w-full max-w-md">
                            <div className="flex items-center gap-2 text-sm text-amber-800">
                              <AlertTriangle className="h-4 w-4 shrink-0" />
                              <span>请先在设置中配置 AI Provider</span>
                            </div>
                          </div>
                        )}

                        <Button
                          size="lg"
                          className="gap-2"
                          onClick={handleGenerate}
                          disabled={generating || noAiProvider}
                        >
                          {generating ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Sparkles className="h-4 w-4" />
                          )}
                          {generating ? "正在生成..." : "生成日报草稿"}
                        </Button>
                      </div>
                    </div>

                    {/* Preview data */}
                    {reportData && (
                      <div className="bg-white rounded-lg border border-border/60 p-6 shadow-sm">
                        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                          <CalendarDays className="h-4 w-4 text-muted-foreground shrink-0" />
                          日报数据预览
                        </h3>
                        <div className="space-y-4">
                          {/* Completed */}
                          {reportData.completed && reportData.completed.length > 0 && (
                            <div>
                              <h4 className="text-xs font-medium text-green-700 mb-2 flex items-center gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                今日完成 ({reportData.completed.length})
                              </h4>
                              <div className="space-y-1.5 pl-5">
                                {reportData.completed.map((issue: Issue) => (
                                  <div key={issue.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                                    {issue.title}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          {/* In Progress */}
                          {reportData.inProgress && reportData.inProgress.length > 0 && (
                            <div>
                              <h4 className="text-xs font-medium text-blue-700 mb-2 flex items-center gap-1.5">
                                <Loader2 className="h-3.5 w-3.5" />
                                进行中 ({reportData.inProgress.length})
                              </h4>
                              <div className="space-y-1.5 pl-5">
                                {reportData.inProgress.map((issue: Issue) => (
                                  <div key={issue.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                    {issue.title}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          {/* Blocked */}
                          {reportData.blocked && reportData.blocked.length > 0 && (
                            <div>
                              <h4 className="text-xs font-medium text-amber-700 mb-2 flex items-center gap-1.5">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                阻塞 ({reportData.blocked.length})
                              </h4>
                              <div className="space-y-1.5 pl-5">
                                {reportData.blocked.map((issue: Issue) => (
                                  <div key={issue.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                    {issue.title}
                                    {issue.blockedReason && (
                                      <span className="text-xs text-amber-600">({issue.blockedReason})</span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          {/* No data */}
                          {(!reportData.completed || reportData.completed.length === 0) &&
                            (!reportData.inProgress || reportData.inProgress.length === 0) &&
                            (!reportData.blocked || reportData.blocked.length === 0) && (
                            <div className="flex flex-col items-center py-8 text-muted-foreground">
                              <Inbox className="h-8 w-8 mb-2 opacity-30" />
                              <p className="text-sm">今日暂无工作数据</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : personalReport.status === "draft" ? (
                  /* Draft - editable */
                  <div className="space-y-4">
                    <div className="bg-white rounded-lg border border-border/60 p-6 shadow-sm">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <Badge className="bg-blue-100 text-blue-700 text-xs">草稿</Badge>
                          {personalReport.generatedByAi && (
                            <Badge className="bg-purple-100 text-purple-700 text-xs gap-1">
                              <Sparkles className="h-3 w-3" />
                              AI 生成
                            </Badge>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(personalReport.updatedAt), "更新于 HH:mm", { locale: zhCN })}
                        </span>
                      </div>

                      <Textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        rows={20}
                        className="resize-y font-mono text-sm leading-relaxed"
                        placeholder="日报内容..."
                      />
                    </div>

                    {/* Error message */}
                    {error && (
                      <div className="p-3 rounded-md bg-red-50 border border-red-200">
                        <div className="flex items-center gap-2 text-sm text-red-800">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          {error}
                        </div>
                      </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex items-center gap-3">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={handleSaveDraft}
                        disabled={saving}
                      >
                        {saving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        保存草稿
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={handleGenerate}
                        disabled={generating}
                      >
                        {generating ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCw className="h-3.5 w-3.5" />
                        )}
                        重新生成
                      </Button>
                      <div className="flex-1" />
                      <Button
                        size="sm"
                        className="gap-1.5"
                        onClick={handleConfirm}
                        disabled={confirming || !editContent.trim()}
                      >
                        {confirming ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        确认日报
                      </Button>
                    </div>
                  </div>
                ) : (
                  /* Confirmed - read-only */
                  <div className="space-y-4">
                    <div className="bg-white rounded-lg border border-border/60 p-6 shadow-sm">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <Badge className="bg-green-100 text-green-700 text-xs gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            已确认
                          </Badge>
                          {personalReport.generatedByAi && (
                            <Badge className="bg-purple-100 text-purple-700 text-xs gap-1">
                              <Sparkles className="h-3 w-3" />
                              AI 生成
                            </Badge>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(personalReport.updatedAt), "确认于 M月d日 HH:mm", { locale: zhCN })}
                        </span>
                      </div>

                      <div className="border rounded-lg p-4 bg-muted/20">
                        <ReportContent
                          content={personalReport.finalContent || personalReport.aiDraft || ""}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={handleReEdit}
                        disabled={saving}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        重新编辑
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Tab 2: Team Report */}
          <TabsContent value="team" className="flex-1 overflow-auto mt-0">
            <ScrollArea className="h-full">
              <div className="p-6 space-y-4">
                {loadingTeam ? (
                  <div className="flex items-center justify-center py-20">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-sm text-muted-foreground">加载中...</span>
                  </div>
                ) : (
                  <>
                    {/* Team report header */}
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-semibold text-foreground">
                        {dateDisplay} 团队日报
                      </h2>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5"
                        onClick={handleGenerateTeamReport}
                        disabled={generatingTeam}
                      >
                        {generatingTeam ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        {generatingTeam ? "生成中..." : "生成团队日报"}
                      </Button>
                    </div>

                    {/* Team members' reports */}
                    <div className="space-y-3">
                      {teamReports.map((item) => (
                        <div
                          key={item.user.id}
                          className="bg-white rounded-lg border border-border/60 p-5 shadow-sm"
                        >
                          <div className="flex items-center gap-3 mb-3">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback className="text-xs bg-primary/10 text-primary">
                                {item.user.avatar || item.user.name.slice(0, 1)}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="text-sm font-medium text-foreground">
                                {item.user.name}
                              </p>
                            </div>
                            <div className="flex-1" />
                            {item.report ? (
                              <Badge
                                className={cn(
                                  "text-xs",
                                  item.report.status === "confirmed"
                                    ? "bg-green-100 text-green-700"
                                    : "bg-blue-100 text-blue-700"
                                )}
                              >
                                {item.report.status === "confirmed" ? "已确认" : "草稿"}
                              </Badge>
                            ) : (
                              <Badge className="text-xs bg-gray-100 text-gray-500">
                                未填写
                              </Badge>
                            )}
                          </div>

                          {item.report ? (
                            <div className="border rounded-lg p-3 bg-muted/20">
                              <ReportContent
                                content={
                                  item.report.finalContent ||
                                  item.report.aiDraft ||
                                  ""
                                }
                              />
                            </div>
                          ) : (
                            <div className="flex flex-col items-center py-6 text-muted-foreground">
                              <Inbox className="h-6 w-6 mb-1.5 opacity-30" />
                              <p className="text-xs">尚未提交日报</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {teamReports.length === 0 && (
                      <div className="flex flex-col items-center py-16 text-muted-foreground">
                        <Users className="h-10 w-10 mb-3 opacity-30" />
                        <p className="text-sm">暂无团队成员数据</p>
                      </div>
                    )}
                  </>
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
