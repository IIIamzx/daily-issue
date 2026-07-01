"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { apiUrl } from "@/lib/api";
import { cn, maskApiKey } from "@/lib/utils";
import type { User, Tag, AiProvider, AiProtocol } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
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
  Settings,
  Users,
  Tag as TagIcon,
  Bot,
  Loader2,
  Plus,
  Trash2,
  Edit3,
  Plug,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Star,
} from "lucide-react";

// --- Predefined colors for tags ---
const PREDEFINED_COLORS = [
  "#3B82F6", // blue
  "#EF4444", // red
  "#10B981", // green
  "#F59E0B", // amber
  "#8B5CF6", // violet
  "#EC4899", // pink
  "#06B6D4", // cyan
  "#F97316", // orange
  "#6366F1", // indigo
  "#84CC16", // lime
];

// --- Role badge colors ---
const ROLE_BADGE_CLASSES: Record<string, string> = {
  admin: "bg-red-100 text-red-700",
  manager: "bg-blue-100 text-blue-700",
  member: "bg-gray-100 text-gray-600",
};

const ROLE_LABELS: Record<string, string> = {
  admin: "管理员",
  manager: "经理",
  member: "成员",
};

// --- Main Page ---
export default function SettingsPage() {
  const { currentUser, users } = useAuth();
  const [activeTab, setActiveTab] = useState("members");

  // Tags state
  const [tags, setTags] = useState<Tag[]>([]);
  const [loadingTags, setLoadingTags] = useState(true);
  const [tagDialogOpen, setTagDialogOpen] = useState(false);
  const [tagName, setTagName] = useState("");
  const [tagColor, setTagColor] = useState(PREDEFINED_COLORS[0]);
  const [creatingTag, setCreatingTag] = useState(false);
  const [deleteTagId, setDeleteTagId] = useState<string | null>(null);
  const [deletingTag, setDeletingTag] = useState(false);

  // AI Providers state
  const [providers, setProviders] = useState<AiProvider[]>([]);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [providerDialogOpen, setProviderDialogOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<AiProvider | null>(null);
  const [providerForm, setProviderForm] = useState({
    name: "",
    protocol: "openai" as AiProtocol,
    baseUrl: "",
    apiKey: "",
    model: "",
    temperature: 0.7,
    maxTokens: 4096,
    isDefault: false,
    enabled: true,
  });
  const [showApiKey, setShowApiKey] = useState(false);
  const [savingProvider, setSavingProvider] = useState(false);
  const [deleteProviderId, setDeleteProviderId] = useState<string | null>(null);
  const [deletingProvider, setDeletingProvider] = useState(false);
  const [testingProviderId, setTestingProviderId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; message: string }>>({});

  // --- Tags ---
  const fetchTags = useCallback(async () => {
    try {
      const res = await fetch(apiUrl("/api/tags?workspaceId=ws-default"));
      if (res.ok) {
        const data = await res.json();
        setTags(data);
      }
    } catch (err) {
      console.error("Failed to fetch tags:", err);
    } finally {
      setLoadingTags(false);
    }
  }, []);

  const handleCreateTag = async () => {
    if (!tagName.trim()) return;
    setCreatingTag(true);
    try {
      const res = await fetch(apiUrl("/api/tags"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: "ws-default",
          name: tagName.trim(),
          color: tagColor,
        }),
      });
      if (res.ok) {
        setTagName("");
        setTagColor(PREDEFINED_COLORS[0]);
        setTagDialogOpen(false);
        await fetchTags();
      }
    } catch (err) {
      console.error("Failed to create tag:", err);
    } finally {
      setCreatingTag(false);
    }
  };

  const handleDeleteTag = async () => {
    if (!deleteTagId) return;
    setDeletingTag(true);
    try {
      const res = await fetch(apiUrl(`/api/tags/${deleteTagId}`), { method: "DELETE" });
      if (res.ok) {
        setDeleteTagId(null);
        await fetchTags();
      }
    } catch (err) {
      console.error("Failed to delete tag:", err);
    } finally {
      setDeletingTag(false);
    }
  };

  // --- AI Providers ---
  const fetchProviders = useCallback(async () => {
    try {
      const res = await fetch(apiUrl("/api/ai-providers"));
      if (res.ok) {
        const data = await res.json();
        setProviders(data);
      }
    } catch (err) {
      console.error("Failed to fetch providers:", err);
    } finally {
      setLoadingProviders(false);
    }
  }, []);

  const openProviderDialog = (provider?: AiProvider) => {
    if (provider) {
      setEditingProvider(provider);
      setProviderForm({
        name: provider.name,
        protocol: provider.protocol,
        baseUrl: provider.baseUrl,
        apiKey: "", // Don't prefill API key for security
        model: provider.model,
        temperature: provider.temperature,
        maxTokens: provider.maxTokens,
        isDefault: provider.isDefault,
        enabled: provider.enabled,
      });
    } else {
      setEditingProvider(null);
      setProviderForm({
        name: "",
        protocol: "openai",
        baseUrl: "",
        apiKey: "",
        model: "",
        temperature: 0.7,
        maxTokens: 4096,
        isDefault: false,
        enabled: true,
      });
    }
    setShowApiKey(false);
    setProviderDialogOpen(true);
  };

  const handleSaveProvider = async () => {
    if (!providerForm.name.trim() || !providerForm.baseUrl.trim() || !providerForm.model.trim()) return;
    // For new providers, API key is required; for edits, it's optional
    if (!editingProvider && !providerForm.apiKey.trim()) return;

    setSavingProvider(true);
    try {
      if (editingProvider) {
        const body: Record<string, unknown> = {
          name: providerForm.name.trim(),
          protocol: providerForm.protocol,
          baseUrl: providerForm.baseUrl.trim(),
          model: providerForm.model.trim(),
          temperature: providerForm.temperature,
          maxTokens: providerForm.maxTokens,
          isDefault: providerForm.isDefault,
          enabled: providerForm.enabled,
        };
        if (providerForm.apiKey.trim()) {
          body.apiKey = providerForm.apiKey.trim();
        }
        const res = await fetch(apiUrl(`/api/ai-providers/${editingProvider.id}`), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (res.ok) {
          setProviderDialogOpen(false);
          await fetchProviders();
        } else {
          const err = await res.json();
          alert(err.error || "保存失败");
        }
      } else {
        const res = await fetch(apiUrl("/api/ai-providers"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: providerForm.name.trim(),
            protocol: providerForm.protocol,
            baseUrl: providerForm.baseUrl.trim(),
            apiKey: providerForm.apiKey.trim(),
            model: providerForm.model.trim(),
            temperature: providerForm.temperature,
            maxTokens: providerForm.maxTokens,
            isDefault: providerForm.isDefault,
            enabled: providerForm.enabled,
          }),
        });
        if (res.ok) {
          setProviderDialogOpen(false);
          await fetchProviders();
        } else {
          const err = await res.json();
          alert(err.error || "创建失败");
        }
      }
    } catch (err) {
      console.error("Failed to save provider:", err);
      alert("操作失败");
    } finally {
      setSavingProvider(false);
    }
  };

  const handleDeleteProvider = async () => {
    if (!deleteProviderId) return;
    setDeletingProvider(true);
    try {
      const res = await fetch(apiUrl(`/api/ai-providers/${deleteProviderId}`), {
        method: "DELETE",
      });
      if (res.ok) {
        setDeleteProviderId(null);
        await fetchProviders();
      }
    } catch (err) {
      console.error("Failed to delete provider:", err);
    } finally {
      setDeletingProvider(false);
    }
  };

  const handleTestProvider = async (providerId: string) => {
    setTestingProviderId(providerId);
    setTestResults((prev) => {
      const next = { ...prev };
      delete next[providerId];
      return next;
    });
    try {
      const res = await fetch(apiUrl(`/api/ai-providers/${providerId}/test`), {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestResults((prev) => ({
          ...prev,
          [providerId]: { success: true, message: data.message || "连接成功" },
        }));
      } else {
        setTestResults((prev) => ({
          ...prev,
          [providerId]: {
            success: false,
            message: data.error || data.message || "连接失败",
          },
        }));
      }
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [providerId]: { success: false, message: "网络错误" },
      }));
    } finally {
      setTestingProviderId(null);
    }
  };

  // Fetch data on mount
  useEffect(() => {
    fetchTags();
    fetchProviders();
  }, [fetchTags, fetchProviders]);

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
        <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
          <Settings className="h-5 w-5 text-primary" />
          设置
        </h1>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="h-full flex flex-col"
        >
          <div className="px-6 pt-4 bg-background">
            <TabsList className="bg-white border border-border/60 rounded-lg h-10 p-1">
              <TabsTrigger value="members" className="gap-1.5 text-xs">
                <Users className="h-3.5 w-3.5" />
                成员管理
              </TabsTrigger>
              <TabsTrigger value="tags" className="gap-1.5 text-xs">
                <TagIcon className="h-3.5 w-3.5" />
                标签管理
              </TabsTrigger>
              <TabsTrigger value="ai" className="gap-1.5 text-xs">
                <Bot className="h-3.5 w-3.5" />
                AI 配置
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Tab 1: Members */}
          <TabsContent value="members" className="flex-1 overflow-auto mt-0">
            <ScrollArea className="h-full">
              <div className="max-w-4xl mx-auto p-6">
                <div className="bg-white rounded-lg border border-border/60 shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-border/60">
                    <h2 className="text-base font-semibold text-foreground">
                      团队成员
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      共 {users.length} 位成员
                    </p>
                  </div>
                  <div className="divide-y divide-border/40">
                    {users.map((user) => (
                      <div
                        key={user.id}
                        className="flex items-center gap-4 px-5 py-3.5 hover:bg-muted/30 transition-colors"
                      >
                        <Avatar className="h-9 w-9">
                          <AvatarFallback className="text-xs bg-primary/10 text-primary">
                            {user.avatar || user.name.slice(0, 1)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {user.name}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {user.email}
                          </p>
                        </div>
                        <Badge
                          className={cn(
                            "text-xs px-2 py-0.5",
                            ROLE_BADGE_CLASSES[user.role] || "bg-gray-100 text-gray-600"
                          )}
                        >
                          {ROLE_LABELS[user.role] || user.role}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Tab 2: Tags */}
          <TabsContent value="tags" className="flex-1 overflow-auto mt-0">
            <ScrollArea className="h-full">
              <div className="max-w-4xl mx-auto p-6">
                <div className="bg-white rounded-lg border border-border/60 shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-border/60 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-semibold text-foreground">
                        标签列表
                      </h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        共 {tags.length} 个标签
                      </p>
                    </div>
                    <Button
                      size="sm"
                      className="gap-1.5"
                      onClick={() => {
                        setTagName("");
                        setTagColor(PREDEFINED_COLORS[0]);
                        setTagDialogOpen(true);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      新建标签
                    </Button>
                  </div>

                  {loadingTags ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    </div>
                  ) : tags.length === 0 ? (
                    <div className="flex flex-col items-center py-12 text-muted-foreground">
                      <TagIcon className="h-8 w-8 mb-2 opacity-30" />
                      <p className="text-sm">暂无标签</p>
                      <p className="text-xs mt-1">点击"新建标签"创建第一个标签</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-border/40">
                      {tags.map((tag) => (
                        <div
                          key={tag.id}
                          className="flex items-center gap-3 px-5 py-3 hover:bg-muted/30 transition-colors"
                        >
                          <span
                            className="w-4 h-4 rounded-full shrink-0 border border-white shadow-sm"
                            style={{ backgroundColor: tag.color }}
                          />
                          <span className="text-sm font-medium text-foreground flex-1">
                            {tag.name}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-red-600"
                            onClick={() => setDeleteTagId(tag.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Tab 3: AI Configuration */}
          <TabsContent value="ai" className="flex-1 overflow-auto mt-0">
            <ScrollArea className="h-full">
              <div className="max-w-4xl mx-auto p-6 space-y-4">
                {/* Security Note */}
                <div className="p-3 rounded-md bg-amber-50 border border-amber-200">
                  <div className="flex items-center gap-2 text-sm text-amber-800">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      MVP 限制：API Key 以明文存储，请勿在生产环境使用。升级后将使用加密存储。
                    </span>
                  </div>
                </div>

                {/* Provider list */}
                <div className="bg-white rounded-lg border border-border/60 shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-border/60 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-semibold text-foreground">
                        AI Provider 列表
                      </h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        共 {providers.length} 个 Provider
                      </p>
                    </div>
                    <Button
                      size="sm"
                      className="gap-1.5"
                      onClick={() => openProviderDialog()}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      新建 Provider
                    </Button>
                  </div>

                  {loadingProviders ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    </div>
                  ) : providers.length === 0 ? (
                    <div className="flex flex-col items-center py-12 text-muted-foreground">
                      <Bot className="h-8 w-8 mb-2 opacity-30" />
                      <p className="text-sm">暂无 AI Provider</p>
                      <p className="text-xs mt-1">点击"新建 Provider"配置 AI 服务</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-border/40">
                      {providers.map((provider) => (
                        <div
                          key={provider.id}
                          className="px-5 py-4 hover:bg-muted/30 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-2">
                                <Bot className="h-4 w-4 text-muted-foreground" />
                                <span className="text-sm font-semibold text-foreground">
                                  {provider.name}
                                </span>
                                <Badge className="bg-purple-100 text-purple-700 text-[10px] px-1.5 py-0 h-5">
                                  {provider.protocol.toUpperCase()}
                                </Badge>
                                {provider.isDefault && (
                                  <Badge className="bg-primary/10 text-primary text-[10px] px-1.5 py-0 h-5 gap-0.5">
                                    <Star className="h-2.5 w-2.5" />
                                    默认
                                  </Badge>
                                )}
                                <Badge
                                  className={cn(
                                    "text-[10px] px-1.5 py-0 h-5",
                                    provider.enabled
                                      ? "bg-green-100 text-green-700"
                                      : "bg-gray-100 text-gray-500"
                                  )}
                                >
                                  {provider.enabled ? "已启用" : "已禁用"}
                                </Badge>
                              </div>
                              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                <div>
                                  <span className="font-medium text-foreground/70">Base URL:</span>{" "}
                                  {provider.baseUrl}
                                </div>
                                <div>
                                  <span className="font-medium text-foreground/70">模型:</span>{" "}
                                  {provider.model}
                                </div>
                                <div>
                                  <span className="font-medium text-foreground/70">API Key:</span>{" "}
                                  {maskApiKey(provider.apiKey)}
                                </div>
                                <div>
                                  <span className="font-medium text-foreground/70">温度:</span>{" "}
                                  {provider.temperature} |{" "}
                                  <span className="font-medium text-foreground/70">最大长度:</span>{" "}
                                  {provider.maxTokens}
                                </div>
                              </div>

                              {/* Test result */}
                              {testResults[provider.id] && (
                                <div
                                  className={cn(
                                    "mt-2 p-2 rounded text-xs flex items-center gap-1.5",
                                    testResults[provider.id].success
                                      ? "bg-green-50 text-green-700 border border-green-100"
                                      : "bg-red-50 text-red-700 border border-red-100"
                                  )}
                                >
                                  {testResults[provider.id].success ? (
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                  ) : (
                                    <XCircle className="h-3.5 w-3.5" />
                                  )}
                                  {testResults[provider.id].message}
                                </div>
                              )}
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs gap-1 px-2"
                                onClick={() => handleTestProvider(provider.id)}
                                disabled={testingProviderId === provider.id}
                              >
                                {testingProviderId === provider.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Plug className="h-3 w-3" />
                                )}
                                测试连接
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                                onClick={() => openProviderDialog(provider)}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-red-600"
                                onClick={() => setDeleteProviderId(provider.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </div>

      {/* Tag Create Dialog */}
      <Dialog open={tagDialogOpen} onOpenChange={setTagDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>新建标签</DialogTitle>
            <DialogDescription>创建一个新的标签用于 Issue 分类。</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="tag-name" className="text-sm">
                标签名称
              </Label>
              <Input
                id="tag-name"
                placeholder="输入标签名称"
                value={tagName}
                onChange={(e) => setTagName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm">标签颜色</Label>
              <div className="flex flex-wrap gap-2">
                {PREDEFINED_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={cn(
                      "w-8 h-8 rounded-full border-2 transition-all",
                      tagColor === color
                        ? "border-foreground scale-110 shadow-md"
                        : "border-transparent hover:scale-105"
                    )}
                    style={{ backgroundColor: color }}
                    onClick={() => setTagColor(color)}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2 mt-2">
                <span
                  className="w-5 h-5 rounded-full shrink-0"
                  style={{ backgroundColor: tagColor }}
                />
                <span className="text-xs text-muted-foreground">
                  {tagColor}
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTagDialogOpen(false)}
            >
              取消
            </Button>
            <Button
              size="sm"
              onClick={handleCreateTag}
              disabled={!tagName.trim() || creatingTag}
            >
              {creatingTag ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
              ) : (
                <Plus className="h-3.5 w-3.5 mr-1.5" />
              )}
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tag Delete Confirmation */}
      <Dialog
        open={deleteTagId !== null}
        onOpenChange={(open) => !open && setDeleteTagId(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>删除标签</DialogTitle>
            <DialogDescription>
              确定要删除这个标签吗？此操作无法撤销。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteTagId(null)}
            >
              取消
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteTag}
              disabled={deletingTag}
            >
              {deletingTag ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
              ) : (
                <Trash2 className="h-3.5 w-3.5 mr-1.5" />
              )}
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Provider Create/Edit Dialog */}
      <Dialog open={providerDialogOpen} onOpenChange={setProviderDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingProvider ? "编辑 Provider" : "新建 Provider"}
            </DialogTitle>
            <DialogDescription>
              {editingProvider
                ? "修改 AI Provider 的配置信息。留空 API Key 则保持原值不变。"
                : "配置一个新的 AI Provider 用于日报生成。"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="provider-name" className="text-sm">
                名称 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="provider-name"
                placeholder="例如：OpenAI GPT-4"
                value={providerForm.name}
                onChange={(e) =>
                  setProviderForm((prev) => ({ ...prev, name: e.target.value }))
                }
                autoFocus
              />
            </div>

            {/* Protocol */}
            <div className="space-y-2">
              <Label className="text-sm">协议类型</Label>
              <Select
                value={providerForm.protocol}
                onValueChange={(v) =>
                  setProviderForm((prev) => ({
                    ...prev,
                    protocol: v as AiProtocol,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="openai">OpenAI</SelectItem>
                  <SelectItem value="anthropic">Anthropic</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Base URL */}
            <div className="space-y-2">
              <Label htmlFor="provider-url" className="text-sm">
                Base URL <span className="text-red-500">*</span>
              </Label>
              <Input
                id="provider-url"
                placeholder="https://api.openai.com/v1"
                value={providerForm.baseUrl}
                onChange={(e) =>
                  setProviderForm((prev) => ({
                    ...prev,
                    baseUrl: e.target.value,
                  }))
                }
              />
            </div>

            {/* API Key */}
            <div className="space-y-2">
              <Label htmlFor="provider-key" className="text-sm">
                API Key{" "}
                {!editingProvider && <span className="text-red-500">*</span>}
              </Label>
              <div className="relative">
                <Input
                  id="provider-key"
                  type={showApiKey ? "text" : "password"}
                  placeholder={editingProvider ? "留空保持原值" : "输入 API Key"}
                  value={providerForm.apiKey}
                  onChange={(e) =>
                    setProviderForm((prev) => ({
                      ...prev,
                      apiKey: e.target.value,
                    }))
                  }
                  className="pr-10"
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowApiKey(!showApiKey)}
                >
                  {showApiKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Model */}
            <div className="space-y-2">
              <Label htmlFor="provider-model" className="text-sm">
                模型名称 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="provider-model"
                placeholder="gpt-4o"
                value={providerForm.model}
                onChange={(e) =>
                  setProviderForm((prev) => ({ ...prev, model: e.target.value }))
                }
              />
            </div>

            {/* Temperature */}
            <div className="space-y-2">
              <Label className="text-sm">
                温度: {providerForm.temperature}
              </Label>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">0</span>
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={providerForm.temperature}
                  onChange={(e) =>
                    setProviderForm((prev) => ({
                      ...prev,
                      temperature: parseFloat(e.target.value),
                    }))
                  }
                  className="flex-1 h-2 bg-muted rounded-full appearance-none cursor-pointer accent-primary"
                />
                <span className="text-xs text-muted-foreground">2</span>
              </div>
            </div>

            {/* Max Tokens */}
            <div className="space-y-2">
              <Label htmlFor="provider-tokens" className="text-sm">
                最大输出长度
              </Label>
              <Input
                id="provider-tokens"
                type="number"
                min={1}
                max={128000}
                value={providerForm.maxTokens}
                onChange={(e) =>
                  setProviderForm((prev) => ({
                    ...prev,
                    maxTokens: parseInt(e.target.value) || 4096,
                  }))
                }
              />
            </div>

            {/* Switches */}
            <div className="flex items-center justify-between py-2">
              <Label className="text-sm">设为默认</Label>
              <Switch
                checked={providerForm.isDefault}
                onCheckedChange={(checked) =>
                  setProviderForm((prev) => ({
                    ...prev,
                    isDefault: checked,
                  }))
                }
              />
            </div>
            <div className="flex items-center justify-between py-2">
              <Label className="text-sm">启用</Label>
              <Switch
                checked={providerForm.enabled}
                onCheckedChange={(checked) =>
                  setProviderForm((prev) => ({ ...prev, enabled: checked }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setProviderDialogOpen(false)}
            >
              取消
            </Button>
            <Button
              size="sm"
              onClick={handleSaveProvider}
              disabled={
                savingProvider ||
                !providerForm.name.trim() ||
                !providerForm.baseUrl.trim() ||
                !providerForm.model.trim() ||
                (!editingProvider && !providerForm.apiKey.trim())
              }
            >
              {savingProvider ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
              ) : (
                <Plus className="h-3.5 w-3.5 mr-1.5" />
              )}
              {editingProvider ? "保存" : "创建"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Provider Delete Confirmation */}
      <Dialog
        open={deleteProviderId !== null}
        onOpenChange={(open) => !open && setDeleteProviderId(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>删除 Provider</DialogTitle>
            <DialogDescription>
              确定要删除这个 AI Provider 吗？此操作无法撤销。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteProviderId(null)}
            >
              取消
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteProvider}
              disabled={deletingProvider}
            >
              {deletingProvider ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
              ) : (
                <Trash2 className="h-3.5 w-3.5 mr-1.5" />
              )}
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
