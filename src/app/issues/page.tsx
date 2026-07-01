"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Issue, IssueStatus, IssuePriority, Tag } from "@/lib/types";
import {
  STATUS_LABELS,
  STATUS_COLORS,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Search,
  Plus,
  Loader2,
  MessageSquare,
  Clock,
  LayoutGrid,
  Filter,
} from "lucide-react";
import { IssueDetailDrawer } from "@/components/issue-detail-drawer";

// --- Constants ---
const COLUMN_ORDER: IssueStatus[] = [
  "todo",
  "in_progress",
  "blocked",
  "done",
];

const COLUMN_BORDER_COLORS: Record<IssueStatus, string> = {
  todo: "#9CA3AF",
  in_progress: "#3B82F6",
  blocked: "#F59E0B",
  done: "#10B981",
};

const PRIORITY_DOT_COLORS: Record<IssuePriority, string> = {
  low: "bg-slate-400",
  medium: "bg-blue-500",
  high: "bg-orange-500",
  urgent: "bg-red-500",
};

// All statuses can transition to any other status - no restrictions

// --- Sortable Issue Card ---
function SortableIssueCard({
  issue,
  onClick,
}: {
  issue: Issue;
  onClick: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: issue.id,
    data: {
      type: "issue",
      issue,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(
        "bg-white rounded-lg border border-border/60 p-3 cursor-pointer",
        "hover:shadow-md hover:border-border transition-all duration-150",
        "select-none"
      )}
      onClick={() => {
        if (!isDragging) {
          onClick();
        }
      }}
    >
      <div className="flex items-start gap-2">
        {/* Priority dot */}
        <span
          className={cn(
            "mt-1.5 w-2 h-2 rounded-full shrink-0",
            PRIORITY_DOT_COLORS[issue.priority as IssuePriority]
          )}
        />
        <div className="flex-1 min-w-0">
          {/* Title */}
          <p className="text-sm font-medium text-foreground leading-snug line-clamp-2">
            {issue.title}
          </p>
          {/* Tags */}
          {issue.tags && issue.tags.length > 0 && (
            <div className="flex gap-1 flex-wrap mt-1.5">
              {issue.tags.map((t) => (
                <span
                  key={t.tag.id}
                  className="inline-flex items-center text-[11px] px-1.5 py-0.5 rounded font-medium"
                  style={{
                    backgroundColor: t.tag.color + "18",
                    color: t.tag.color,
                  }}
                >
                  {t.tag.name}
                </span>
              ))}
            </div>
          )}
          {/* Bottom row */}
          <div className="flex items-center gap-2 mt-2">
            {issue.assignee && (
              <Avatar className="h-5 w-5">
                <AvatarFallback className="text-[9px] bg-primary/10 text-primary">
                  {issue.assignee.avatar || issue.assignee.name.slice(0, 1)}
                </AvatarFallback>
              </Avatar>
            )}
            {(issue._count?.comments || 0) > 0 && (
              <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                <MessageSquare className="h-3 w-3" />
                {issue._count?.comments}
              </span>
            )}
            {(issue._count?.updates || 0) > 0 && (
              <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                <Clock className="h-3 w-3" />
                {issue._count?.updates}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Drag Overlay Card ---
function DragOverlayCard({ issue }: { issue: Issue }) {
  return (
    <div className="bg-white rounded-lg border border-border shadow-lg p-3 w-[280px] rotate-2 opacity-90">
      <div className="flex items-start gap-2">
        <span
          className={cn(
            "mt-1.5 w-2 h-2 rounded-full shrink-0",
            PRIORITY_DOT_COLORS[issue.priority as IssuePriority]
          )}
        />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground leading-snug line-clamp-2">
            {issue.title}
          </p>
          {issue.tags && issue.tags.length > 0 && (
            <div className="flex gap-1 flex-wrap mt-1.5">
              {issue.tags.map((t) => (
                <span
                  key={t.tag.id}
                  className="inline-flex items-center text-[11px] px-1.5 py-0.5 rounded font-medium"
                  style={{
                    backgroundColor: t.tag.color + "18",
                    color: t.tag.color,
                  }}
                >
                  {t.tag.name}
                </span>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2 mt-2">
            {issue.assignee && (
              <Avatar className="h-5 w-5">
                <AvatarFallback className="text-[9px] bg-primary/10 text-primary">
                  {issue.assignee.avatar || issue.assignee.name.slice(0, 1)}
                </AvatarFallback>
              </Avatar>
            )}
            {(issue._count?.comments || 0) > 0 && (
              <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                <MessageSquare className="h-3 w-3" />
                {issue._count?.comments}
              </span>
            )}
            {(issue._count?.updates || 0) > 0 && (
              <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                <Clock className="h-3 w-3" />
                {issue._count?.updates}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Kanban Column ---
function KanbanColumn({
  status,
  issues,
  onCardClick,
}: {
  status: IssueStatus;
  issues: Issue[];
  onCardClick: (issueId: string) => void;
}) {
  const borderColor = COLUMN_BORDER_COLORS[status];

  return (
    <div
      className="flex flex-col rounded-xl bg-muted/40 border border-border/40 overflow-hidden min-h-[200px]"
      data-status={status}
    >
      {/* Column header */}
      <div
        className="px-3 py-2.5 flex items-center justify-between shrink-0"
        style={{ borderLeft: `4px solid ${borderColor}` }}
      >
        <div className="flex items-center gap-2">
          <Badge
            className={cn(
              "text-[10px] px-1.5 py-0 h-5 font-medium",
              STATUS_COLORS[status]
            )}
          >
            {STATUS_LABELS[status]}
          </Badge>
          <span className="text-xs text-muted-foreground font-medium">
            {issues.length}
          </span>
        </div>
      </div>

      {/* Column body - scrollable */}
      <SortableContext
        items={issues.map((i) => i.id)}
        strategy={verticalListSortingStrategy}
      >
        <ScrollArea className="flex-1 px-2 pb-2">
          <div className="space-y-2 py-1">
            {issues.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <LayoutGrid className="h-6 w-6 mb-1.5 opacity-30" />
                <p className="text-[10px]">暂无 Issue</p>
              </div>
            ) : (
              issues.map((issue) => (
                <SortableIssueCard
                  key={issue.id}
                  issue={issue}
                  onClick={() => onCardClick(issue.id)}
                />
              ))
            )}
          </div>
        </ScrollArea>
      </SortableContext>
    </div>
  );
}

// --- Main Page ---
export default function IssuesPage() {
  const { currentUser, users } = useAuth();
  const [issues, setIssues] = useState<Issue[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");

  // Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);

  // Create dialog
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: "",
    description: "",
    priority: "medium" as IssuePriority,
    assigneeId: "",
    tagIds: [] as string[],
    plannedDate: "",
    dueDate: "",
  });
  const [creating, setCreating] = useState(false);

  // Drag state
  const [activeIssue, setActiveIssue] = useState<Issue | null>(null);

  // Fetch issues
  const fetchIssues = useCallback(async () => {
    try {
      const params = new URLSearchParams({ workspaceId: "ws-default" });
      if (assigneeFilter && assigneeFilter !== "all") {
        params.set("assigneeId", assigneeFilter);
      }
      if (searchQuery.trim()) {
        params.set("search", searchQuery.trim());
      }
      const res = await fetch(apiUrl(`/api/issues?${params.toString()}`));
      if (res.ok) {
        const data = await res.json();
        setIssues(data);
      }
    } catch (err) {
      console.error("Failed to fetch issues:", err);
    }
  }, [assigneeFilter, searchQuery]);

  // Fetch tags
  useEffect(() => {
    fetch(apiUrl("/api/tags?workspaceId=ws-default"))
      .then((res) => res.json())
      .then((data) => setTags(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (currentUser) {
      setLoading(true);
      fetchIssues().finally(() => setLoading(false));
    }
  }, [currentUser, fetchIssues]);

  // Group issues by status
  const issuesByStatus = COLUMN_ORDER.reduce(
    (acc, status) => {
      acc[status] = issues.filter((i) => i.status === status);
      return acc;
    },
    {} as Record<IssueStatus, Issue[]>
  );

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor)
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const issue = issues.find((i) => i.id === active.id);
    if (issue) {
      setActiveIssue(issue);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    // Visual feedback could be added here
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveIssue(null);

    if (!over) return;

    const activeIssueData = issues.find((i) => i.id === active.id);
    if (!activeIssueData) return;

    // Determine target column
    let targetStatus: IssueStatus | null = null;

    // Check if dropped over another issue
    if (over.data?.current?.type === "issue") {
      const overIssue = issues.find((i) => i.id === over.id);
      if (overIssue) {
        targetStatus = overIssue.status;
      }
    }

    // Fallback: find the column from the DOM using the over element's id
    if (!targetStatus) {
      // Check each column to see if the over element is inside it
      const overElement = document.querySelector(`[data-id="${over.id}"]`) || document.getElementById(String(over.id));
      if (overElement) {
        for (const status of COLUMN_ORDER) {
          const column = document.querySelector(`[data-status="${status}"]`);
          if (column && column.contains(overElement)) {
            targetStatus = status;
            break;
          }
        }
      }
    }

    if (!targetStatus || targetStatus === activeIssueData.status) return;

    // All status transitions are now allowed - no validation needed

    // If transitioning to blocked, prompt for reason but don't block the transition
    if (targetStatus === "blocked") {
      const reason = prompt("请输入阻塞原因（可选，可直接确定跳过）:");
      // Optimistic update - allow transition even without reason
      setIssues((prev) =>
        prev.map((i) =>
          i.id === activeIssueData.id
            ? { ...i, status: targetStatus!, blockedReason: reason?.trim() || null }
            : i
        )
      );
      try {
        const res = await fetch(apiUrl(`/api/issues/${activeIssueData.id}`), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: targetStatus,
            ...(reason?.trim() ? { blockedReason: reason.trim() } : {}),
          }),
        });
        if (!res.ok) {
          const err = await res.json();
          alert(err.error || "状态更新失败");
          await fetchIssues();
        }
      } catch {
        alert("状态更新失败");
        await fetchIssues();
      }
      return;
    }

    // Optimistic update for all other status changes
    const updatePayload: Record<string, unknown> = { status: targetStatus };

    // If moving away from blocked, clear blockedReason
    if (activeIssueData.status === "blocked" && targetStatus !== ("blocked" as IssueStatus)) {
      updatePayload.blockedReason = null;
    }

    setIssues((prev) =>
      prev.map((i) =>
        i.id === activeIssueData.id
          ? {
              ...i,
              status: targetStatus!,
              ...(targetStatus === ("done" as IssueStatus) ? { completedAt: new Date().toISOString() } : {}),
              ...(activeIssueData.status === "blocked" && targetStatus !== ("blocked" as IssueStatus) ? { blockedReason: null } : {}),
              ...(activeIssueData.status === "done" && targetStatus !== ("done" as IssueStatus) ? { completedAt: null } : {}),
            }
          : i
      )
    );

    try {
      const res = await fetch(apiUrl(`/api/issues/${activeIssueData.id}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatePayload),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "状态更新失败");
        await fetchIssues();
      }
    } catch {
      alert("状态更新失败");
      await fetchIssues();
    }
  };

  // Card click -> open drawer
  const handleCardClick = (issueId: string) => {
    setSelectedIssueId(issueId);
    setDrawerOpen(true);
  };

  // Create issue
  const handleCreateIssue = async () => {
    if (!createForm.title.trim() || !currentUser) return;
    setCreating(true);
    try {
      const res = await fetch(apiUrl("/api/issues"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: "ws-default",
          title: createForm.title.trim(),
          description: createForm.description.trim(),
          priority: createForm.priority,
          creatorId: currentUser.id,
          assigneeId: createForm.assigneeId || undefined,
          plannedDate: createForm.plannedDate || undefined,
          dueDate: createForm.dueDate || undefined,
          tagIds: createForm.tagIds.length > 0 ? createForm.tagIds : undefined,
        }),
      });
      if (res.ok) {
        setCreateDialogOpen(false);
        setCreateForm({
          title: "",
          description: "",
          priority: "medium",
          assigneeId: "",
          tagIds: [],
          plannedDate: "",
          dueDate: "",
        });
        await fetchIssues();
      } else {
        const err = await res.json();
        alert(err.error || "创建失败");
      }
    } catch {
      alert("创建失败");
    } finally {
      setCreating(false);
    }
  };

  // Tag toggle in create form
  const toggleTag = (tagId: string) => {
    setCreateForm((prev) => ({
      ...prev,
      tagIds: prev.tagIds.includes(tagId)
        ? prev.tagIds.filter((id) => id !== tagId)
        : [...prev.tagIds, tagId],
    }));
  };

  // Refresh after drawer update
  const handleDrawerUpdate = () => {
    fetchIssues();
  };

  if (loading || !currentUser) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        <span className="ml-2 text-sm text-muted-foreground">加载中...</span>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col -mx-6 -my-6">
      {/* Top bar */}
      <div className="px-6 py-4 border-b border-border bg-background shrink-0">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <LayoutGrid className="h-5 w-5 text-primary" />
            Issue 看板
          </h1>
          <div className="flex-1" />
          {/* Search */}
          <div className="relative w-56">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="搜索 Issue..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-8 text-xs"
            />
          </div>
          {/* Assignee filter */}
          <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
            <SelectTrigger className="w-36 h-8 text-xs">
              <Filter className="h-3 w-3 mr-1 text-muted-foreground" />
              <SelectValue placeholder="负责人" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部</SelectItem>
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
          {/* Create button */}
          <Button
            size="sm"
            className="h-8 gap-1.5"
            onClick={() => setCreateDialogOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            新建 Issue
          </Button>
        </div>
      </div>

      {/* Kanban board */}
      <div className="flex-1 overflow-hidden p-4" style={{ background: "#f8fafc" }}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="grid grid-cols-4 gap-4 h-full">
            {COLUMN_ORDER.map((status) => (
              <KanbanColumn
                key={status}
                status={status}
                issues={issuesByStatus[status]}
                onCardClick={handleCardClick}
              />
            ))}
          </div>

          {/* Drag overlay */}
          <DragOverlay>
            {activeIssue ? (
              <DragOverlayCard issue={activeIssue} />
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Issue Detail Drawer */}
      <IssueDetailDrawer
        issueId={selectedIssueId}
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedIssueId(null);
        }}
        onUpdate={handleDrawerUpdate}
      />

      {/* Create Issue Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>新建 Issue</DialogTitle>
            <DialogDescription>
              创建一个新的 Issue 到看板中。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="create-title" className="text-sm">
                标题 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="create-title"
                placeholder="Issue 标题"
                value={createForm.title}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, title: e.target.value }))
                }
                autoFocus
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="create-desc" className="text-sm">
                描述
              </Label>
              <Textarea
                id="create-desc"
                placeholder="Issue 描述..."
                value={createForm.description}
                onChange={(e) =>
                  setCreateForm((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                rows={3}
                className="resize-none"
              />
            </div>

            {/* Priority + Assignee row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm">优先级</Label>
                <Select
                  value={createForm.priority}
                  onValueChange={(v) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      priority: v as IssuePriority,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">低</SelectItem>
                    <SelectItem value="medium">中</SelectItem>
                    <SelectItem value="high">高</SelectItem>
                    <SelectItem value="urgent">紧急</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-sm">负责人</Label>
                <Select
                  value={createForm.assigneeId || "_none"}
                  onValueChange={(v) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      assigneeId: v === "_none" ? "" : v,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择负责人" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">
                      <span className="text-muted-foreground">未指派</span>
                    </SelectItem>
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
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <Label className="text-sm">标签</Label>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => {
                  const isSelected = createForm.tagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      className={cn(
                        "inline-flex items-center text-xs px-2.5 py-1 rounded-full border transition-colors",
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                      )}
                      style={
                        isSelected
                          ? {
                              backgroundColor: tag.color + "18",
                              color: tag.color,
                              borderColor: tag.color + "50",
                            }
                          : {}
                      }
                      onClick={() => toggleTag(tag.id)}
                    >
                      <span
                        className="w-2 h-2 rounded-full mr-1.5"
                        style={{ backgroundColor: tag.color }}
                      />
                      {tag.name}
                    </button>
                  );
                })}
                {tags.length === 0 && (
                  <span className="text-xs text-muted-foreground">
                    暂无可用标签
                  </span>
                )}
              </div>
            </div>

            {/* Date row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm">计划日期</Label>
                <Input
                  type="date"
                  value={createForm.plannedDate}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      plannedDate: e.target.value,
                    }))
                  }
                  className="leading-none"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm">截止日期</Label>
                <Input
                  type="date"
                  value={createForm.dueDate}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      dueDate: e.target.value,
                    }))
                  }
                  className="leading-none"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCreateDialogOpen(false)}
            >
              取消
            </Button>
            <Button
              size="sm"
              onClick={handleCreateIssue}
              disabled={!createForm.title.trim() || creating}
            >
              {creating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
              ) : (
                <Plus className="h-3.5 w-3.5 mr-1.5" />
              )}
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
